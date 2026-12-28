//! Bounded, provider-independent context for resuming a chat in a fresh session.
use super::push_section;
use am_agents::{AgentKind, PlanStep, SessionStatus};
use am_proto::{now, AgentThread, AgentThreadEvent};

const MAX_THREAD_PROGRESS_BYTES: usize = 20 * 1024;

fn quote(text: &str) -> String {
    format!("> {}", text.trim().replace('\n', "\n> "))
}

fn section(out: &mut String, heading: &str, value: &str, max: usize) {
    if !value.trim().is_empty() {
        push_section(out, heading, &quote(&truncate_text(value, max)));
    }
}

/// Collapse both pre-upgrade logs and current entries by subject. Only known
/// fields of a handoff are evidence. In particular its last user message,
/// stale next actions, agent names and unrelated dirty files are not evidence.
pub(super) fn work_summary(progress: &str) -> String {
    summary(progress, false, true)
}

pub(super) fn additional_evidence(progress: &str, include_files: bool) -> String {
    summary(progress, false, include_files)
}

pub(super) fn legacy_reports(progress: &str) -> String {
    summary(progress, true, true)
}

fn summary(progress: &str, legacy: bool, include_files: bool) -> String {
    let progress = bounded_progress(progress);
    let entries = progress.split("### Handoff ").collect::<Vec<_>>();
    let mut parts = entries.into_iter();
    let notes = parts
        .next()
        .unwrap_or("")
        .trim()
        .trim_start_matches("Older handoff entries were trimmed.")
        .trim();
    let mut out = String::new();
    if !legacy && !notes.starts_with("Earlier next steps") {
        section(&mut out, "Saved background", notes, 1200);
    }
    let mut changes = Vec::new();
    let mut checks = Vec::new();
    let mut completed = Vec::new();
    let mut updates = Vec::new();
    let mut questions = Vec::new();
    let mut milestone = None;
    for entry in parts.rev() {
        let entry = entry.split("\nEarlier next steps").next().unwrap_or("");
        let (facts, report) = entry
            .split_once("Recent assistant updates (may be partial):\n")
            .unwrap_or((entry, ""));
        if legacy && milestone.is_none() && updates.len() < 2 {
            let narrative = report
                .lines()
                .take_while(|line| line.starts_with("> "))
                .map(|line| &line[2..])
                .filter(|line| !line.trim().starts_with("[[OCTOAI:"))
                .collect::<Vec<_>>()
                .join("\n");
            let narrative = narrative.trim();
            if !narrative.is_empty() && !updates.iter().any(|u| u == narrative) {
                updates.push(narrative.to_owned());
            }
        }
        for line in facts.lines() {
            if let Some(value) = line.strip_prefix("- Work summary: ").filter(|_| legacy) {
                milestone.get_or_insert(value);
                continue;
            }
            if legacy {
                continue;
            }
            // The latest result for a check wins, including an unknown
            // outcome. A superseded failure must not look like a new blocker.
            if let Some(value) = line.strip_prefix("- Recent checks in order: ") {
                for item in value.rsplit(", ") {
                    let name = item.split(" (").next();
                    if checks.len() < 6
                        && !checks.iter().any(|s: &&str| s.split(" (").next() == name)
                    {
                        checks.push(item);
                    }
                }
            }
            for (prefix, items, count) in [
                ("- Recent reported edits (newest first): ", &mut changes, 10),
                (
                    "- Plan steps marked complete (newest first): ",
                    &mut completed,
                    5,
                ),
                ("- Clarification asked: ", &mut questions, 3),
            ] {
                if let Some(value) = line.strip_prefix(prefix) {
                    if items.len() < count && !items.contains(&value) {
                        items.push(value);
                    }
                }
            }
        }
    }
    if let Some(summary) = milestone {
        section(
            &mut out,
            "Working summary from the assistant (verify against newer evidence)",
            summary,
            1800,
        );
    }
    updates.reverse();
    let updates = updates.join("\n\n");
    // Prefer the end of the latest update, including the stopping point.
    let start = updates
        .char_indices()
        .rev()
        .nth(3200)
        .map_or(0, |(pos, ch)| pos + ch.len_utf8());
    for (heading, value, limit) in [
        (
            "Progress reported by the assistant (may be partial)",
            &updates[start..],
            3200,
        ),
        ("Completed plan steps", &completed.join(", "), 900),
        (
            "Files changed (most recent first)",
            &if include_files {
                changes.join(", ")
            } else {
                String::new()
            },
            1800,
        ),
        ("Checks reported by tools", &checks.join(", "), 600),
        ("Questions previously asked", &questions.join(", "), 600),
    ] {
        section(&mut out, heading, value, limit);
    }
    out
}

pub(super) fn remaining_steps(out: &mut String, thread: &AgentThread) {
    if !thread
        .next_actions
        .starts_with("The previous request completed.")
    {
        section(
            out,
            "Stopping point and remaining steps (verify against later changes)",
            &thread
                .next_actions
                .replace("<octoai-attachments>", "[previous attachments]")
                .replace("</octoai-attachments>", ""),
            1400,
        );
    }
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
) -> String {
    let mut out = format!(
        "### Handoff {} ({})\n- Agent: {}\n",
        now().to_rfc3339(),
        status_label(status),
        agent.label()
    );
    // Public forms are replayed in order with their options by dialogue_page.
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
    // Assistant replies are kept in the chronological transcript. Repeating
    // them in the tool checkpoint used to crowd out earlier evidence.
    out.trim_end().to_owned()
}

/// Keep at most one plan. A later plan (including all-completed) replaces
/// it; a tool-only turn on the same request retains it.
pub(super) fn record_work(
    thread: &mut AgentThread,
    agent: AgentKind,
    status: SessionStatus,
    events: &[AgentThreadEvent],
) {
    let summary = build_thread_handoff_summary(agent, status, events);
    thread.progress = append_thread_progress(&thread.progress, &summary);
    let mut next = thread_next_actions(status, events);
    if status != SessionStatus::Completed
        && !events.iter().any(|e| {
            e.kind == "plan_updated"
                || (e.kind == "tool_use" && e.text.as_deref() == Some("TodoWrite"))
                || (e.kind == "user_message" && e.data["steer"] != true)
        })
    {
        for line in thread
            .next_actions
            .lines()
            .filter(|s| s.starts_with("- In progress: ") || s.starts_with("- Pending: "))
            .take(5)
        {
            next.push('\n');
            next.push_str(line);
        }
    }
    thread.next_actions = next;
}

pub(super) fn thread_next_actions(status: SessionStatus, events: &[AgentThreadEvent]) -> String {
    if status == SessionStatus::Completed {
        return String::new();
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
    for (states, label, count) in [
        (&["inProgress", "in_progress"][..], "In progress", 2),
        (&["pending"][..], "Pending", 3),
    ] {
        for step in plan
            .iter()
            .filter(|s| states.contains(&s.status.as_str()))
            .take(count)
        {
            actions.push_str(&format!("\n- {label}: {}", truncate_text(&step.step, 190)));
        }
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
