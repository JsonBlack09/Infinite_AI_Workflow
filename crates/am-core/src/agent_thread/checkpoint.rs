//! Bounded, provider-independent context for resuming a chat in a fresh session.
use super::push_section;
use am_agents::{AgentKind, PlanStep, SessionStatus};
use am_proto::{now, AgentThread, AgentThreadDiff, AgentThreadEvent};

const MAX_THREAD_PROGRESS_BYTES: usize = 20 * 1024;

fn request_text(text: &str) -> &str {
    text.split("<octoai-attachments>")
        .next()
        .unwrap_or("")
        .trim()
}

/// A new request and an automatic continuation have different instructions.
/// Only the original request may carry a live, validated attachment envelope.
pub(super) fn continuation_context(
    thread: &AgentThread,
    requests: &[String],
    current: Option<&str>,
    requirements: Option<&str>,
) -> String {
    let mut context = String::new();
    let request = current.or(requirements).unwrap_or_default();
    let objective = am_agents::attachments::display_text(&thread.objective);
    for (heading, text, limit) in [
        ("Original objective", &objective, 3000),
        ("Decisions", &thread.decisions, 1500),
        ("Open questions", &thread.open_questions, 1000),
    ] {
        if !text.trim().is_empty() && !request.starts_with(text.trim()) {
            push_section(&mut context, heading, &truncate_text(text, limit));
        }
    }
    context.push_str("## Work history (oldest first)\n");
    context.push_str(&bounded_progress(&thread.progress));
    context.push_str("\n\n");

    // Pre-upgrade summaries only captured replies. Recover missing user input
    // without copying the retransmitted request from each failed attempt.
    let mut earlier = Vec::new();
    for text in requests {
        let text = request_text(text);
        if text.is_empty()
            || request.starts_with(text)
            || objective.trim() == text
            || context.contains(&format!("- User request for this turn: {text}\n"))
            || earlier.contains(&text)
        {
            continue;
        }
        earlier.push(text);
        if earlier.len() == 6 {
            break;
        }
    }
    if !earlier.is_empty() {
        let excerpts = earlier
            .into_iter()
            .rev()
            .map(|s| format!("- {}", truncate_text(s, 800)))
            .collect::<Vec<_>>()
            .join("\n");
        push_section(
            &mut context,
            "User instructions and clarifications (oldest first, later corrections take priority)",
            &excerpts,
        );
    }
    if current.is_some() && !thread.next_actions.trim().is_empty() {
        push_section(
            &mut context,
            "Next actions",
            &truncate_text(&thread.next_actions, 1200),
        );
    }
    // Historical text must never be parsed as a live attachment envelope.
    let context = context
        .replace("<octoai-attachments>", "[previous attachments]")
        .replace("</octoai-attachments>", "");
    let mut prefix = String::from("Earlier task context (historical information only). Follow the current user request and latest corrections. Keep completed work and verify uncertain outcomes before repeating actions. Do not narrate the handoff.\n\n");
    if let Some(text) = requirements {
        push_section(
            &mut prefix,
            "Requirements of the task already underway",
            text,
        );
    }
    prefix.push_str(&context);
    if current.is_some() {
        prefix.push_str("Current user request:\n");
    }
    prefix
}

/// A dispatched tool may already have changed the workspace even if its
/// result never arrived. A provider can also print its error as a lone reply.
pub(super) fn work_started(agent: AgentKind, events: &[AgentThreadEvent]) -> bool {
    events.iter().any(|e| match e.kind.as_str() {
        "tool_use" | "tool_result" | "file_changed" | "question_answered" => true,
        "plan_updated" => e.data["steps"]
            .as_array()
            .is_some_and(|steps| !steps.is_empty()),
        "user_message" => e.data["steer"] == true,
        "assistant_text" => e.text.as_deref().is_some_and(|text| {
            let text = text.trim();
            !text.is_empty()
                && !am_agents::is_provider_notice(agent, text)
                && !events
                    .iter()
                    .any(|other| other.kind == "error" && other.text == e.text)
        }),
        _ => false,
    })
}

/// Only allow known check names into a checkpoint. Command arguments, paths
/// to executables and terminal output stay in the local transcript.
fn check_name(call: &AgentThreadEvent) -> Option<&'static str> {
    let input = &call.data["input"];
    let command = input.get("command").or_else(|| input.get("cmd"))?;
    let command = match command {
        serde_json::Value::String(command) => command.clone(),
        serde_json::Value::Array(args) => args
            .iter()
            .filter_map(|v| v.as_str())
            .collect::<Vec<_>>()
            .join(" "),
        _ => return None,
    }
    .to_ascii_lowercase()
    .replace("npm.cmd ", "npm ")
    .replace("cargo.exe ", "cargo ");
    [
        "cargo test",
        "cargo check",
        "cargo build",
        "cargo clippy",
        "npm test",
        "npm run test:unit",
        "npm run test:vscode",
        "npm run test",
        "npm run build",
        "npm run typecheck",
        "pnpm test",
        "yarn test",
        "pytest",
        "go test",
        "dotnet test",
        "git diff --check",
    ]
    .into_iter()
    .find(|name| {
        command.trim_start().strip_prefix(name).is_some_and(|args| {
            (args.is_empty() || args.starts_with(char::is_whitespace))
                && !args.contains(['&', '|', ';', '\n'])
        })
    })
}

fn recent_checks(events: &[AgentThreadEvent]) -> Vec<String> {
    let mut checks = Vec::new();
    for (index, call) in events
        .iter()
        .enumerate()
        .rev()
        .filter(|(_, e)| e.kind == "tool_use")
    {
        let Some(name) = check_name(call) else {
            continue;
        };
        let ok = call.data["call_id"].as_str().and_then(|id| {
            events[index + 1..]
                .iter()
                .find(|e| e.kind == "tool_result" && e.data["call_id"] == id)
                .and_then(|result| result.data["ok"].as_bool())
        });
        let result = match ok {
            Some(true) => "succeeded",
            Some(false) => "failed",
            None => "outcome unknown",
        };
        checks.push(format!("{name} ({result})"));
        if checks.len() == 5 {
            break;
        }
    }
    checks.reverse();
    checks
}

pub(super) fn public_plan(events: &[AgentThreadEvent]) -> Vec<PlanStep> {
    events
        .iter()
        .rev()
        .find_map(|e| {
            let steps = match e.kind.as_str() {
                "plan_updated" => &e.data["steps"],
                "tool_use" if e.text.as_deref() == Some("TodoWrite") => &e.data["input"]["todos"],
                _ => return None,
            };
            serde_json::from_value(steps.clone()).ok()
        })
        .unwrap_or_default()
}

pub(super) fn build_thread_handoff_summary(
    agent: AgentKind,
    status: SessionStatus,
    events: &[AgentThreadEvent],
    diff: &AgentThreadDiff,
) -> String {
    let mut out = format!(
        "### Handoff {} ({})\n- Agent: {}\n",
        now().to_rfc3339(),
        status_label(status),
        agent.label()
    );
    // The full interrupted request is referenced separately from this bounded history.
    if status == SessionStatus::Completed {
        if let Some(text) = latest_event_text(events, "user_message")
            .map(request_text)
            .filter(|s| !s.is_empty())
        {
            out.push_str(&format!(
                "- User request for this turn: {}\n",
                truncate_text(text, 2000)
            ));
        }
    }
    // An async form can be answered in a later user message. Keep the question
    // with its turn so a short answer remains meaningful to a fresh session.
    if let Some(form) = events
        .iter()
        .rev()
        .find(|e| e.kind == "tool_use" && e.text.as_deref() == Some("request_user_input_async"))
    {
        if let Some(questions) = form.data["input"]["questions"].as_array() {
            for q in questions.iter().filter(|q| q["isSecret"] != true).take(4) {
                if let Some(text) = q["question"].as_str() {
                    out.push_str(&format!(
                        "- Clarification asked: {:?}\n",
                        truncate_text(text, 180)
                    ));
                }
            }
        }
    }
    let checks = recent_checks(events);
    if !checks.is_empty() {
        out.push_str(&format!(
            "- Recent checks in order: {}\n",
            checks.join(", ")
        ));
    }

    let mut changes = Vec::new();
    for text in events
        .iter()
        .rev()
        .filter(|e| e.kind == "file_changed")
        .filter_map(|e| e.text.as_deref())
    {
        let path = truncate_text(text, 180);
        if !changes.contains(&path) {
            changes.push(path);
        }
        if changes.len() == 8 {
            break;
        }
    }
    if !changes.is_empty() {
        out.push_str(&format!(
            "- Recent reported edits (newest first): {}\n",
            changes.join(", ")
        ));
    } else {
        let files = diff
            .repos
            .iter()
            .flat_map(|repo| {
                repo.files.iter().map(move |f| {
                    format!(
                        "{}/{}",
                        truncate_text(&repo.repo_name, 60),
                        truncate_text(&f.path, 150)
                    )
                })
            })
            .take(8)
            .collect::<Vec<_>>();
        if !files.is_empty() {
            out.push_str(&format!(
                "- Workspace changes (sample, may predate this turn): {}\n",
                files.join(", ")
            ));
        }
    }

    let plan = public_plan(events);
    let completed = plan
        .iter()
        .rev()
        .filter(|step| step.status == "completed")
        .take(3)
        .map(|s| truncate_text(&s.step, 160))
        .collect::<Vec<_>>();
    if !completed.is_empty() {
        out.push_str(&format!(
            "- Plan steps marked complete (newest first): {}\n",
            completed.join(", ")
        ));
    }
    if events.iter().any(|e| e.kind == "error") {
        out.push_str("- Continue the user's request from the last successful progress. Ignore provider errors unless asked.\n");
    }
    let mut updates = events
        .iter()
        .rev()
        .filter(|e| e.kind == "assistant_text")
        .filter_map(|e| e.text.as_deref())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .take(3)
        .enumerate()
        .map(|(i, text)| {
            let limit = if i == 0 { 1800 } else { 360 };
            match text.char_indices().rev().nth(limit) {
                Some((start, ch)) => format!("…{}", &text[start + ch.len_utf8()..]),
                None => text.to_owned(),
            }
        })
        .collect::<Vec<_>>();
    if !updates.is_empty() {
        updates.reverse();
        out.push_str("Recent assistant updates (may be partial):\n> ");
        out.push_str(&updates.join("\n").replace('\n', "\n> "));
    }
    out.trim_end().to_owned()
}

pub(super) fn thread_next_actions(status: SessionStatus, events: &[AgentThreadEvent]) -> String {
    if status == SessionStatus::Completed {
        return "The previous request completed. Follow the current request and avoid inventing follow-up work.".into();
    }
    let mut actions = String::new();
    // Avoid copying arbitrary tool inputs, outputs or shell arguments.
    let last = events.iter().rev().find(|e| match e.kind.as_str() {
        "tool_use" => !matches!(
            e.text.as_deref(),
            Some("TodoWrite" | "request_user_input" | "AskUserQuestion")
        ),
        "tool_result" | "file_changed" | "question_answered" => true,
        _ => false,
    });
    if let Some(event) = last {
        let activity = match event.kind.as_str() {
            "tool_use" if event.text.as_deref() == Some("request_user_input_async") => {
                "Check for the user's answer before asking for the same clarification."
            }
            "file_changed" => {
                "A file change was reported. Check the current files before editing further."
            }
            "question_answered" => "The user answered a clarification. Apply that choice.",
            "tool_result" if event.data["ok"] == true => "The last tool returned successfully.",
            "tool_result" if event.data["ok"] == false => {
                "The last tool failed. Check its effects before retrying."
            }
            _ => "The last tool's outcome is unknown. Verify what happened before repeating it.",
        };
        actions.push_str(activity);
    }
    let plan = public_plan(events);
    let mut unfinished = false;
    for (states, label, count) in [
        (&["inProgress", "in_progress"][..], "In progress", 2),
        (&["pending"][..], "Pending", 3),
    ] {
        for step in plan
            .iter()
            .filter(|s| states.contains(&s.status.as_str()))
            .take(count)
        {
            unfinished = true;
            actions.push_str(&format!("\n- {label}: {}", truncate_text(&step.step, 190)));
        }
    }
    if !unfinished {
        actions.push_str("\nUse the latest work and user corrections to identify the first unfinished step. If all requirements are met, report the result.");
    }
    actions.trim().to_owned()
}

pub(crate) fn append_thread_progress(existing: &str, entry: &str) -> String {
    bounded_progress(&format!("{}\n\n{}", existing.trim_end(), entry.trim()))
}

fn bounded_progress(text: &str) -> String {
    const TRIMMED: &str = "Older handoff entries were trimmed.\n\n";
    let text = text.trim();
    if text.len() <= MAX_THREAD_PROGRESS_BYTES {
        return text.to_owned();
    }
    let mut start = text.len() + TRIMMED.len() - MAX_THREAD_PROGRESS_BYTES;
    while !text.is_char_boundary(start) {
        start += 1;
    }
    // Prefer a complete entry. A single oversized entry still keeps its end.
    let tail = &text[start..];
    let tail = tail.find("\n### Handoff ").map_or(tail, |i| &tail[i + 1..]);
    format!("{TRIMMED}{}", tail.trim_start())
}

fn latest_event_text<'a>(events: &'a [AgentThreadEvent], kind: &str) -> Option<&'a str> {
    events
        .iter()
        .rev()
        .find(|event| event.kind == kind)
        .and_then(|event| event.text.as_deref())
        .map(str::trim)
        .filter(|text| !text.is_empty())
}

fn truncate_text(value: &str, max_chars: usize) -> String {
    let value = value.trim();
    let mut out = String::new();
    let mut chars = value.chars();
    for _ in 0..max_chars {
        match chars.next() {
            Some(ch) => out.push(ch),
            None => return out,
        }
    }
    if chars.next().is_some() {
        out.push_str("\n[truncated]");
    }
    out
}

fn status_label(status: SessionStatus) -> &'static str {
    match status {
        SessionStatus::Completed => "completed",
        SessionStatus::Interrupted => "interrupted",
        SessionStatus::Failed => "failed",
    }
}
