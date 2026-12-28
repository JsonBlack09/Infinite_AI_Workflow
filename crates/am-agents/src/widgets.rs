use crate::NormalizedEvent;
use serde_json::{json, Value};
use std::collections::HashMap;

#[derive(Default)]
pub(super) struct Widgets {
    pending: HashMap<String, Value>,
    count: usize,
}

impl Widgets {
    pub fn pending(&self) -> bool {
        !self.pending.is_empty()
    }

    pub fn request(&mut self, params: &Value) -> Option<String> {
        let item = &params["item"];
        if item["type"] != "mcpToolCall" || self.count >= 12 {
            return None;
        }
        let uri = item
            .pointer("/mcpAppUi/resourceUri")
            .or_else(|| item.get("mcpAppResourceUri"))
            .or_else(|| item.pointer("/appContext/resourceUri"))?
            .as_str()?;
        if !item["id"].is_string()
            || !item["server"].is_string()
            || !params["threadId"].is_string()
            || !uri.starts_with("ui://")
            || uri.len() > 2048
            || !matches!(
                crate::mcp::result(item, None),
                NormalizedEvent::ToolResult { ok: true, .. }
            )
        {
            return None;
        }
        let data = json!({"callId":item["id"], "server":item["server"], "uri":uri,"arguments":item["arguments"],
            "result":{"content":item["result"]["content"], "structuredContent":item["result"]["structuredContent"]}});
        if data.to_string().len() > 256 * 1024 {
            return None;
        }
        self.count += 1;
        let id = format!("iaw-ui-{}", self.count);
        let mut read = json!({"threadId":params["threadId"],"server":item["server"],"uri":uri,
            "originCallId":item["id"],"environmentId":item["environmentId"]});
        if let Some(connector) = item
            .pointer("/appContext/connectorId")
            .and_then(Value::as_str)
        {
            read["connectorId"] = json!(connector);
        }
        self.pending.insert(id.clone(), data);
        Some(json!({"method":"mcpServer/resource/read","params":read,"id":id}).to_string())
    }

    pub fn response(&mut self, value: &Value) -> Option<NormalizedEvent> {
        let mut data = self.pending.remove(value["id"].as_str()?)?;
        let origin = &value["result"]["originCallId"];
        if !origin.is_null() && origin != &data["callId"] {
            return None;
        }
        let resource = value
            .pointer("/result/contents")?
            .as_array()?
            .iter()
            .find(|r| r["uri"] == data["uri"])?;
        let mime = resource["mimeType"].as_str()?.replace(' ', "");
        if !matches!(
            mime.as_str(),
            "text/html;profile=mcp-app" | "text/html+skybridge"
        ) {
            return None;
        }
        let html = if let Some(text) = resource["text"].as_str() {
            text.to_owned()
        } else {
            use base64::Engine;
            String::from_utf8(
                base64::engine::general_purpose::STANDARD
                    .decode(resource["blob"].as_str()?)
                    .ok()?,
            )
            .ok()?
        };
        if html.is_empty() || html.len() > 1024 * 1024 {
            return None;
        }
        data["html"] = Value::String(html);
        Some(NormalizedEvent::McpWidget { data })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn match_resource_to_exact_call_and_uri() {
        let mut widgets = Widgets::default();
        let mut params = json!({"threadId":"t","item":{"type":"mcpToolCall","id":"a","tool":"demo","server":"demo",
          "mcpAppResourceUri":"ui://demo/app.html","status":"completed","result":{"content":[]}}});
        for i in 1..=4 {
            let request: Value = serde_json::from_str(&widgets.request(&params).unwrap()).unwrap();
            assert_eq!(request["params"]["originCallId"], "a");
            let mut reply = json!({"id":request["id"],"result":{"contents":[{"uri":"ui://demo/app.html","mimeType":"text/html;profile=mcp-app","text":"<p>Demo</p>"}]}});
            match i {
                1 => reply["result"]["originCallId"] = json!("b"),
                2 => reply["result"]["contents"][0]["uri"] = json!("ui://other"),
                3 => reply["result"]["contents"][0]["mimeType"] = json!("text/plain"),
                _ => (),
            }
            assert_eq!(widgets.response(&reply).is_some(), i == 4);
            assert!(widgets.response(&reply).is_none());
            assert!(!widgets.pending());
        }
        params["item"]["status"] = json!("failed");
        assert!(widgets.request(&params).is_none());
    }
}
