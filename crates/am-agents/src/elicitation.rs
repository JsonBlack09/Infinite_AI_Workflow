use crate::ApprovalResponder;
use serde_json::{json, Value};
use std::collections::HashSet;

fn choice(field: &Value, value: &str) -> bool {
    if let Some(options) = field.get("enum") {
        return options
            .as_array()
            .is_some_and(|a| a.iter().any(|v| v == value));
    }
    if let Some(options) = field.get("oneOf").or_else(|| field.get("anyOf")) {
        return options
            .as_array()
            .is_some_and(|a| a.iter().any(|v| v["const"] == value));
    }
    true
}

fn within(n: usize, min: &Value, max: &Value) -> bool {
    n as u64 >= min.as_u64().unwrap_or(0) && n as u64 <= max.as_u64().unwrap_or(65536)
}

fn valid(field: &Value, value: &Value) -> bool {
    match (field["type"].as_str(), value) {
        (Some("boolean"), Value::Bool(_)) => true,
        (Some("integer" | "number"), Value::Number(v)) => v.as_f64().is_some_and(|n| {
            (field["type"] != "integer" || n.fract() == 0.0 && n.abs() <= 9007199254740991.0)
                && n >= field["minimum"].as_f64().unwrap_or(f64::MIN)
                && n <= field["maximum"].as_f64().unwrap_or(f64::MAX)
        }),
        (Some("string"), Value::String(s)) => {
            choice(field, s)
                && within(s.chars().count(), &field["minLength"], &field["maxLength"])
                && match field["format"].as_str() {
                    None => true,
                    Some("date") => chrono::NaiveDate::parse_from_str(s, "%Y-%m-%d").is_ok(),
                    Some("date-time") => chrono::DateTime::parse_from_rfc3339(s).is_ok(),
                    Some("uri") => url::Url::parse(s).is_ok(),
                    Some("email") => s.split_once('@').is_some_and(|(local, domain)| {
                        !local.is_empty()
                            && !domain.is_empty()
                            && !domain.contains('@')
                            && !s.contains(char::is_whitespace)
                    }),
                    _ => false,
                }
        }
        (Some("array"), Value::Array(a)) => {
            let mut seen = HashSet::new();
            within(a.len(), &field["minItems"], &field["maxItems"])
                && a.iter().all(|v| {
                    v.as_str()
                        .is_some_and(|s| seen.insert(s) && choice(&field["items"], s))
                })
        }
        _ => false,
    }
}

fn accept(schema: &Value, data: &Value) -> Option<Value> {
    let values = data.as_object()?;
    let fields = schema["properties"].as_object()?;
    for key in schema["required"].as_array().into_iter().flatten() {
        values.get(key.as_str()?)?;
    }
    for (key, value) in values {
        if !valid(fields.get(key)?, value) {
            return None;
        }
    }
    Some(json!({"action":"accept","content":data}))
}

// Only send the flat MCP schema to the renderer. The OpenAI form variants
// also permit arbitrary JSON, including nested controls we cannot validate.
fn supported(field: &Value) -> bool {
    let strings = |a: &Value| a.as_array().is_some_and(|v| v.iter().all(Value::is_string));
    let named = |a: &Value| {
        a.as_array().is_some_and(|v| {
            v.iter()
                .all(|o| o["const"].is_string() && o["title"].is_string())
        })
    };
    if ["title", "description", "format"]
        .iter()
        .any(|k| field.get(k).is_some_and(|v| !v.is_string()))
        || ["minLength", "maxLength", "minItems", "maxItems"]
            .iter()
            .any(|k| field.get(k).is_some_and(|v| v.as_u64().is_none()))
        || ["minimum", "maximum"]
            .iter()
            .any(|k| field.get(k).is_some_and(|v| !v.is_number()))
        || field.get("default").is_some_and(|v| !valid(field, v))
    {
        return false;
    }
    if field["type"] != "string"
        && ["enum", "enumNames", "oneOf", "format"]
            .iter()
            .any(|k| field.get(k).is_some())
        || field["type"] != "array" && field.get("items").is_some()
    {
        return false;
    }
    match field["type"].as_str() {
        Some("array") => match field["items"].get("anyOf") {
            Some(options) => named(options),
            None => strings(&field["items"]["enum"]),
        },
        Some("string") => {
            field.get("enum").is_none_or(strings)
                && field.get("enumNames").is_none_or(strings)
                && field.get("oneOf").is_none_or(named)
                && matches!(
                    field["format"].as_str(),
                    None | Some("date" | "date-time" | "email" | "uri")
                )
        }
        Some("boolean" | "integer" | "number") => true,
        _ => false,
    }
}

pub(super) async fn respond(approver: &ApprovalResponder, params: &Value) -> Option<Value> {
    let server = params["serverName"].as_str()?;
    let message = params["message"].as_str()?;
    let form = match params["mode"].as_str()? {
        "form" | "openai/form" | "openaiForm" => {
            let schema = &params["requestedSchema"];
            let fields = schema["properties"].as_object()?;
            if schema["type"] != "object"
                || fields.len() > 64
                || schema.to_string().len() > 65536
                || fields.values().any(|f| !supported(f))
                || schema.get("required").is_some_and(|v| {
                    !v.as_array().is_some_and(|keys| {
                        keys.iter()
                            .all(|k| k.as_str().is_some_and(|key| fields.contains_key(key)))
                    })
                })
            {
                return None;
            }
            json!({"schema":schema})
        }
        "url" => {
            let url = url::Url::parse(params["url"].as_str()?).ok()?;
            if url.scheme() != "https"
                || url.host_str().is_none()
                || !url.username().is_empty()
                || url.password().is_some()
            {
                return None;
            }
            json!({"url":url.as_str()})
        }
        _ => return None,
    };
    // Only the protocol handler can attach an MCP form. Ordinary model
    // questions cannot opt into this renderer or cause URL navigation.
    let ask = approver.questions.as_ref()?;
    let _waiting = approver.waiting_for_input();
    let answers = ask(vec![am_proto::UserQuestion {
        id: "mcp".into(),
        header: server.into(),
        question: message.into(),
        options: None,
        multi_select: false,
        is_secret: true,
        mcp: Some(form.clone()),
    }])
    .await?;
    let response: Value = serde_json::from_str(answers.get("mcp")?.first()?).ok()?;
    match response["action"].as_str()? {
        "cancel" => Some(json!({"action":"cancel"})),
        "decline" => Some(json!({"action":"decline"})),
        "accept" if form["url"].is_string() => Some(json!({"action":"accept"})),
        "accept" => accept(&form["schema"], &response["content"]),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[tokio::test]
    async fn private_forms_require_an_explicit_action() {
        let url =
            json!({"mode":"url","serverName":"demo","message":"Open","url":"https://example.org/"});
        for action in ["accept", "cancel", "decline"] {
            let approver = ApprovalResponder::new(|_| Box::pin(async { unreachable!() }))
                .with_questions(move |qs| async move {
                    assert!(qs[0].is_secret && qs[0].mcp.is_some());
                    Some(
                        [(
                            "mcp".to_string(),
                            vec![json!({"action":action,"content":{"n":2}}).to_string()],
                        )]
                        .into(),
                    )
                });
            assert_eq!(
                respond(&approver, &url).await.unwrap(),
                json!({"action":action})
            );
            let form = json!({"mode":"form","serverName":"demo","message":"Pick","requestedSchema":{"type":"object","properties":{"n":{"type":"integer"}}}});
            let reply = respond(&approver, &form).await.unwrap();
            assert_eq!(reply["action"], action);
            assert_eq!(reply["content"].is_object(), action == "accept");
        }
        let never = ApprovalResponder::new(|_| Box::pin(async { unreachable!() }))
            .with_questions(|_| async { panic!("unsafe navigation") });
        for bad in ["file:///tmp", "http://example.org", "https://a@example.org"] {
            let mut request = url.clone();
            request["url"] = json!(bad);
            assert!(respond(&never, &request).await.is_none());
        }
        assert!(!supported(&json!({"type":"string","oneOf":[null]})));
    }
    #[test]
    fn reject_missing_extra_out_of_range_or_invalid_choices() {
        let schema = json!({"properties":{"n":{"type":"integer","minimum":1,"maximum":3},"tags":{"type":"array","items":{"anyOf":[{"const":"a","title":"A"}]}}},"required":["n"]});
        for data in [
            json!({}),
            json!({"n":1.5}),
            json!({"n":4}),
            json!({"n":1,"x":"oops"}),
            json!({"n":1,"tags":["b"]}),
            json!({"n":1,"tags":["a","a"]}),
        ] {
            assert!(accept(&schema, &data).is_none());
        }
        assert!(accept(&schema, &json!({"n":2,"tags":["a"]})).is_some());
    }
}
