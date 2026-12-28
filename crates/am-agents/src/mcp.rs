//! Both Codex transports carry MCP results. Extract structured suggestions
//! before limiting display text, without persisting the full MCP envelope.
use crate::NormalizedEvent;
use serde::{Deserialize, Serialize};
use serde_json::Value;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PluginSuggestion {
    pub id: String,
    pub name: String,
    pub description: String,
    pub icon: Option<String>,
}

fn bounded(value: &str, limit: usize) -> String {
    let mut chars = value.trim().chars();
    let mut out: String = chars.by_ref().take(limit).collect();
    if chars.next().is_some() {
        out.push('…');
    }
    out
}

fn suggestion(app: &Value) -> Option<PluginSuggestion> {
    let id = app["plugin_id"].as_str()?;
    let name = app["display_name"].as_str()?.trim();
    if name.is_empty()
        || id.is_empty()
        || id.len() > 160
        || !id
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, b'_' | b'-'))
    {
        return None;
    }
    let icon = app["icon_url"]
        .as_str()
        .filter(|url| url.starts_with("https://files.openai.com/content?") && url.len() <= 2048)
        .map(str::to_owned);
    Some(PluginSuggestion {
        id: id.into(),
        name: bounded(name, 100),
        description: bounded(app["summary"].as_str().unwrap_or_default(), 300),
        icon,
    })
}

pub(crate) fn result(item: &Value, call_id: Option<String>) -> NormalizedEvent {
    let result = &item["result"];
    let data = result
        .get("structuredContent")
        .or_else(|| result.get("structured_content"))
        .unwrap_or(&Value::Null);
    let status = item["status"].as_str().unwrap_or("unknown");
    let error = &item["error"];
    let ok = status == "completed"
        && error.is_null()
        && result["isError"] != true
        && result["is_error"] != true;
    let tool = if item["server"] == "codex_apps" {
        item["tool"].as_str()
    } else {
        None
    };
    if ok
        && tool == Some("plugin_management.suggest_plugins")
        && data["kind"] == "plugin_suggestions"
    {
        let suggestions: Vec<_> = data["suggestions"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(suggestion)
            .take(3)
            .collect();
        if !suggestions.is_empty() {
            return NormalizedEvent::PluginSuggestions {
                call_id,
                suggestions,
            };
        }
    }
    let summary = match (ok, tool) {
        (true, Some("plugin_management.suggest_plugins")) => status.to_owned(),
        (true, Some("plugin_management.get_app_permissions")) if data["status"].is_string() => {
            bounded(data["status"].as_str().unwrap_or_default(), 800)
        }
        (true, Some("plugin_management.search_plugins")) => {
            let body = data.get("structuredContent").unwrap_or(data);
            let names = body["plugins"]
                .as_array()
                .into_iter()
                .flatten()
                .filter_map(|p| p["display_name"].as_str().or_else(|| p["name"].as_str()))
                .take(12)
                .map(|name| bounded(name, 100))
                .collect::<Vec<_>>();
            if names.is_empty() {
                status.into()
            } else {
                names.join(", ")
            }
        }
        _ => detail(error, result, data, status),
    };
    NormalizedEvent::ToolResult {
        call_id,
        ok,
        summary: bounded(&summary, 800),
    }
}

fn detail(error: &Value, result: &Value, data: &Value, status: &str) -> String {
    if let Some(message) = error["message"].as_str().or_else(|| error.as_str()) {
        return bounded(message, 800);
    }
    if let Some(content) = result["content"].as_array() {
        let mut text = String::new();
        for block in content {
            if let Some(line) = block["text"].as_str().filter(|s| !s.trim().is_empty()) {
                if !text.is_empty() {
                    text.push('\n');
                }
                text.push_str(&bounded(line, 800));
                if text.len() >= 3200 {
                    break;
                }
            }
        }
        if !text.is_empty() {
            return text;
        }
    }
    if !data.is_null() {
        data.to_string()
    } else {
        result.as_str().unwrap_or(status).to_owned()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    #[test]
    fn only_successful_plugin_suggestions_become_cards() {
        let mut item = json!({"status":"completed","server":"codex_apps","tool":"plugin_management.suggest_plugins",
        "result":{"_meta":{"padding":"x".repeat(2000)},"content":[{"text":"private instructions"}],
            "structuredContent":{"kind":"plugin_suggestions","suggestions":[
                {"plugin_id":"bad/path","display_name":"bad"},
                {"plugin_id":"plugin_asdk_app_123","display_name":"Asana","icon_url":"https://example.org/a.png","summary":"Demo"},
                {"plugin_id":"plugin_other","display_name":"Other"}
            ]}}});
        let NormalizedEvent::PluginSuggestions { suggestions, .. } = result(&item, None) else {
            panic!()
        };
        assert_eq!(suggestions.len(), 2);
        assert!(suggestions[0].icon.is_none());
        assert_eq!(suggestions[0].description, "Demo");
        item["server"] = json!("demo");
        assert!(matches!(
            result(&item, None),
            NormalizedEvent::ToolResult { ok: true, .. }
        ));
        item["server"] = json!("codex_apps");
        item["status"] = json!("failed");
        assert!(matches!(
            result(&item, None),
            NormalizedEvent::ToolResult { ok: false, .. }
        ));
    }
    #[test]
    fn exec_and_nested_search_results() {
        let item = json!({"status":"completed","error":null,"server":"codex_apps","tool":"plugin_management.search_plugins",
          "result":{"structured_content":{"structuredContent":{"plugins":[{"display_name":"Asana"}]}}}});
        assert!(
            matches!(result(&item,None),NormalizedEvent::ToolResult{ok:true,summary,..} if summary=="Asana")
        );
    }
}
