//! One persisted policy and one optional timer per current chat.
//! All mutations are serialized with user input and handoff by lock_start.
use am_db::repos::{agent_thread_message, queued_turn, settings};
use am_proto::{new_id, now, AgentThread, AgentThreadEvent, AppEvent, TaskStatus};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::collections::BTreeMap;
use std::hash::{DefaultHasher, Hash, Hasher};

use crate::{AppCore, CoreError};

const PREFIX: &str = "autopilot:";
#[cfg(test)]
mod tests;

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum Strategy {
    Smart,
    Always,
    UntilDone,
}

#[derive(Clone, Copy, Debug, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum HelpAction {
    #[default]
    Continue,
    Wait,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ApprovalMode {
    #[default]
    Ask,
    Deny,
    Read,
    Edit,
    ReadEdit,
}

// Existing chats can continue before a webview has supplied localized defaults.
const DEFAULT_HELP_PROMPT: &str = "Try another approach within the current permissions. Complete any steps that do not need my input. Do not invent missing information or assume my approval. If nothing else can be done, explain exactly what you need from me.";

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct AutopilotConfig {
    pub enabled: bool,
    pub skip_questions: bool,
    #[serde(default)]
    pub approval_mode: ApprovalMode,
    pub follow_up: bool,
    pub strategy: Strategy,
    #[serde(default)]
    pub on_blocked: HelpAction,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub help_prompt: Option<String>,
    pub skip_prompt: String,
    pub continue_prompt: String,
    pub change_prompt: String,
    pub delay_secs: u32,
    pub max_runs: Option<u32>,
    pub until: Option<DateTime<Utc>>,
    pub guard: bool,
    pub change_after: u32,
    pub stop_after: u32,
    pub keep_awake: bool,
    pub profile: String,
}

impl AutopilotConfig {
    fn validate(&self) -> Result<(), CoreError> {
        if self.enabled
            && !(self.skip_questions || self.follow_up || self.approval_mode != ApprovalMode::Ask)
            || self.delay_secs > 86400
            || self.max_runs == Some(0)
            || self.guard && (self.change_after == 0 || self.change_after >= self.stop_after)
            || self.enabled && self.until.is_some_and(|at| at <= now())
            || self.profile.len() > 256
            || [
                self.skip_prompt.as_str(),
                self.help_prompt.as_deref().unwrap_or(DEFAULT_HELP_PROMPT),
                &self.continue_prompt,
                &self.change_prompt,
            ]
            .iter()
            .any(|s| {
                s.trim().is_empty()
                    || s.len() > 16_384
                    || s.contains('\0')
                    || s.contains("<octoai-attachments>")
            })
        {
            return Err(CoreError::NeedsUser(
                "Check the Autopilot prompts, deadline and limits.".into(),
            ));
        }
        Ok(())
    }

    pub(crate) fn active(&self) -> bool {
        self.enabled && self.until.is_none_or(|at| at > now())
    }

    pub(crate) fn guidance(&self) -> String {
        let mut text = String::new();
        if self.approval_mode == ApprovalMode::Deny {
            text.push_str("\n\n[Autopilot · permissions]\nRequests for approval will be denied. Respect denials and do not retry the same action. Try an alternative within existing permissions, then work on independent steps.");
        }
        if self.skip_questions {
            text.push_str("\n\n[Autopilot · clarifications]\nAvoid asking the user questions. Resolve routine choices independently. If a necessary input is missing, work on independent steps first. Never infer consent or provide secrets. This does not grant tool permissions.");
        }
        if self.follow_up {
            text.push_str("\n\n[Autopilot · task status]\nAt the end of your final reply append exactly one standalone status line outside code blocks. Use [[OCTOAI:CONTINUE]] if work remains, [[OCTOAI:DONE]] when the requested task is complete, or [[OCTOAI:BLOCKED]] if all remaining steps require user intervention. Do not invent extra tasks.");
        }
        text
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Autopilot {
    pub config: AutopilotConfig,
    pub phase: String,
    pub runs: u32,
    pub stalls: u32,
    pub due_at: Option<DateTime<Utc>>,
    // A closed or crashed webview can never leave a timer suspended forever.
    #[serde(default)]
    editing_until: Option<DateTime<Utc>>,
    #[serde(default)]
    instruction: Option<String>,
    fingerprints: Vec<u64>,
    automatic: bool,
}

impl Autopilot {
    fn new(config: AutopilotConfig) -> Self {
        Self {
            config,
            phase: "ready".into(),
            runs: 0,
            stalls: 0,
            due_at: None,
            editing_until: None,
            instruction: None,
            fingerprints: vec![],
            automatic: false,
        }
    }

    pub(crate) fn stop(&mut self, phase: &str) {
        self.config.enabled = false;
        self.due_at = None;
        self.editing_until = None;
        self.instruction = None;
        self.phase = phase.into();
        self.automatic = false;
    }

    pub(crate) fn due(&self) -> bool {
        self.config.active() && self.next_launch().is_some_and(|at| at <= now())
    }

    pub(crate) fn next_launch(&self) -> Option<DateTime<Utc>> {
        self.due_at
            .map(|at| self.editing_until.unwrap_or(at).max(at))
    }

    pub(crate) fn retry_instruction(&self) -> Option<&str> {
        self.instruction.as_deref()
    }

    pub(crate) fn waiting_for_help(&self) -> bool {
        self.phase == "help_wait"
    }

    fn handle_help(&mut self) {
        self.due_at = None;
        self.editing_until = None;
        if !self.config.follow_up {
            self.phase = "ready".into();
        } else if self.config.on_blocked == HelpAction::Wait
            || (self.config.guard && self.stalls >= self.config.stop_after)
        {
            // Preserve the request and keep Autopilot enabled for the user's reply.
            self.phase = "help_wait".into();
        } else if self.config.guard && self.stalls == self.config.change_after {
            self.schedule("help_change");
        } else {
            self.schedule("help");
        }
    }

    fn schedule(&mut self, reason: &str) {
        self.instruction = None;
        self.editing_until = None;
        if self.config.max_runs.is_some_and(|limit| self.runs >= limit) {
            self.stop("limit");
            return;
        }
        self.phase = reason.into();
        let delay = if reason == "question" {
            0
        } else {
            self.config.delay_secs
        };
        self.due_at = Some(now() + chrono::Duration::seconds(i64::from(delay)));
    }

    /// Claim a timer only when a provider turn is actually being launched.
    /// An account/network retry without a new message keeps the same counter.
    pub(crate) fn begin(&mut self, manual: bool) -> Option<(String, String)> {
        self.editing_until = None;
        if manual {
            self.instruction = None;
            self.due_at = None;
            self.automatic = false;
            self.stalls = 0;
            self.fingerprints.clear();
        }
        let result = self.due_at.take().map(|_| {
            let prompt: &str = match self.phase.as_str() {
                "question" => &self.config.skip_prompt,
                "change" | "help_change" => &self.config.change_prompt,
                "help" => self
                    .config
                    .help_prompt
                    .as_deref()
                    .unwrap_or(DEFAULT_HELP_PROMPT),
                _ => &self.config.continue_prompt,
            };
            self.runs = self.runs.saturating_add(1);
            self.automatic = true;
            self.instruction = Some(prompt.to_owned());
            (self.phase.clone(), prompt.to_owned())
        });
        self.phase = "working".into();
        result
    }

    fn decide(
        &mut self,
        events: &[AgentThreadEvent],
        marker: Option<&str>,
        terminal_question: bool,
    ) {
        self.instruction = None;
        let config = &self.config;
        if !config.active() {
            self.stop("expired");
            return;
        }
        if !config.follow_up && !terminal_question {
            self.phase = "ready".into();
            self.automatic = false;
            return;
        }
        if marker == Some("DONE") && config.strategy != Strategy::Always {
            self.stop("completed");
            return;
        }
        let needs_help = config.follow_up && marker == Some("BLOCKED");
        let (progress, unfinished) = progress(events, &mut self.fingerprints, !needs_help);
        self.stalls = if self.automatic && !progress {
            self.stalls.saturating_add(1)
        } else {
            0
        };
        if needs_help {
            self.handle_help();
        } else if config.guard && self.stalls >= config.stop_after {
            self.stop("stalled");
        } else if config.guard && self.stalls == config.change_after {
            self.schedule("change");
        } else if terminal_question && config.skip_questions {
            self.schedule("question");
        } else if config.strategy == Strategy::Smart && marker != Some("CONTINUE") && !unfinished {
            self.stop("review");
        } else {
            self.schedule("continue");
        }
    }
}

/// Interpret only an exact trailing control line in a final assistant item.
pub(crate) fn strip_status(text: &mut String) -> Option<&'static str> {
    let line = text.trim_end().rsplit('\n').next()?.trim();
    let marker = match line {
        "[[OCTOAI:CONTINUE]]" => "CONTINUE",
        "[[OCTOAI:DONE]]" => "DONE",
        "[[OCTOAI:BLOCKED]]" => "BLOCKED",
        _ => return None,
    };
    let body = text.trim_end().strip_suffix(line)?.trim_end();
    if body
        .lines()
        .filter(|l| l.trim_start().starts_with("\x60\x60\x60") || l.trim_start().starts_with("~~~"))
        .count()
        % 2
        != 0
    {
        return None;
    }
    text.truncate(body.len());
    Some(marker)
}

// Compare observable results, never tool call IDs, timestamps or the fact
// that another prompt ran. Retain only bounded local fingerprints.
fn progress(events: &[AgentThreadEvent], history: &mut Vec<u64>, count_text: bool) -> (bool, bool) {
    let mut fresh = false;
    let mut evidence = false;
    let mut unfinished = false;
    let mut remember = |kind: &str, value: &str| {
        let mut hasher = DefaultHasher::new();
        kind.hash(&mut hasher);
        value
            .split_whitespace()
            .for_each(|word| word.hash(&mut hasher));
        let key = hasher.finish();
        if !history.contains(&key) {
            history.push(key);
            fresh = true;
        }
    };
    for event in events {
        let text = event.text.as_deref().unwrap_or_default();
        let steps = match event.kind.as_str() {
            "file_changed" | "tool_result" => {
                evidence = true;
                if !text.is_empty() && event.data["ok"] != false {
                    remember(&event.kind, text);
                }
                continue;
            }
            "plan_updated" => &event.data["steps"],
            "tool_use" if text == "TodoWrite" => &event.data["input"]["todos"],
            _ => continue,
        };
        if let Some(steps) = steps.as_array() {
            evidence = true;
            unfinished = false;
            for step in steps {
                match step["status"].as_str() {
                    Some("completed") => remember(
                        "done",
                        step["step"]
                            .as_str()
                            .or(step["content"].as_str())
                            .unwrap_or(""),
                    ),
                    Some("pending" | "in_progress" | "inProgress") => unfinished = true,
                    _ => {}
                }
            }
        }
    }
    // Rewording a request for help isn't evidence of progress.
    if !evidence && count_text {
        if let Some(text) = events
            .iter()
            .rev()
            .find(|e| e.kind == "assistant_text")
            .and_then(|e| e.text.as_deref())
            .filter(|s| !s.trim().is_empty())
        {
            remember("text", text);
        }
    }
    history.drain(..history.len().saturating_sub(256));
    (fresh, unfinished)
}

impl AppCore {
    pub(crate) async fn autopilot(&self, id: &str) -> Result<Option<Autopilot>, CoreError> {
        let value = settings::get(&self.db.pool, &format!("{PREFIX}{id}")).await?;
        value
            .map(|s| serde_json::from_str(&s).map_err(|e| CoreError::Other(e.to_string())))
            .transpose()
    }

    pub async fn list_autopilots(&self) -> Result<BTreeMap<String, Autopilot>, CoreError> {
        Ok(settings::list_prefixed(&self.db.pool, PREFIX)
            .await?
            .into_iter()
            .filter_map(|(id, data)| Some((id, serde_json::from_str(&data).ok()?)))
            .collect())
    }

    pub(crate) async fn save_pilot(&self, id: &str, pilot: &Autopilot) -> Result<(), CoreError> {
        let value = serde_json::to_string(pilot).map_err(|e| CoreError::Other(e.to_string()))?;
        settings::set(&self.db.pool, &format!("{PREFIX}{id}"), &value).await?;
        if pilot.config.enabled {
            if let Some(at) = pilot
                .next_launch()
                .into_iter()
                .chain(pilot.config.until)
                .min()
            {
                self.note_limit_reset_deadline(at);
            }
        }
        Ok(())
    }

    pub async fn edit_autopilot(&self, id: &str, editing: bool) -> Result<(), CoreError> {
        let _launch = self.sessions.lock_start(id).await;
        let Some(mut pilot) = self.autopilot(id).await? else {
            return Ok(());
        };
        if !pilot.config.active() || pilot.due_at.is_none() || pilot.phase == "question" {
            return Ok(());
        }
        if editing {
            pilot.editing_until = Some(now() + chrono::Duration::seconds(45));
        } else if pilot.editing_until.take().is_some() {
            let reason = pilot.phase.clone();
            pilot.schedule(&reason);
        } else {
            return Ok(());
        }
        self.save_pilot(id, &pilot).await?;
        if !editing {
            if let Some(thread) = self.get_agent_thread(id).await? {
                self.events.publish(AppEvent::AgentThreadUpdated(thread));
            }
        }
        Ok(())
    }

    pub async fn set_autopilot(
        &self,
        id: &str,
        config: AutopilotConfig,
        resume: bool,
    ) -> Result<(), CoreError> {
        config.validate()?;
        let _launch = self.sessions.lock_start(id).await;
        let thread = self
            .get_agent_thread(id)
            .await?
            .ok_or(CoreError::NotFound)?;
        if thread.handoff_state == "continued"
            || thread.execution_backend != am_proto::ExecutionBackend::Host
            || self.has_active_collaboration_assignment(id).await?
        {
            return Err(CoreError::NeedsUser(
                "Autopilot requires the current local chat.".into(),
            ));
        }
        let mut pilot = match self.autopilot(id).await? {
            Some(mut old) if old.config.enabled => {
                old.config = config;
                old
            }
            _ => Autopilot::new(config),
        };
        let was_pending = pilot.due_at.is_some() || pilot.waiting_for_help();
        if !pilot.config.enabled {
            pilot.stop("off");
        } else {
            if matches!(pilot.phase.as_str(), "help" | "help_change" | "help_wait") {
                pilot.handle_help();
            } else if pilot.due_at.is_some() {
                if (pilot.phase == "question" && !pilot.config.skip_questions)
                    || (pilot.phase != "question" && !pilot.config.follow_up)
                {
                    pilot.due_at = None;
                    pilot.editing_until = None;
                    pilot.phase = "ready".into();
                } else {
                    let reason = pilot.phase.clone();
                    pilot.schedule(&reason);
                }
            }
            if resume {
                if !matches!(thread.status, TaskStatus::Review | TaskStatus::Paused)
                    || self.sessions.is_active(id).await
                    || !pilot.config.follow_up
                {
                    return Err(CoreError::NeedsUser(
                        "Wait for this turn to finish before resuming.".into(),
                    ));
                }
                pilot.schedule("continue");
                if pilot.due_at.is_some() {
                    pilot.due_at = Some(now())
                }
            }
        }
        self.save_pilot(id, &pilot).await?;
        if pilot.config.active() && pilot.config.approval_mode != ApprovalMode::Ask {
            self.apply_pilot_approvals(id, &pilot.config).await;
        }
        if pilot.config.active() && pilot.config.skip_questions {
            if let Some(turn) = self.skip_pending_questions(id, &pilot.config.skip_prompt) {
                if thread.status == TaskStatus::Review && !self.sessions.is_active(id).await {
                    pilot.schedule("question");
                    self.save_pilot(id, &pilot).await?;
                } else {
                    self.skip_background(id, &turn, &pilot.config.skip_prompt)
                        .await;
                }
            }
        }
        if was_pending
            && pilot.due_at.is_none()
            && !pilot.waiting_for_help()
            && !self.sessions.is_active(id).await
        {
            self.hold_queue(id, "Automatic continuation cancelled")
                .await?;
        }
        self.events.publish(AppEvent::AgentThreadUpdated(thread));
        self.wake_scheduler();
        Ok(())
    }

    pub(crate) async fn stop_pilot(&self, id: &str, reason: &str) -> Result<bool, CoreError> {
        if let Some(mut pilot) = self.autopilot(id).await?.filter(|p| p.config.enabled) {
            pilot.stop(reason);
            self.save_pilot(id, &pilot).await?;
            self.wake_scheduler();
            return Ok(true);
        }
        Ok(false)
    }

    pub(crate) async fn pilot_event(&self, id: &str, turn: &str, reason: &str, text: &str) {
        let event = AgentThreadEvent {
            id: new_id(),
            thread_id: id.into(),
            turn_id: turn.into(),
            role: "app".into(),
            kind: "autopilot".into(),
            text: Some(text.into()),
            data: json!({"reason":reason}),
            client_message_id: None,
            ts: now(),
        };
        if agent_thread_message::insert(&self.db.pool, &event)
            .await
            .is_ok()
        {
            self.events.publish(AppEvent::AgentThreadEvent(event));
        }
    }

    pub(crate) async fn skip_background(&self, id: &str, turn: &str, prompt: &str) {
        self.sessions.steer(id, prompt.into()).await;
        self.pilot_event(id, turn, "background", prompt).await;
    }

    pub(crate) async fn pilot_complete(
        &self,
        thread: &AgentThread,
        turn: &str,
        marker: Option<&str>,
    ) -> Result<bool, CoreError> {
        let id = &thread.id;
        let Some(mut pilot) = self.autopilot(id).await?.filter(|p| p.config.enabled) else {
            return Ok(false);
        };
        if !queued_turn::list_for_thread(&self.db.pool, id)
            .await?
            .is_empty()
        {
            return Ok(false);
        }
        if self.pending_questions().iter().any(|q| &q.thread_id == id) {
            pilot.phase = "answer".into();
        } else {
            let events = agent_thread_message::checkpoint_events(&self.db.pool, turn).await?;
            let last = events.iter().rev().find(|e| {
                matches!(
                    e.kind.as_str(),
                    "user_message"
                        | "assistant_text"
                        | "plan_updated"
                        | "tool_result"
                        | "file_changed"
                        | "tool_use"
                        | "autopilot"
                )
            });
            let terminal_question =
                last.is_some_and(|e| e.kind == "autopilot" && e.data["reason"] == "background");
            if marker == Some("DONE") && pilot.config.active() && self.queue_waiting(id).await? {
                // Even Always must yield to the next real request. Keep the
                // original deadline and run budget across queued requests.
                pilot.begin(true);
                pilot.phase = "ready".into();
            } else {
                pilot.decide(&events, marker, terminal_question);
            }
        }
        self.save_pilot(id, &pilot).await?;
        self.events
            .publish(AppEvent::AgentThreadUpdated(thread.clone()));
        Ok(pilot.due_at.is_some() || pilot.phase == "answer" || pilot.waiting_for_help())
    }
}
