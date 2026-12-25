//! Native tool definitions and tool result envelopes. Never execute free-form model text.
use super::{failure, Event, Protocol};
use serde_json::{json, Value};

#[derive(Debug)]
pub(super) struct Call {
    pub id: String,
    pub name: String,
    pub args: Value,
}

pub(super) fn definitions(protocol: &Protocol, names: &[&str]) -> Vec<Value> {
    let path = json!({"type":"string","description":"Relative to workspace root. Use . for root."});
    names.iter().map(|name| {
        let (description, properties) = match *name {
            "list_directory" => ("List directory entries.", json!({"path":path})),
            "read_file" => ("Read a UTF-8 project file.", json!({"path":path})),
            "edit_file" => ("Replace exactly one literal occurrence in a file you have read. Empty old_text creates a new file only. Use existing directories.",
                json!({"path":path,"old_text":{"type":"string"},"new_text":{"type":"string"}})),
            "run_command" => ("Run a program in the project root. Provide argv as an array, without shell quoting. Timeout 60 seconds.",
                json!({"command":{"type":"array","items":{"type":"string"}}})),
            _ => unreachable!(),
        };
        let required = properties.as_object().unwrap().keys().collect::<Vec<_>>();
        let schema = json!({"type":"object","properties":properties,"required":required,"additionalProperties":false});
        match protocol {
            Protocol::Openai => json!({"type":"function","function":{"name":name,"description":description,"parameters":schema}}),
            Protocol::Responses => json!({"type":"function","name":name,"description":description,"parameters":schema}),
            Protocol::Anthropic => json!({"name":name,"description":description,"input_schema":schema}),
        }
    }).collect()
}

pub(super) fn calls(
    protocol: &Protocol,
    body: &Value,
    history: &mut Vec<Value>,
) -> Result<Vec<Call>, Event> {
    let invalid = || failure("Incomplete or invalid model tool call");
    let mut calls = vec![];
    let mut push = |id: &Value, name: &Value, args: Value| -> Result<(), Event> {
        let id = id
            .as_str()
            .filter(|v| !v.is_empty() && v.len() <= 512)
            .ok_or_else(invalid)?;
        let name = name
            .as_str()
            .filter(|v| !v.is_empty() && v.len() <= 64)
            .ok_or_else(invalid)?;
        if calls.len() >= 16
            || calls.iter().any(|c: &Call| c.id == id)
            || !args.is_object()
            || args.to_string().len() > 256 * 1024
        {
            return Err(invalid());
        }
        calls.push(Call {
            id: id.to_owned(),
            name: name.to_owned(),
            args,
        });
        Ok(())
    };
    let parse =
        |v: &Value| serde_json::from_str(v.as_str().ok_or_else(invalid)?).map_err(|_| invalid());
    match protocol {
        Protocol::Openai => {
            let choice = &body["choices"][0];
            if matches!(
                choice["finish_reason"].as_str(),
                Some("length" | "content_filter")
            ) {
                return Err(invalid());
            }
            let msg = &choice["message"];
            for call in msg["tool_calls"].as_array().into_iter().flatten() {
                let f = &call["function"];
                if call["type"] != "function" {
                    return Err(invalid());
                }
                push(&call["id"], &f["name"], parse(&f["arguments"])?)?;
            }
            if !calls.is_empty() {
                let mut turn = json!({"role":"assistant","content":msg["content"],"tool_calls":msg["tool_calls"]});
                if let Some(reasoning) = msg["reasoning_content"].as_str() {
                    turn["reasoning_content"] = json!(reasoning);
                }
                history.push(turn);
            }
        }
        Protocol::Responses => {
            if body["status"].as_str().is_some_and(|s| s != "completed") {
                return Err(invalid());
            }
            for item in body["output"].as_array().into_iter().flatten() {
                match item["type"].as_str() {
                    Some("function_call") => {
                        push(&item["call_id"], &item["name"], parse(&item["arguments"])?)?;
                        history.push(json!({"type":"function_call","call_id":item["call_id"],"name":item["name"],"arguments":item["arguments"]}));
                    }
                    Some("reasoning") if item["encrypted_content"].is_string() => {
                        history.push(item.clone())
                    }
                    Some("message") if item["role"] == "assistant" => history.push(item.clone()),
                    _ => {}
                }
            }
        }
        Protocol::Anthropic => {
            if body["stop_reason"] == "max_tokens" {
                return Err(invalid());
            }
            for item in body["content"]
                .as_array()
                .into_iter()
                .flatten()
                .filter(|v| v["type"] == "tool_use")
            {
                push(&item["id"], &item["name"], item["input"].clone())?;
            }
            if !calls.is_empty() {
                history.push(json!({"role":"assistant","content":body["content"]}));
            }
        }
    }
    Ok(calls)
}

pub(super) fn results(
    protocol: &Protocol,
    history: &mut Vec<Value>,
    results: Vec<(String, bool, String)>,
) {
    let mut blocks = Vec::new();
    for (id, ok, text) in results {
        let content = if ok { text } else { format!("Error: {text}") };
        match protocol {
            Protocol::Openai => {
                history.push(json!({"role":"tool","tool_call_id":id,"content":content}))
            }
            Protocol::Responses => {
                history.push(json!({"type":"function_call_output","call_id":id,"output":content}))
            }
            Protocol::Anthropic => blocks.push(
                json!({"type":"tool_result","tool_use_id":id,"content":content,"is_error":!ok}),
            ),
        }
    }
    if !blocks.is_empty() {
        history.push(json!({"role":"user","content":blocks}));
    }
}
