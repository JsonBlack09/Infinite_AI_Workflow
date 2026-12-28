//! Derive conversation state from the selected branch. A model summary
//! cannot change the run state, answer a form or authorize a tool.
use super::{dialogue, AppCore, CoreError};
use am_agents::PlanStep;
use am_db::repos::agent_thread_message as messages;
use am_proto::{AgentThread, TaskStatus};
use serde::Serialize;
use serde_json::{json, Value};
use std::collections::HashMap;

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "snake_case")]
pub(super) enum State {
    Paused,
    AwaitingChoice,
    Finished,
    AnswerQuestion,
    Discuss,
    ReplyToProposal,
    InterruptedWork,
    InterruptedReply,
    NewMessage,
}

impl State {
    pub(super) fn guidance(self) -> &'static str {
        match self {
            Self::Paused => "The user paused. Wait for a new request.",
            Self::AwaitingChoice => "A choice is pending. Preserve the alternatives and wait for the user.",
            Self::Finished => "The previous exchange ended. Wait for the next message.",
            Self::AnswerQuestion => "Answer the user's question in context. A question alone authorizes no changes.",
            Self::Discuss => "Continue the discussion and preserve disagreements and open options.",
            Self::ReplyToProposal => "Resolve the short reply against the immediately preceding proposal. Act only within explicit agreement. Ask if the reference is ambiguous.",
            Self::InterruptedWork => "Check unfinished operations before resuming authorized work. Never repeat a completed operation.",
            Self::InterruptedReply => "Finish the interrupted reply in context. Do not invent a task.",
            Self::NewMessage => "Interpret the new message in context. Later corrections take precedence.",
        }
    }
}

// These are advisory hints only. Never infer consent from sentiment, a
// keyword in a longer message, quoted history or a generated summary.
fn intent(text: &str, has_answer: bool) -> State {
    let value = text.trim();
    if value.ends_with(['?', '？', '؟']) {
        return State::AnswerQuestion;
    }
    let lower = value.trim_end_matches(['.', '!']).trim().to_lowercase();
    if has_answer
        && matches!(
            lower.as_str(),
            "делай"
                | "одобряю"
                | "да"
                | "сделай"
                | "второй"
                | "второй вариант"
                | "первый"
                | "первый вариант"
                | "go ahead"
                | "do it"
                | "yes"
                | "the latter"
                | "the former"
                | "the second one"
        )
    {
        return State::ReplyToProposal;
    }
    if [
        "обсудим ",
        "давай обсудим ",
        "поговорим ",
        "let's discuss ",
        "let’s discuss ",
        "discuss ",
    ]
    .iter()
    .any(|prefix| lower.starts_with(prefix))
    {
        return State::Discuss;
    }
    State::NewMessage
}

pub(super) fn pause(text: &str) -> bool {
    matches!(
        text.trim()
            .trim_end_matches(['.', '!'])
            .to_lowercase()
            .as_str(),
        "пауза"
            | "стоп"
            | "остановись"
            | "приостанови работу"
            | "подожди"
            | "останови работу"
            | "заверши работу сейчас продолжим позже с точки остановки"
            | "продолжим позже"
            | "stop"
            | "pause"
            | "stop working"
            | "pause work"
            | "wait"
    )
}

pub(super) fn pending(core: &AppCore, thread: &str) -> bool {
    core.pending_questions()
        .iter()
        .any(|q| q.thread_id == thread)
}

/// A late quota notification must not answer a form or restart a finished
/// turn. Use only this turn's actual events, independently of context size.
pub(super) async fn on_interruption(
    core: &AppCore,
    thread: &str,
    turn: &str,
    terminal: bool,
) -> Result<Option<State>, CoreError> {
    let events = messages::checkpoint_events(&core.db.pool, turn).await?;
    let latest = events
        .iter()
        .rev()
        .find(|e| matches!(e.kind.as_str(), "user_message" | "question_answered"));
    if latest
        .is_some_and(|e| e.kind == "user_message" && pause(e.text.as_deref().unwrap_or_default()))
    {
        return Ok(Some(State::Paused));
    }
    if pending(core, thread) {
        return Ok(Some(State::AwaitingChoice));
    }
    if terminal
        && events
            .iter()
            .rev()
            .find(|e| {
                matches!(
                    e.kind.as_str(),
                    "assistant_text"
                        | "user_message"
                        | "question_answered"
                        | "tool_use"
                        | "file_changed"
                        | "tool_result"
                )
            })
            .is_some_and(|e| e.kind == "assistant_text")
    {
        return Ok(Some(State::Finished));
    }
    Ok(None)
}

pub(super) async fn classify(
    core: &AppCore,
    t: &AgentThread,
    current: Option<&str>,
    skip: Option<&str>,
    working: bool,
) -> Result<State, CoreError> {
    let draft = current == Some("");
    if draft && t.handoff_state != "continued" {
        if matches!(t.status, TaskStatus::Paused | TaskStatus::Cancelled) {
            return Ok(State::Paused);
        }
        if pending(core, &t.id) || t.status == TaskStatus::AwaitingApproval {
            return Ok(State::AwaitingChoice);
        }
    }
    let mut latest = None;
    let mut preceding_answer = false;
    let mut last_is_question = None;
    let mut before = i64::MAX;
    'read: loop {
        let page = messages::dialogue_page(&core.db.pool, &t.id, 0, before, true).await?;
        if page.is_empty() {
            break;
        }
        for mut line in page {
            before = line.seq;
            if skip == Some(&line.id) {
                continue;
            }
            let form = matches!(line.kind.as_str(), "tool_use" | "question_asked");
            dialogue::clean(&mut line);
            if line.text.trim().is_empty() {
                continue;
            }
            if line.kind == "assistant_text" {
                if latest.is_some() || current.is_some_and(|s| !s.is_empty()) {
                    preceding_answer = true;
                    break 'read;
                }
                last_is_question
                    .get_or_insert(!form && line.text.trim_end().ends_with(['?', '？', '؟']));
            } else if latest.is_none() {
                latest = Some(line);
            } else {
                break 'read;
            }
        }
    }
    if draft && matches!(t.status, TaskStatus::Review | TaskStatus::Done) {
        return Ok(if last_is_question.unwrap_or(false) {
            State::AwaitingChoice
        } else {
            State::Finished
        });
    }
    if let Some(text) = current.filter(|s| !s.is_empty()) {
        return Ok(intent(
            text.split("\n\nUse the ").next().unwrap_or(text),
            preceding_answer,
        ));
    }
    if let Some(line) = latest {
        if line.steer || !working {
            let hint = intent(&line.text, preceding_answer);
            if hint != State::NewMessage || line.steer {
                return Ok(hint);
            }
        }
    }
    Ok(if working {
        State::InterruptedWork
    } else {
        State::InterruptedReply
    })
}

#[derive(Default)]
pub(super) struct Work {
    pub active: bool,
    pub has_files: bool,
    pub text: String,
}

/// Pair results with calls in the same turn. Read backwards by pages and
/// emit only whole JSON records in chronological order. The DB retains
/// the complete operation history independently of the prompt allowance.
pub(super) async fn work(
    core: &AppCore,
    thread: &str,
    allowance: usize,
) -> Result<Work, CoreError> {
    let mut results = HashMap::new();
    let mut records = Vec::new();
    let mut work = Work::default();
    let mut remaining = allowance.saturating_sub(30);
    let mut before = i64::MAX;
    let mut plan_seen = false;
    'read: while remaining > 20 {
        let page = messages::work_page(&core.db.pool, thread, before).await?;
        if page.is_empty() {
            break;
        }
        for event in page {
            before = event.seq;
            let name = event.label.as_deref().unwrap_or_default();
            let record = match event.kind.as_str() {
                "tool_result" => {
                    if let (Some(call), Some(ok)) = (event.call, event.ok) {
                        results.entry((event.turn_id, call)).or_insert(ok);
                    }
                    continue;
                }
                "tool_use"
                    if matches!(
                        name,
                        "AskUserQuestion" | "request_user_input" | "request_user_input_async"
                    ) =>
                {
                    continue
                }
                "tool_use" if name != "TodoWrite" => {
                    let result = event
                        .call
                        .and_then(|id| results.remove(&(event.turn_id, id)));
                    let status = match result {
                        Some(true) => "succeeded",
                        Some(false) => "failed",
                        None => "unknown",
                    };
                    let safe = if !name.is_empty()
                        && name.len() <= 96
                        && name
                            .bytes()
                            .all(|b| b.is_ascii_alphanumeric() || b"_.:-".contains(&b))
                    {
                        name
                    } else {
                        "tool"
                    };
                    json!({"tool":safe,"status":status})
                }
                "file_changed" => {
                    let path = name.split_once(' ').map_or(name, |(_, s)| s);
                    json!({"file":path,"change":event.change_kind.as_deref().unwrap_or("reported")})
                }
                _ if !plan_seen && event.active => {
                    plan_seen = true;
                    let steps: Vec<PlanStep> =
                        serde_json::from_str(event.plan.as_deref().unwrap_or("[]"))
                            .unwrap_or_default();
                    let mut public = Vec::<Value>::new();
                    for step in steps.into_iter().filter(|s| s.status != "completed") {
                        let item = json!({"step":step.step,"status":step.status});
                        if dialogue::cost(&item.to_string()) > remaining / 2 {
                            break;
                        }
                        public.push(item);
                    }
                    if public.is_empty() {
                        continue;
                    }
                    json!({"plan":public})
                }
                _ => continue,
            };
            let n = dialogue::cost(&record.to_string());
            if n > remaining {
                if !records.is_empty() {
                    break 'read;
                }
                continue;
            }
            remaining -= n;
            work.active |= event.active;
            work.has_files |= event.kind == "file_changed";
            records.push(record);
        }
    }
    if !records.is_empty() {
        records.reverse();
        work.text = serde_json::to_string(&records)
            .expect("JSON data")
            .replace('<', "\\u003c");
    }
    Ok(work)
}
