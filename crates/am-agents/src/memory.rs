//! Background conversation compaction. No task session, workspace, user-facing
//! output, inherited project instructions or interactive approval channel.
use crate::{runtime::spawn_host_piped_stdin, SessionSpec};
use tokio::io::{AsyncReadExt, AsyncWriteExt};

pub struct Compaction {
    pub text: String,
    pub usage: Option<(u64, u64)>,
}

fn parse(bin: &str, output: &str) -> Option<Compaction> {
    let mut text = None;
    let mut usage = None;
    for line in output.lines() {
        let Ok(value) = serde_json::from_str::<serde_json::Value>(line) else {
            continue;
        };
        let kind = value["type"].as_str().unwrap_or_default();
        if bin == "codex" {
            if kind == "item.completed" && value["item"]["type"] == "agent_message" {
                text = value["item"]["text"].as_str().map(String::from);
            }
            if kind != "turn.completed" {
                continue;
            }
        } else {
            if kind != "result" || value["is_error"] == true {
                continue;
            }
            text = value["result"].as_str().map(String::from);
        }
        let u = &value["usage"];
        if let (Some(mut input), Some(output)) =
            (u["input_tokens"].as_u64(), u["output_tokens"].as_u64())
        {
            if bin != "codex" {
                for key in ["cache_read_input_tokens", "cache_creation_input_tokens"] {
                    input = input.saturating_add(u[key].as_u64().unwrap_or(0));
                }
            }
            usage = Some((input, output));
        }
    }
    Some(Compaction { text: text?, usage })
}

struct Scratch(std::path::PathBuf);
impl Drop for Scratch {
    fn drop(&mut self) {
        // Only remove our own empty directory, never descend into it.
        let _ = std::fs::remove_dir(&self.0);
    }
}

pub(super) async fn cli(
    bin: &str,
    spec: &SessionSpec,
    prompt: &str,
    env: Vec<(String, String)>,
) -> Option<Compaction> {
    let path = std::env::temp_dir().join(format!("iaw-memory-{}", am_proto::new_id()));
    std::fs::create_dir(&path).ok()?;
    let dir = Scratch(path);
    let options: &[&str] = if bin == "codex" {
        &[
            "exec",
            "--json",
            "--ephemeral",
            "--skip-git-repo-check",
            "--ignore-rules",
            "--sandbox",
            "read-only",
            "--no-subagents",
            "--no-read-memories",
            "--web-search",
            "disabled",
            "--disable",
            "shell_tool",
            "--disable",
            "unified_exec",
            "--disable",
            "hooks",
            "--disable",
            "plugins",
            "--disable",
            "apps",
            "-c",
            "mcp_servers={}",
            "-c",
            "project_doc_max_bytes=0",
            "--color",
            "never",
        ]
    } else {
        &[
            "-p",
            "--output-format",
            "json",
            "--tools",
            "",
            "--no-session-persistence",
            "--strict-mcp-config",
            "--disable-slash-commands",
            "--max-turns",
            "1",
            "--setting-sources",
            "",
        ]
    };
    let mut args = options.iter().map(|s| s.to_string()).collect::<Vec<_>>();
    if let Some(local) = &spec.local_model {
        if bin != "codex" {
            return None;
        }
        crate::codex::push_local_model_args(&mut args, local);
    } else if let Some(model) = spec
        .model
        .as_ref()
        .filter(|v| !matches!(v.as_str(), "" | "default" | "auto"))
    {
        args.extend(["--model".into(), model.clone()]);
    }
    if bin == "codex" {
        args.push("-".into());
    }
    let mut child = spawn_host_piped_stdin(bin, &args, &dir.0, &env)
        .await
        .ok()?;
    let mut input = child.take_stdin()?;
    let mut output = child.take_stdout()?.take(512 * 1024);
    let mut err = child.take_stderr()?;
    let mut result = String::new();
    let mut sink = tokio::io::sink();
    let (_, _, _, status) = tokio::try_join!(
        async move {
            input.write_all(prompt.as_bytes()).await?;
            input.shutdown().await
        },
        output.read_to_string(&mut result),
        tokio::io::copy(&mut err, &mut sink),
        child.wait()
    )
    .ok()?;
    if !status.success() {
        return None;
    }
    parse(bin, &result)
}
