//! Live permission approvals.
//!
//! When a run uses [`PermissionPolicy::Ask`], the agent must ask the user before
//! each gated action. Requests are held in an in-memory registry (the same
//! pattern as the queued-message map); each one publishes an
//! [`AppEvent::ApprovalRequested`] and parks on a oneshot until the UI resolves
//! it, the run ends, or the wait times out. Decisions route back by request id,
//! so attribution is exact regardless of how many runs are in flight.

use std::collections::HashMap;
use std::sync::Arc;
use std::time::Duration;

use am_agents::{ApprovalAsk, ApprovalDecision, ApprovalResponder, PermissionPolicy};
use am_proto::{new_id, now, AgentKind, AppEvent, ApprovalRequest, ApprovalResolution};
use serde_json::json;
use tokio::sync::{oneshot, Mutex};

use crate::{AppCore, ApprovalMode, AutopilotConfig, CoreError};

mod policy;

/// Run context attached to every approval so the UI can route the prompt to the
/// right task/thread/node. Core-internal; the wire-facing shape is
/// [`am_proto::ApprovalRequest`].
#[derive(Debug, Clone, Default)]
pub(crate) struct ApprovalScope {
    pub project_id: Option<String>,
    pub work_node_id: Option<String>,
    pub task_id: Option<String>,
    pub thread_id: Option<String>,
    pub session_id: Option<String>,
}

/// How long to wait for a user decision before auto-denying. A backstop so a
/// forgotten prompt can never wedge an agent forever.
const APPROVAL_TIMEOUT: Duration = Duration::from_secs(900);

pub(crate) struct Pending {
    request: ApprovalRequest,
    tx: oneshot::Sender<ApprovalDecision>,
}

/// In-memory map of pending approvals, keyed by request id.
pub(crate) type ApprovalRegistry = Arc<Mutex<HashMap<String, Pending>>>;

pub(crate) fn new_registry() -> ApprovalRegistry {
    Arc::new(Mutex::new(HashMap::new()))
}

impl AppCore {
    /// Build the per-run approval callback for a provider with a bidirectional
    /// permission channel (Codex app-server or Claude stream-json).
    /// Both `Ask` (prompt for everything) and
    /// `WorkspaceWrite`/Edit (auto-approve edits, prompt on escalation) want live
    /// approval. Chat questions are available independently of permissions.
    pub(crate) fn approver_for(
        &self,
        permission: PermissionPolicy,
        agent: AgentKind,
        scope: ApprovalScope,
    ) -> Option<ApprovalResponder> {
        if !matches!(
            agent,
            AgentKind::Codex | AgentKind::ClaudeCode | AgentKind::ModelApi
        ) {
            return None;
        }
        let chat = scope.thread_id.clone().zip(scope.session_id.clone());
        let interactive = (agent == AgentKind::ModelApi
            && permission == PermissionPolicy::Autonomous)
            || matches!(
                permission,
                PermissionPolicy::Ask | PermissionPolicy::WorkspaceWrite
            );
        if !interactive && chat.is_none() {
            return None;
        }
        let core = self.clone();
        let responder = ApprovalResponder::new(move |ask| {
            if !interactive {
                return Box::pin(async { ApprovalDecision::Deny });
            }
            let core = core.clone();
            let scope = scope.clone();
            Box::pin(async move { core.request_approval(scope, agent, ask).await })
        });
        Some(match chat {
            None => responder,
            Some((thread, turn)) => {
                let core = self.clone();
                responder.with_questions(move |questions| {
                    core.clone()
                        .request_questions(thread.clone(), turn.clone(), questions)
                })
            }
        })
    }

    /// Register a pending approval, broadcast it, and await the user's decision.
    /// Returns [`ApprovalDecision::Deny`] if the run ends or the wait times out.
    pub(crate) async fn request_approval(
        &self,
        scope: ApprovalScope,
        agent: AgentKind,
        ask: ApprovalAsk,
    ) -> ApprovalDecision {
        let _waiting = scope
            .session_id
            .as_deref()
            .and_then(|id| self.account_usage.activity.wait(id));
        let request = ApprovalRequest {
            id: new_id(),
            agent,
            project_id: scope.project_id,
            work_node_id: scope.work_node_id,
            task_id: scope.task_id,
            thread_id: scope.thread_id,
            session_id: scope.session_id,
            kind: ask.kind,
            tool_name: ask.tool_name,
            command: ask.command,
            cwd: ask.cwd,
            input: ask.input,
            reason: ask.reason,
            created_at: now(),
        };

        let (tx, rx) = oneshot::channel();
        {
            let mut pending = self.approvals.lock().await;
            pending.insert(
                request.id.clone(),
                Pending {
                    request: request.clone(),
                    tx,
                },
            );
        }
        let _ = self
            .activity(
                request.project_id.clone(),
                request.task_id.clone(),
                "approval.requested",
                json!({
                    "approval_id": request.id,
                    "agent": agent.as_str(),
                    "kind": request.kind.as_str(),
                    "tool_name": request.tool_name,
                }),
            )
            .await;
        self.events
            .publish(AppEvent::ApprovalRequested(request.clone()));
        if let (Some(id), Some(_)) = (&request.thread_id, &request.session_id) {
            let _guard = self.sessions.lock_start(id).await;
            if let Ok(Some(pilot)) = self.autopilot(id).await {
                self.apply_pilot_approvals(id, &pilot.config).await;
            }
        }

        // Interactive chats wait for an explicit choice or provider teardown.
        // Detached project jobs retain their existing auto-deny deadline.
        let result = if request.thread_id.is_some() {
            Ok(rx.await)
        } else {
            tokio::time::timeout(APPROVAL_TIMEOUT, rx).await
        };
        match result {
            // `resolve_approval` already published the resolution + activity.
            Ok(Ok(decision)) => decision,
            // Sender dropped without a decision (run ended); the canceller
            // published the resolution.
            Ok(Err(_)) => ApprovalDecision::Deny,
            // Timed out: tear down the entry ourselves and announce it.
            Err(_) => {
                let removed = self.approvals.lock().await.remove(&request.id).is_some();
                if removed {
                    self.publish_resolution(
                        &request.id,
                        ApprovalResolution::TimedOut,
                        None,
                        request.project_id.as_deref(),
                        request.task_id.as_deref(),
                    )
                    .await;
                }
                ApprovalDecision::Deny
            }
        }
    }

    pub(crate) async fn apply_pilot_approvals(&self, id: &str, config: &AutopilotConfig) {
        if !config.active() || config.approval_mode == ApprovalMode::Ask {
            return;
        }
        let requests: Vec<_> = self
            .approvals
            .lock()
            .await
            .values()
            .filter(|p| {
                p.request.thread_id.as_deref() == Some(id) && p.request.session_id.is_some()
            })
            .map(|p| p.request.clone())
            .collect();
        if requests.is_empty() {
            return;
        }
        let roots: Vec<_> = self
            .list_thread_repos(id)
            .await
            .unwrap_or_default()
            .into_iter()
            .filter_map(|repo| repo.worktree_path)
            .map(std::path::PathBuf::from)
            .collect();
        for request in requests {
            let Some(turn) = request.session_id.as_deref() else {
                continue;
            };
            let Some(decision) = policy::decide(&request, &roots, config.approval_mode) else {
                continue;
            };
            if config.active() && self.resolve_approval(&request.id, decision).await.is_ok() {
                self.pilot_event(
                    id,
                    turn,
                    if decision.is_allow() {
                        "approved"
                    } else {
                        "denied"
                    },
                    &request.tool_name,
                )
                .await;
            }
        }
    }

    /// Apply a user decision to a pending approval. Errors if it is unknown
    /// (already resolved, timed out, or its run ended).
    pub async fn resolve_approval(
        &self,
        id: &str,
        decision: ApprovalDecision,
    ) -> Result<(), CoreError> {
        if decision == ApprovalDecision::Abort {
            let thread = self
                .approvals
                .lock()
                .await
                .get(id)
                .and_then(|p| p.request.thread_id.clone());
            if let Some(thread) = thread {
                let _launch = self.sessions.lock_start(&thread).await;
                let pending = self.approvals.lock().await;
                if !pending.contains_key(id) {
                    return Ok(());
                }
                // Do not turn close into Deny. The provider may immediately
                // try another operation on Deny. Teardown clears all prompts.
                if self.sessions.cancel(&thread).await {
                    return Ok(());
                }
            }
        }
        let pending = self.approvals.lock().await.remove(id);
        let Some(pending) = pending else {
            let request =
                am_db::repos::collaboration::resolve_approval(&self.db.pool, id, decision)
                    .await?
                    .ok_or(CoreError::NotFound)?;
            self.publish_resolution(
                id,
                ApprovalResolution::Decided,
                Some(decision),
                request.project_id.as_deref(),
                request.task_id.as_deref(),
            )
            .await;
            return Ok(());
        };
        let request = pending.request;
        // Receiver may be gone if the run ended in the same instant; that's fine.
        let _ = pending.tx.send(decision);
        self.publish_resolution(
            id,
            ApprovalResolution::Decided,
            Some(decision),
            request.project_id.as_deref(),
            request.task_id.as_deref(),
        )
        .await;
        Ok(())
    }

    /// All in-flight approvals, for a freshly connected UI to render.
    pub async fn list_pending_approvals(&self) -> Vec<ApprovalRequest> {
        let mut items: Vec<ApprovalRequest> = self
            .approvals
            .lock()
            .await
            .values()
            .map(|p| p.request.clone())
            .collect();
        items.sort_by(|a, b| a.created_at.cmp(&b.created_at).then(a.id.cmp(&b.id)));
        if let Ok(mut remote) =
            am_db::repos::collaboration::list_pending_approvals(&self.db.pool).await
        {
            items.append(&mut remote);
            items.sort_by(|a, b| a.created_at.cmp(&b.created_at).then(a.id.cmp(&b.id)));
        }
        items
    }

    /// Auto-deny and clear every approval belonging to a session/turn that has
    /// ended, so the agent (and any awaiting callback) never hangs. Dropping the
    /// sender resolves `request_approval` to a deny.
    pub(crate) async fn cancel_session_approvals(&self, session_id: &str) {
        self.cancel_session_questions(session_id);
        let cancelled: Vec<ApprovalRequest> = {
            let mut pending = self.approvals.lock().await;
            let ids: Vec<String> = pending
                .iter()
                .filter(|(_, p)| p.request.session_id.as_deref() == Some(session_id))
                .map(|(id, _)| id.clone())
                .collect();
            ids.into_iter()
                .filter_map(|id| pending.remove(&id).map(|p| p.request))
                .collect()
        };
        for request in cancelled {
            self.publish_resolution(
                &request.id,
                ApprovalResolution::Cancelled,
                None,
                request.project_id.as_deref(),
                request.task_id.as_deref(),
            )
            .await;
        }
    }

    #[cfg(test)]
    pub(crate) async fn pending_count(&self) -> usize {
        self.approvals.lock().await.len()
    }

    async fn publish_resolution(
        &self,
        id: &str,
        resolution: ApprovalResolution,
        decision: Option<ApprovalDecision>,
        project_id: Option<&str>,
        task_id: Option<&str>,
    ) {
        let _ = self
            .activity(
                project_id.map(ToString::to_string),
                task_id.map(ToString::to_string),
                "approval.resolved",
                json!({
                    "approval_id": id,
                    "resolution": resolution.as_str(),
                    "decision": decision.map(|d| d.as_str()),
                }),
            )
            .await;
        self.events.publish(AppEvent::ApprovalResolved {
            id: id.to_string(),
            resolution,
            decision,
        });
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use am_agents::ApprovalKind;
    use std::time::Duration;

    async fn core() -> AppCore {
        let dir = std::env::temp_dir().join(format!("am-approval-test-{}", am_proto::new_id()));
        AppCore::new(&dir).await.unwrap()
    }

    fn ask() -> ApprovalAsk {
        ApprovalAsk {
            kind: ApprovalKind::Command,
            tool_name: "command".into(),
            command: Some(vec!["ls".into()]),
            cwd: None,
            input: serde_json::Value::Null,
            reason: None,
        }
    }

    fn scope() -> ApprovalScope {
        ApprovalScope {
            session_id: Some("sess-1".into()),
            ..Default::default()
        }
    }

    #[tokio::test]
    async fn resolve_routes_decision_to_waiter() {
        let core = core().await;
        let task = {
            let core = core.clone();
            tokio::spawn(async move {
                core.request_approval(scope(), AgentKind::Codex, ask())
                    .await
            })
        };
        // Wait for the request to register, then resolve it.
        let id = loop {
            let pending = core.list_pending_approvals().await;
            if let Some(req) = pending.first() {
                break req.id.clone();
            }
            tokio::time::sleep(Duration::from_millis(5)).await;
        };
        core.resolve_approval(&id, ApprovalDecision::Allow)
            .await
            .unwrap();
        assert_eq!(task.await.unwrap(), ApprovalDecision::Allow);
        assert_eq!(core.pending_count().await, 0);
    }

    #[tokio::test]
    async fn cancelling_session_denies_pending() {
        let core = core().await;
        let task = {
            let core = core.clone();
            tokio::spawn(async move {
                core.request_approval(scope(), AgentKind::Codex, ask())
                    .await
            })
        };
        loop {
            if core.pending_count().await > 0 {
                break;
            }
            tokio::time::sleep(Duration::from_millis(5)).await;
        }
        core.cancel_session_approvals("sess-1").await;
        assert_eq!(task.await.unwrap(), ApprovalDecision::Deny);
        assert_eq!(core.pending_count().await, 0);
    }

    #[tokio::test]
    async fn questions_are_scoped_single_use_and_independent_of_permissions() {
        let core = core().await;
        let responder = core
            .approver_for(
                PermissionPolicy::ReadOnly,
                AgentKind::Codex,
                ApprovalScope {
                    thread_id: Some("chat".into()),
                    ..scope()
                },
            )
            .unwrap();
        assert_eq!(responder.ask(ask()).await, ApprovalDecision::Deny);
        let start = || {
            let core = core.clone();
            tokio::spawn(core.request_questions(
                "chat".into(),
                "sess-1".into(),
                serde_json::from_value(json!([{"id":"q", "question":"Where?"}])).unwrap(),
            ))
        };
        let pending = || async {
            tokio::time::timeout(Duration::from_secs(2), async {
                loop {
                    if let Some(req) = core.pending_questions().pop() {
                        break req.id;
                    }
                    tokio::task::yield_now().await;
                }
            })
            .await
            .unwrap()
        };
        let task = start();
        let id = pending().await;
        let answers = am_proto::QuestionAnswers::from([("q".into(), vec!["Here".into()])]);
        assert_eq!(core.pending_questions()[0].thread_id, "chat");
        assert!(core
            .answer_questions("other", &id, answers.clone())
            .await
            .is_err());
        assert!(core
            .answer_questions("chat", &id, Default::default())
            .await
            .is_err());
        assert!(core
            .resolve_approval(&id, ApprovalDecision::Allow)
            .await
            .is_err());
        core.answer_questions("chat", &id, answers.clone())
            .await
            .unwrap();
        assert!(core
            .answer_questions("chat", &id, answers.clone())
            .await
            .is_err());
        assert_eq!(task.await.unwrap(), Some(answers));
        let task = start();
        pending().await;
        core.cancel_session_approvals("sess-1").await;
        assert_eq!(task.await.unwrap(), None);
        let task = start();
        pending().await;
        task.abort();
        let _ = task.await;
        assert!(core.pending_questions().is_empty());
    }

    #[tokio::test]
    async fn resolve_unknown_is_error() {
        let core = core().await;
        assert!(core
            .resolve_approval("nope", ApprovalDecision::Allow)
            .await
            .is_err());
    }
}
