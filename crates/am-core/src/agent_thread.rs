use std::io::ErrorKind;
use std::path::{Path, PathBuf};
use std::process::Command;

use am_agents::{
    AgentKind, NormalizedEvent, PermissionPolicy, QuotaWindowKind, SessionHandle, SessionRef,
    SessionSpec, SessionStatus,
};
use am_proto::{
    new_id, now, AgentThread, AgentThreadApplyResult, AgentThreadDiff, AgentThreadEvent,
    AgentThreadRepoApplyResult, AgentThreadRepoDiff, AgentThreadUpdate, AppEvent,
    AvailabilityState, ExecutionBackend, FileChange, ModelTargetKind, NewAgentThread,
    NewWorkbenchSessionGroup, Project, QueuedTurn, SessionState, TaskBudget, TaskDiff, TaskStatus,
    WorkbenchSessionGroup, WorkbenchSessionGroupUpdate,
};
use serde_json::json;
use tokio::sync::mpsc::Receiver;

use crate::account_health::{AccountRefusal, NextAccount, RunAccount};
use crate::local_models::{
    legacy_run_target_hash, normalize_model_target, run_target_hash, target_hash_matches,
};
use crate::policy::PolicyPreflightInput;
use crate::provider_accounts::AccountSelection;
use crate::sandbox::SandboxLease;
use crate::{AppCore, ApprovalScope, CoreError};

const THREAD_CONTEXT_FILE: &str = "TASK_CONTEXT.md";
const CLAUDE_FILE: &str = "CLAUDE.md";
const AGENTS_FILE: &str = "AGENTS.md";
const GENERATED_CONTEXT_FILES: &[&str] = &[THREAD_CONTEXT_FILE, CLAUDE_FILE, AGENTS_FILE];
mod checkpoint;
mod conversation_state;
mod dialogue;
mod permission;
pub(crate) mod queue;
pub(crate) use checkpoint::append_thread_progress;
#[cfg(test)]
use checkpoint::{build_thread_handoff_summary, thread_next_actions};
const MAX_EVENT_TEXT_CHARS: usize = 2_000;
const CANCEL_SETTLE: std::time::Duration = std::time::Duration::from_secs(10);
const PERCENTAGE_BUDGET_LIMITED: &str = "A percentage budget pauses when its provider is limited. It does not move to another provider, because their percentages cannot be compared.";

#[derive(Debug, Clone)]
struct PendingThreadMessage {
    text: String,
    /// Keep a future request editable when the provider fails to start.
    defer_echo: bool,
    echo_user_message: bool,
    client_message_id: Option<String>,
    /// It waited in the queue, so nobody is there to hear that it failed.
    queued: bool,
}

impl PendingThreadMessage {
    fn public(text: String, client_message_id: Option<String>) -> Self {
        Self {
            text,
            defer_echo: false,
            echo_user_message: true,
            client_message_id,
            queued: false,
        }
    }

    fn from_queued(queued: QueuedTurn) -> Self {
        Self {
            text: queued.message,
            defer_echo: false,
            echo_user_message: queued.echo_user_message,
            client_message_id: queued.client_message_id,
            queued: true,
        }
    }
}

/// A run on its way to its first event.
struct ThreadStart {
    /// Keeps other starts of the same chat waiting.
    launch: Option<tokio::sync::OwnedMutexGuard<()>>,
    /// What the run is asked to do. Empty once the queue keeps it.
    message: Option<PendingThreadMessage>,
    /// Set as soon as the chat shows the run.
    turn_id: Option<String>,
}

impl ThreadStart {
    /// The user has just sent the message and hears about a failure.
    fn attended(&self) -> bool {
        self.message.as_ref().is_some_and(|message| !message.queued)
    }
}

#[derive(Debug, Clone)]
struct ThreadWorkspace {
    path: PathBuf,
    uses_visible_repo: bool,
}

impl AppCore {
    pub async fn ensure_workbench_project(&self) -> Result<Project, CoreError> {
        if let Some(existing) = self
            .list_projects()
            .await?
            .into_iter()
            .find(|project| project.name == "Workbench")
        {
            return Ok(existing);
        }

        self.create_project(am_proto::NewProject {
            name: "Workbench".to_string(),
            description: Some("Default workspace for agent sessions.".to_string()),
        })
        .await
    }

    pub async fn list_agent_threads(
        &self,
        project_id: Option<&str>,
    ) -> Result<Vec<AgentThread>, CoreError> {
        Ok(am_db::repos::agent_thread::list(&self.db.pool, project_id).await?)
    }

    pub async fn list_workbench_session_groups(
        &self,
        project_id: Option<&str>,
    ) -> Result<Vec<WorkbenchSessionGroup>, CoreError> {
        Ok(am_db::repos::agent_thread::list_groups(&self.db.pool, project_id).await?)
    }

    pub async fn create_workbench_session_group(
        &self,
        input: NewWorkbenchSessionGroup,
    ) -> Result<WorkbenchSessionGroup, CoreError> {
        let group = am_db::repos::agent_thread::create_group(&self.db.pool, input).await?;
        self.activity(
            group.project_id.clone(),
            None,
            "thread_group.created",
            json!({ "group_id": group.id, "name": group.name }),
        )
        .await?;
        Ok(group)
    }

    pub async fn update_workbench_session_group(
        &self,
        id: &str,
        patch: WorkbenchSessionGroupUpdate,
    ) -> Result<WorkbenchSessionGroup, CoreError> {
        let group = am_db::repos::agent_thread::update_group(&self.db.pool, id, patch).await?;
        self.activity(
            group.project_id.clone(),
            None,
            "thread_group.updated",
            json!({ "group_id": group.id, "name": group.name }),
        )
        .await?;
        Ok(group)
    }

    pub async fn delete_workbench_session_group(&self, id: &str) -> Result<(), CoreError> {
        am_db::repos::agent_thread::delete_group(&self.db.pool, id).await?;
        self.activity(
            None,
            None,
            "thread_group.deleted",
            json!({ "group_id": id }),
        )
        .await?;
        Ok(())
    }

    pub async fn assign_agent_thread_group(
        &self,
        thread_id: &str,
        group_id: Option<&str>,
    ) -> Result<AgentThread, CoreError> {
        let thread =
            am_db::repos::agent_thread::assign_group(&self.db.pool, thread_id, group_id).await?;
        self.events
            .publish(AppEvent::AgentThreadUpdated(thread.clone()));
        self.activity(
            thread.project_id.clone(),
            None,
            "thread.group_assigned",
            json!({ "thread_id": thread.id, "group_id": thread.group_id.clone() }),
        )
        .await?;
        Ok(thread)
    }

    pub async fn create_agent_thread(
        &self,
        mut input: NewAgentThread,
    ) -> Result<AgentThread, CoreError> {
        if input.execution_backend.is_none() {
            input.execution_backend = Some(
                self.get_sandbox_policy()
                    .await
                    .unwrap_or_default()
                    .default_backend,
            );
        }
        if input.auto_title {
            if let Some(title) = input
                .objective
                .as_deref()
                .and_then(crate::chat_title::local_title)
            {
                input.title = title;
                input.auto_title = false;
            }
        }
        let repo_ids = input.repo_ids.clone();
        for repo_id in &repo_ids {
            am_db::repos::repo::get(&self.db.pool, repo_id)
                .await?
                .ok_or(CoreError::NotFound)?;
        }

        let thread = am_db::repos::agent_thread::create(&self.db.pool, input).await?;
        if !repo_ids.is_empty() {
            am_db::repos::agent_thread_repo::replace_repos(&self.db.pool, &thread.id, &repo_ids)
                .await?;
        }
        self.events
            .publish(AppEvent::AgentThreadCreated(thread.clone()));
        self.activity(
            thread.project_id.clone(),
            None,
            "thread.created",
            json!({ "thread_id": thread.id, "title": thread.title }),
        )
        .await?;
        Ok(thread)
    }

    pub async fn get_agent_thread(&self, id: &str) -> Result<Option<AgentThread>, CoreError> {
        Ok(am_db::repos::agent_thread::get(&self.db.pool, id).await?)
    }

    /// Saves the order the user arranged their threads in.
    pub async fn reorder_agent_threads(&self, ordered_ids: Vec<String>) -> Result<(), CoreError> {
        if ordered_ids.len() > 10_000 {
            return Err(CoreError::Other("too many threads to reorder".into()));
        }
        am_db::repos::agent_thread::set_order(&self.db.pool, &ordered_ids).await?;
        Ok(())
    }

    pub async fn update_agent_thread(
        &self,
        id: &str,
        patch: AgentThreadUpdate,
    ) -> Result<AgentThread, CoreError> {
        if let Some(requested) = patch.task_budget.as_ref() {
            let current = am_db::repos::agent_thread::get(&self.db.pool, id)
                .await?
                .ok_or(CoreError::NotFound)?;
            if self.sessions.is_active(id).await && current.task_budget != *requested {
                return Err(CoreError::Other(
                    "Stop the session before changing its task budget.".into(),
                ));
            }
            let has_started = !am_db::repos::agent_turn::list_for_thread(&self.db.pool, id)
                .await?
                .is_empty();
            crate::budget::validate_change(&current.task_budget, requested, has_started)
                .map_err(CoreError::Other)?;
        }
        let thread = am_db::repos::agent_thread::update(&self.db.pool, id, patch).await?;
        self.events
            .publish(AppEvent::AgentThreadUpdated(thread.clone()));
        self.activity(
            thread.project_id.clone(),
            None,
            "thread.updated",
            json!({ "thread_id": thread.id, "status": thread.status.as_str() }),
        )
        .await?;
        if matches!(thread.status, TaskStatus::Done | TaskStatus::Cancelled)
            && !self.sessions.is_active(&thread.id).await
        {
            self.cleanup_thread_sandboxes(&thread.id).await;
        }
        Ok(thread)
    }

    pub async fn delete_agent_thread(&self, id: &str, force: bool) -> Result<(), CoreError> {
        let (thread, active) = self.prepare_thread_deletion(id, force).await?;
        self.cleanup_thread_files(&thread).await?;
        am_db::repos::agent_thread::delete(&self.db.pool, id).await?;
        am_db::repos::settings::delete(&self.db.pool, &format!("autopilot:{id}")).await?;
        self.dismiss_message_questions(id);
        self.activity(
            thread.project_id,
            None,
            if active {
                "thread.force_deleted"
            } else {
                "thread.deleted"
            },
            json!({ "thread_id": id, "was_running": active }),
        )
        .await?;
        Ok(())
    }

    /// Build the same bounded history as automatic rotation without starting a turn.
    pub async fn chat_context(&self, id: &str) -> Result<String, CoreError> {
        let mut thread = self
            .get_agent_thread(id)
            .await?
            .ok_or(CoreError::NotFound)?;
        let active = am_db::repos::agent_thread_message::active_request(&self.db.pool, id)
            .await?
            .map(|text| am_agents::attachments::display_text(&text));
        // A manual draft can be opened before the running turn has ended.
        // Include its public work without mutating the source chat.
        if thread.status == TaskStatus::Running {
            if let Some(turn) = am_db::repos::agent_turn::list_for_thread(&self.db.pool, id)
                .await?
                .into_iter()
                .rev()
                .find(|t| t.state == SessionState::Running)
            {
                let events =
                    am_db::repos::agent_thread_message::checkpoint_events(&self.db.pool, &turn.id)
                        .await?;
                if checkpoint::work_started(turn.agent_kind, &events) {
                    checkpoint::record_work(
                        &mut thread,
                        turn.agent_kind,
                        SessionStatus::Interrupted,
                        &events,
                    );
                }
            }
        }
        let agent = thread
            .active_agent
            .or(thread.preferred_agent)
            .unwrap_or(AgentKind::Codex);
        Ok(dialogue::context(
            self,
            &thread,
            agent,
            Some(""),
            active.as_deref(),
            None,
            false,
        )
        .await?
        .text)
    }

    pub async fn delete_chat_branch(
        &self,
        head: &str,
        mut ids: Vec<String>,
        force: bool,
    ) -> Result<(), CoreError> {
        use am_db::repos::agent_thread::{delete_branch, matches_branch};
        let changed = || {
            CoreError::NeedsUser("Chat history changed. Refresh and confirm deletion again.".into())
        };
        ids.sort_unstable();
        if !matches_branch(&self.db.pool, head, &ids).await? {
            return Err(changed());
        }
        let (thread, active) = self.prepare_thread_deletion(head, force).await?;
        // Only the current part owns the workspace. A handoff may have won
        // while cancelling, so recheck before touching managed files.
        let _guard = self.sessions.lock_start(head).await;
        if self.sessions.is_active(head).await || !matches_branch(&self.db.pool, head, &ids).await?
        {
            return Err(changed());
        }
        self.cleanup_thread_files(&thread).await?;
        if !delete_branch(&self.db.pool, head, &ids).await? {
            return Err(changed());
        }
        for id in &ids {
            self.dismiss_message_questions(id);
            self.retries.forget(id);
        }
        self.activity(
            thread.project_id,
            None,
            "thread.deleted",
            json!({ "thread_id": head, "parts": ids.len(), "was_running": active }),
        )
        .await?;
        Ok(())
    }

    async fn prepare_thread_deletion(
        &self,
        id: &str,
        force: bool,
    ) -> Result<(AgentThread, bool), CoreError> {
        let active = self.sessions.is_active(id).await;
        if active && !force {
            return Err(CoreError::Other(
                "Stop the running session before deleting it.".into(),
            ));
        }
        let thread = am_db::repos::agent_thread::get(&self.db.pool, id)
            .await?
            .ok_or(CoreError::NotFound)?;
        if active {
            let _ = self.sessions.cancel(id).await;
            if !self.sessions.wait_until_inactive(id, CANCEL_SETTLE).await {
                return Err(CoreError::Other(
                    "the running session did not stop before deletion timed out".into(),
                ));
            }
        }
        Ok((thread, active))
    }

    async fn cleanup_thread_files(&self, thread: &AgentThread) -> Result<(), CoreError> {
        let id = &thread.id;
        self.cleanup_thread_sandboxes(id).await;
        let links = am_db::repos::agent_thread_repo::list_for_thread(&self.db.pool, id).await?;
        for link in links {
            let Some(worktree_path) = link.worktree_path else {
                continue;
            };
            let Some(repo) = am_db::repos::repo::get(&self.db.pool, &link.repo_id).await? else {
                continue;
            };
            let Some(repo_path) = repo.local_path else {
                continue;
            };
            let worktree = PathBuf::from(worktree_path);
            let visible_repo = PathBuf::from(repo_path);
            if same_path(&worktree, &visible_repo) {
                continue;
            }
            let managed_root =
                self.thread_workspace_path(thread.workspace_id(), link.workspace_backend);
            let expected = managed_root.join(safe_repo_dir(&link.repo_name, &link.repo_id));
            if worktree != expected {
                return Err(CoreError::Other(format!(
                    "Refusing to remove a thread workspace outside its expected path: {}",
                    worktree.display()
                )));
            }
            if worktree.exists() {
                let resolved_root = managed_root
                    .canonicalize()
                    .map_err(|error| CoreError::Other(error.to_string()))?;
                let resolved_worktree = worktree
                    .canonicalize()
                    .map_err(|error| CoreError::Other(error.to_string()))?;
                if !resolved_worktree.starts_with(&resolved_root) {
                    return Err(CoreError::Other(format!(
                        "Refusing to remove a thread workspace outside its managed directory: {}",
                        worktree.display()
                    )));
                }
            }
            let branch = link.branch.clone();
            let backend = link.workspace_backend;
            tokio::task::spawn_blocking(move || {
                cleanup_managed_workspace(&visible_repo, &worktree, branch.as_deref(), backend)
            })
            .await
            .map_err(|error| CoreError::Other(error.to_string()))??;
        }
        Ok(())
    }

    pub async fn assign_thread_repos(
        &self,
        thread_id: &str,
        repo_ids: Vec<String>,
    ) -> Result<Vec<am_proto::AgentThreadRepo>, CoreError> {
        let thread = am_db::repos::agent_thread::get(&self.db.pool, thread_id)
            .await?
            .ok_or(CoreError::NotFound)?;
        for repo_id in &repo_ids {
            am_db::repos::repo::get(&self.db.pool, repo_id)
                .await?
                .ok_or(CoreError::NotFound)?;
        }
        let existing =
            am_db::repos::agent_thread_repo::list_for_thread(&self.db.pool, thread_id).await?;
        if existing.iter().any(|repo| repo.worktree_path.is_some()) {
            return Err(CoreError::Other(
                "cannot change repositories after a thread workspace has been created".into(),
            ));
        }
        am_db::repos::agent_thread_repo::replace_repos(&self.db.pool, thread_id, &repo_ids).await?;
        self.activity(
            thread.project_id,
            None,
            "thread.repos_selected",
            json!({ "thread_id": thread_id, "repo_count": repo_ids.len() }),
        )
        .await?;
        self.list_thread_repos(thread_id).await
    }

    pub async fn list_thread_repos(
        &self,
        thread_id: &str,
    ) -> Result<Vec<am_proto::AgentThreadRepo>, CoreError> {
        Ok(am_db::repos::agent_thread_repo::list_for_thread(&self.db.pool, thread_id).await?)
    }

    pub async fn run_agent_thread(
        &self,
        thread_id: &str,
        agent: AgentKind,
        permission: PermissionPolicy,
        message: Option<String>,
    ) -> Result<String, CoreError> {
        self.run_agent_thread_inner(
            thread_id,
            agent,
            permission,
            message.map(|message| PendingThreadMessage::public(message, None)),
            None,
        )
        .await
    }

    pub async fn run_agent_thread_with_client_message(
        &self,
        thread_id: &str,
        agent: AgentKind,
        permission: PermissionPolicy,
        message: Option<String>,
        execution_backend: Option<ExecutionBackend>,
        client_message_id: Option<String>,
    ) -> Result<String, CoreError> {
        self.run_agent_thread_inner(
            thread_id,
            agent,
            permission,
            message.map(|message| PendingThreadMessage::public(message, client_message_id)),
            execution_backend,
        )
        .await
    }

    pub async fn run_agent_thread_with_backend(
        &self,
        thread_id: &str,
        agent: AgentKind,
        permission: PermissionPolicy,
        message: Option<String>,
        execution_backend: Option<ExecutionBackend>,
    ) -> Result<String, CoreError> {
        self.run_agent_thread_inner(
            thread_id,
            agent,
            permission,
            message.map(|message| PendingThreadMessage::public(message, None)),
            execution_backend,
        )
        .await
    }

    async fn run_agent_thread_inner(
        &self,
        thread_id: &str,
        agent: AgentKind,
        permission: PermissionPolicy,
        message: Option<PendingThreadMessage>,
        execution_backend: Option<ExecutionBackend>,
    ) -> Result<String, CoreError> {
        let launch = self.sessions.lock_start(thread_id).await;
        self.run_agent_thread_inner_locked(
            thread_id,
            agent,
            permission,
            message,
            execution_backend,
            launch,
        )
        .await
    }

    pub(crate) async fn start_scheduled_thread(
        &self,
        thread_id: &str,
        agent: AgentKind,
        permission: PermissionPolicy,
        launch: tokio::sync::OwnedMutexGuard<()>,
    ) -> Result<String, CoreError> {
        self.run_agent_thread_inner_locked(thread_id, agent, permission, None, None, launch)
            .await
    }

    async fn run_agent_thread_inner_locked(
        &self,
        thread_id: &str,
        agent: AgentKind,
        permission: PermissionPolicy,
        message: Option<PendingThreadMessage>,
        execution_backend: Option<ExecutionBackend>,
        launch: tokio::sync::OwnedMutexGuard<()>,
    ) -> Result<String, CoreError> {
        let mut start = ThreadStart {
            launch: Some(launch),
            message,
            turn_id: None,
        };
        let result = self
            .start_agent_thread(thread_id, agent, permission, execution_backend, &mut start)
            .await;
        if let Err(error) = &result {
            self.abandon_thread_start(thread_id, agent, permission, start, error)
                .await;
        }
        result
    }

    /// Leaves a chat in order after a run that could not start: a message from
    /// the queue goes back there, and the chat does not look busy any more.
    async fn abandon_thread_start(
        &self,
        thread_id: &str,
        agent: AgentKind,
        permission: PermissionPolicy,
        start: ThreadStart,
        error: &CoreError,
    ) {
        let attended = start.attended();
        let message = start.message.as_ref().filter(|message| message.queued);
        if message.is_none() && start.turn_id.is_none() {
            return;
        }
        if let Some(message) = message {
            let _ = self
                .queue_message(thread_id, agent, permission, message, None)
                .await;
        }
        if let Some(turn_id) = &start.turn_id {
            let _ = am_db::repos::agent_turn::finish(&self.db.pool, turn_id, SessionState::Failed)
                .await;
            self.add_thread_error(thread_id, turn_id, error.to_string())
                .await;
        }
        let Ok(Some(mut thread)) = am_db::repos::agent_thread::get(&self.db.pool, thread_id).await
        else {
            return;
        };
        thread.status = match error {
            _ if thread.status == TaskStatus::RunningInCloud => return,
            _ if attended => TaskStatus::Failed,
            CoreError::NeedsUser(_) => TaskStatus::Paused,
            // The scheduler tries again, and tells the user when it gives up.
            _ => TaskStatus::Queued,
        };
        if let Ok(saved) = am_db::repos::agent_thread::save(&self.db.pool, &thread).await {
            self.events.publish(AppEvent::AgentThreadUpdated(saved));
        }
    }

    /// Shows an error in the chat, below what the run did.
    pub(crate) async fn add_thread_error(&self, thread_id: &str, turn_id: &str, message: String) {
        let error = NormalizedEvent::Error {
            message,
            retryable: true,
        };
        let event = map_thread_event(thread_id, turn_id, &error);
        let _ = am_db::repos::agent_thread_message::insert(&self.db.pool, &event).await;
        self.events.publish(AppEvent::AgentThreadEvent(event));
    }

    /// Puts a message into the queue of a chat. One that has already waited
    /// there goes back to the front, so that later ones do not overtake it.
    async fn queue_message(
        &self,
        thread_id: &str,
        agent: AgentKind,
        permission: PermissionPolicy,
        message: &PendingThreadMessage,
        policy_envelope_id: Option<&str>,
    ) -> Result<QueuedTurn, CoreError> {
        let waiting = if message.queued {
            am_db::repos::queued_turn::list_for_thread(&self.db.pool, thread_id).await?
        } else {
            Vec::new()
        };
        let queued = am_db::repos::queued_turn::enqueue_with_echo(
            &self.db.pool,
            thread_id,
            agent,
            &permission_to_string(permission),
            message.text.trim(),
            policy_envelope_id,
            message.echo_user_message,
            message.client_message_id.as_deref(),
        )
        .await?;
        if !waiting.is_empty() {
            let mut order = vec![queued.id.clone()];
            order.extend(waiting.into_iter().map(|turn| turn.id));
            am_db::repos::queued_turn::reorder(&self.db.pool, thread_id, &order).await?;
        }
        Ok(queued)
    }

    async fn start_agent_thread(
        &self,
        thread_id: &str,
        agent: AgentKind,
        permission: PermissionPolicy,
        execution_backend: Option<ExecutionBackend>,
        start: &mut ThreadStart,
    ) -> Result<String, CoreError> {
        let startup_started = std::time::Instant::now();
        if self.has_active_collaboration_assignment(thread_id).await? {
            return Err(CoreError::Other(
                "This session is assigned to another device. Cancel or finish that assignment before starting a local run."
                    .into(),
            ));
        }
        if self.sessions.is_active(thread_id).await {
            // A racing public send must return to the composer. Only an
            // internal retry can be put back into the service queue.
            if let Some(message) = start.message.as_ref() {
                if !message.queued {
                    return Err(CoreError::NeedsUser(
                        "A turn is already running. Choose Queue or send a live instruction."
                            .into(),
                    ));
                }
                let queued = self
                    .queue_message(thread_id, agent, permission, message, None)
                    .await?;
                start.message = None;
                self.activity(
                    None,
                    None,
                    "thread.message_queued",
                    json!({ "thread_id": thread_id, "queue_id": queued.id }),
                )
                .await?;
                return Ok(queued.id);
            }
            return Err(CoreError::Other("agent thread is already running".into()));
        }
        if am_db::repos::cloud_run::active_for_thread(&self.db.pool, thread_id)
            .await?
            .is_some()
        {
            return Err(CoreError::Other(
                "This chat is running in the cloud. Bring the cloud run back before you start a turn here.".into(),
            ));
        }
        let mut thread = am_db::repos::agent_thread::get(&self.db.pool, thread_id)
            .await?
            .ok_or(CoreError::NotFound)?;
        if thread.handoff_state == "continued" {
            return Err(CoreError::NeedsUser(
                "This part of the chat is archived. Send your message in the latest part.".into(),
            ));
        }
        let mut pilot = self
            .autopilot(thread_id)
            .await?
            .filter(|p| p.config.enabled);
        if let Some(state) = &mut pilot {
            if !state.config.active() {
                state.stop("expired");
                self.save_pilot(thread_id, state).await?;
                if start.message.is_none() {
                    return Err(CoreError::NeedsUser("Autopilot deadline reached.".into()));
                }
                pilot = None;
            } else if start.message.is_some() && state.due_at.is_some() {
                // Input wins even if account selection has to queue it for later.
                state.begin(true);
                self.save_pilot(thread_id, state).await?;
            }
        }
        use crate::account_groups::Selection;
        if thread.account_route.is_some() || thread.rotate_accounts.is_some() {
            crate::account_groups::apply_strategy(&mut thread, &self.get_limit_policy().await?);
        }
        let (agent, claimed_id, account_lease) = match self.claim_chat(&thread, agent).await? {
            Selection::Legacy => (agent, None, None),
            Selection::Ready(id, next, lease) => {
                if agent != next {
                    move_thread_to_agent(
                        &mut thread,
                        agent,
                        next,
                        self.agent_target_profile(next).await,
                    );
                    thread.preferred_agent = Some(next);
                }
                // A temporary claim must not disable policy fallback on legacy chats.
                (next, Some(id), Some(lease))
            }
            Selection::Wait(state, assigned) => {
                let queued = self
                    .queue_known_limited_message(
                        thread_id,
                        agent,
                        permission,
                        &mut start.message,
                        None,
                    )
                    .await?;
                if thread.handoff_state != state
                    || thread.status != TaskStatus::WaitingForLimit
                    || (assigned.is_some() && thread.pinned_account_id != assigned)
                {
                    if assigned.is_some() {
                        thread.pinned_account_id = assigned;
                    }
                    thread.status = TaskStatus::WaitingForLimit;
                    thread.handoff_state = state.into();
                    thread.permission = permission_to_string(permission);
                    let saved = am_db::repos::agent_thread::save(&self.db.pool, &thread).await?;
                    self.events.publish(AppEvent::AgentThreadUpdated(saved));
                }
                return Ok(queued.unwrap_or_else(|| thread.id.clone()));
            }
        };
        let requested_backend = self
            .thread_execution_backend(&thread, execution_backend)
            .await?;
        let model_target = normalize_model_target(thread.model_target, thread.local_provider);
        let policy = self
            .policy_preflight(PolicyPreflightInput {
                agent,
                model: thread.model.clone(),
                runtime: requested_backend,
            })
            .await?;
        if account_lease.is_some() && policy.agent != agent {
            return Err(CoreError::NeedsUser(
                "Account selection conflicts with the provider policy.".into(),
            ));
        }
        let agent = policy.agent;
        let backend = policy.runtime;
        thread.model = policy.model.clone().or_else(|| thread.model.clone());
        thread.model_target = model_target;
        thread
            .task_budget
            .validate()
            .map_err(CoreError::NeedsUser)?;

        let adapter = self.agents.get(agent).ok_or_else(|| {
            CoreError::Other(format!("no adapter available for {}", agent.label()))
        })?;
        let local_model = if model_target == ModelTargetKind::RentedCompute {
            return Err(CoreError::NeedsUser(
                "rented compute targets are not supported by the VS Code extension".into(),
            ));
        } else {
            self.local_model_runtime(
                thread.local_provider,
                thread.model.clone(),
                thread.local_base_url.clone(),
            )?
        };
        if local_model.is_some() && agent != AgentKind::Codex {
            return Err(CoreError::NeedsUser(
                "open-model runs use Codex OSS in this version".into(),
            ));
        }
        if backend == ExecutionBackend::DockerSandbox
            && local_model
                .as_ref()
                .is_some_and(local_model_uses_container_localhost)
        {
            return Err(CoreError::NeedsUser(
                "local model endpoints on localhost are not reachable from Docker Sandbox. Use Host execution, or set the local endpoint to a host-reachable address such as http://host.docker.internal:<port>."
                .into(),
            ));
        }
        validate_runtime_budget(&thread.task_budget, agent, backend, local_model.is_some())?;
        let preflight_ms = startup_started.elapsed().as_millis();
        let account = if local_model.is_some() {
            None
        } else {
            let limit_policy = self.get_limit_policy().await?;
            let resume_id = (thread.status == TaskStatus::WaitingForLimit
                && start.message.is_none()
                && (!limit_policy.auto_switch || !limit_policy.resume_with_earliest))
                .then_some(thread.provider_account_id.as_deref())
                .flatten();
            let required_id = claimed_id
                .as_deref()
                .or(thread.pinned_account_id.as_deref())
                .or(resume_id);
            let auto_strategy = thread.rotate_accounts.map(|enabled| {
                if enabled && !crate::budget::is_percentage_budget(&thread.task_budget) {
                    thread.rotation_strategy
                } else {
                    am_proto::RotationStrategy::InOrder
                }
            });
            match self
                .select_provider_account_for(agent, required_id, auto_strategy)
                .await?
            {
                AccountSelection::Unmanaged => None,
                AccountSelection::Ready(account) => Some(account),
                AccountSelection::SignedOut { revoked } => {
                    let percentage = crate::budget::is_percentage_budget(&thread.task_budget);
                    if thread.pinned_account_id.is_some()
                        && thread.rotate_accounts != Some(true)
                        && start.attended()
                    {
                        return Err(CoreError::NeedsUser(
                            "The account selected for this chat is unavailable. Sign in or choose another account.".into(),
                        ));
                    }
                    let elsewhere = match thread.rotate_accounts {
                        Some(enabled) => enabled,
                        None => {
                            revoked
                                && limit_policy.auto_switch
                                && thread.pinned_account_id.is_none()
                                && self.next_ready_provider_account(None).await?.is_some()
                        }
                    };
                    // A message the user has just sent goes back to them. Work
                    // that nobody watches moves on or waits for a sign-in, it
                    // must not stop for good.
                    if percentage || (start.attended() && !elsewhere) {
                        return Err(CoreError::NeedsUser(if revoked {
                            format!(
                                "{} no longer accepts the stored sign-in. Sign in again from Accounts to continue.",
                                agent.label()
                            )
                        } else {
                            format!(
                                "No {} account is signed in. Sign in from Accounts to continue.",
                                agent.label()
                            )
                        }));
                    }
                    let queued_id = self
                        .queue_known_limited_message(
                            thread_id,
                            agent,
                            permission,
                            &mut start.message,
                            policy.envelope_id.as_deref(),
                        )
                        .await?;
                    self.start_thread_fallback(
                        thread_id,
                        agent,
                        None,
                        None,
                        Some(am_proto::AccountProblemKind::SignIn),
                    )
                    .await;
                    return Ok(queued_id.unwrap_or_else(|| thread_id.to_string()));
                }
                AccountSelection::Limited { reset_at } => {
                    if crate::budget::is_percentage_budget(&thread.task_budget) {
                        thread.status = TaskStatus::Paused;
                        let saved =
                            am_db::repos::agent_thread::save(&self.db.pool, &thread).await?;
                        self.events.publish(AppEvent::AgentThreadUpdated(saved));
                        return Err(CoreError::NeedsUser(PERCENTAGE_BUDGET_LIMITED.into()));
                    }
                    // Every account of this provider is limited: keep the
                    // message and continue on another account, or wait.
                    let queued_id = self
                        .queue_known_limited_message(
                            thread_id,
                            agent,
                            permission,
                            &mut start.message,
                            policy.envelope_id.as_deref(),
                        )
                        .await?;
                    self.start_thread_fallback(thread_id, agent, None, reset_at, None)
                        .await;
                    return Ok(queued_id.unwrap_or_else(|| thread_id.to_string()));
                }
            }
        };
        let account_ready_ms = startup_started.elapsed().as_millis();
        if local_model.is_none() && account.is_none() {
            if let Some(reset_at) = self.known_limited_agent_reset(agent).await? {
                if thread.rotate_accounts.is_some()
                    && !crate::budget::is_percentage_budget(&thread.task_budget)
                {
                    let queued = self
                        .queue_known_limited_message(
                            thread_id,
                            agent,
                            permission,
                            &mut start.message,
                            policy.envelope_id.as_deref(),
                        )
                        .await?;
                    self.start_thread_fallback(thread_id, agent, None, reset_at, None)
                        .await;
                    return Ok(queued.unwrap_or_else(|| thread_id.to_owned()));
                }
                if crate::budget::is_percentage_budget(&thread.task_budget) {
                    thread.status = TaskStatus::Paused;
                    let saved = am_db::repos::agent_thread::save(&self.db.pool, &thread).await?;
                    self.events.publish(AppEvent::AgentThreadUpdated(saved));
                    return Err(CoreError::NeedsUser(PERCENTAGE_BUDGET_LIMITED.into()));
                }
                // The fallback re-enters run_agent_thread_inner with a new
                // provider; release startup ownership before that recursion.
                drop(start.launch.take());
                return self
                    .start_known_limited_thread_fallback(
                        thread,
                        agent,
                        permission,
                        &mut start.message,
                        reset_at,
                        policy.envelope_id.clone(),
                    )
                    .await;
            }
        }
        let mut budget_spent_tokens = 0;
        let mut budget_spent_percent = 0.0;
        if let TaskBudget::Tokens { limit_tokens } = &thread.task_budget {
            budget_spent_tokens =
                am_db::repos::usage_ledger::total_for_session(&self.db.pool, thread.workspace_id())
                    .await?;
            if budget_spent_tokens >= *limit_tokens {
                thread.status = TaskStatus::Paused;
                let saved = am_db::repos::agent_thread::save(&self.db.pool, &thread).await?;
                self.events.publish(AppEvent::AgentThreadUpdated(saved));
                return Err(CoreError::NeedsUser(
                    "This task budget is exhausted. Increase the cap or turn budgeting off before resuming.".into(),
                ));
            }
        }
        if let TaskBudget::WeeklyPercent { limit_percent } = &thread.task_budget {
            let stored = am_db::repos::task_budget_state::get(&self.db.pool, thread_id).await?;
            let state = crate::budget::EnforcementState::from_json(stored).map_err(|err| {
                CoreError::Other(format!("Cannot read weekly budget state: {err}"))
            })?;
            budget_spent_percent = state.weekly_consumed_percent;
            if budget_spent_percent >= f64::from(*limit_percent) {
                thread.status = TaskStatus::Paused;
                let saved = am_db::repos::agent_thread::save(&self.db.pool, &thread).await?;
                self.events.publish(AppEvent::AgentThreadUpdated(saved));
                return Err(CoreError::NeedsUser(
                    "This weekly usage budget is exhausted. Increase the cap or turn budgeting off before resuming.".into(),
                ));
            }
        }
        let target_hash = run_target_hash(
            agent,
            thread.model.as_deref(),
            thread.reasoning.as_deref(),
            thread.local_provider,
            thread.local_base_url.as_deref(),
            backend,
            model_target,
            thread.compute_lease_id.as_deref(),
        );
        let legacy_target_hash = legacy_run_target_hash(
            agent,
            thread.model.as_deref(),
            thread.reasoning.as_deref(),
            thread.local_provider,
            thread.local_base_url.as_deref(),
        );
        // Provider sessions live inside one account profile, so a session is
        // only resumed by the profile that created it.
        let (target_hash, legacy_target_hash) =
            match account.as_ref().and_then(|a| a.profile.as_deref()) {
                Some(profile) => {
                    let hash = crate::context_index::stable_hex_hash(
                        format!("{target_hash}|account={profile}").as_bytes(),
                    );
                    (hash.clone(), hash)
                }
                None => (target_hash, legacy_target_hash),
            };
        // Account selection has already checked the chosen profile's binary and
        // sign-in. Probing the default CLI again adds startup latency and says
        // nothing about a managed profile's credentials.
        if backend == ExecutionBackend::Host && account.is_none() {
            let status = match self.fresh_ready_agent_status(agent).await? {
                Some(status) => status,
                None => self.record_agent_probe(adapter.detect().await).await?,
            };
            if (!status.installed || !status.authenticated)
                && local_model.is_none()
                && thread.rotate_accounts == Some(true)
                && !crate::budget::is_percentage_budget(&thread.task_budget)
                && self.provider_accounts_configured().await
            {
                let queued = self
                    .queue_known_limited_message(
                        thread_id,
                        agent,
                        permission,
                        &mut start.message,
                        policy.envelope_id.as_deref(),
                    )
                    .await?;
                self.start_thread_fallback(
                    thread_id,
                    agent,
                    None,
                    None,
                    Some(am_proto::AccountProblemKind::SignIn),
                )
                .await;
                return Ok(queued.unwrap_or_else(|| thread_id.to_owned()));
            }
            if !status.installed {
                return Err(CoreError::Other(format!(
                    "{} is not installed or could not be found",
                    agent.label()
                )));
            }
            if !status.authenticated && local_model.is_none() && account.is_none() {
                return Err(CoreError::Other(format!(
                    "{} is installed but not signed in. Sign in from Accounts to continue.",
                    agent.label()
                )));
            }
        }
        let workspace = self
            .ensure_thread_workspace(&thread, backend, permission)
            .await?;
        self.render_thread_context_files(&thread, &workspace.path)
            .await?;
        let workspace_ready_ms = startup_started.elapsed().as_millis();
        let mut prior = self
            .latest_thread_session_ref(thread_id, agent, &target_hash, &legacy_target_hash)
            .await?;
        let resumed_agent_session_id = prior.as_ref().map(|p| p.agent_session_id.clone());
        let has_history = prior.is_some() || !thread.progress.trim().is_empty();
        // A genuine follow-up or a request that never got started takes
        // precedence over automatic continuation.
        if start.message.is_none() {
            start.message = am_db::repos::queued_turn::pop_next(&self.db.pool, thread_id)
                .await?
                .map(PendingThreadMessage::from_queued);
        }
        let permission_string = permission_to_string(permission);
        self.sync_session_capacity().await;
        let permit = match self.sessions.try_acquire(thread.project_id.as_deref()) {
            Ok(permit) => permit,
            Err(_) => {
                let queued_turn_id = self
                    .queue_known_limited_message(
                        thread_id,
                        agent,
                        permission,
                        &mut start.message,
                        policy.envelope_id.as_deref(),
                    )
                    .await?;
                thread.status = TaskStatus::Queued;
                let queued = am_db::repos::agent_thread::save(&self.db.pool, &thread).await?;
                self.events
                    .publish(AppEvent::AgentThreadUpdated(queued.clone()));
                self.activity(
                    queued.project_id.clone(),
                    None,
                    "thread.capacity_queued",
                    json!({
                        "thread_id": thread_id,
                        "agent": agent.as_str(),
                        "queue_id": queued_turn_id,
                    }),
                )
                .await?;
                self.sessions
                    .acquire_queued(thread.project_id.as_deref())
                    .await
            }
        };
        if start.message.is_none() {
            start.message = am_db::repos::queued_turn::pop_next(&self.db.pool, thread_id)
                .await?
                .map(PendingThreadMessage::from_queued);
        }
        let sandbox_name = (backend == ExecutionBackend::DockerSandbox)
            .then(|| Self::sandbox_name_for("thread", thread_id));
        let (runtime, sandbox_lease) = self
            .session_runtime(agent, backend, sandbox_name.clone())
            .await?;
        let turn = am_db::repos::agent_turn::create(
            &self.db.pool,
            thread_id,
            agent,
            &permission_string,
            backend,
            sandbox_name.as_deref(),
            thread.model.as_deref(),
            thread.reasoning.as_deref(),
            thread.local_provider,
            thread.local_base_url.as_deref(),
            model_target,
            thread.compute_lease_id.as_deref(),
            thread.compute_provider,
            thread.estimated_compute_cost_usd,
            thread.fallback_model_target,
            Some(&target_hash),
            policy.envelope_id.as_deref(),
        )
        .await?;
        start.turn_id = Some(turn.id.clone());
        self.queue_started(thread_id).await?;
        self.dismiss_message_questions(thread_id);
        let mut pilot_instruction = None;
        if let Some(state) = &mut pilot {
            if !state.config.active() && start.message.is_none() {
                state.stop("expired");
                self.save_pilot(thread_id, state).await?;
                return Err(CoreError::NeedsUser("Autopilot deadline reached.".into()));
            }
            if let Some((reason, text)) = state.begin(start.message.is_some()) {
                self.pilot_event(thread_id, &turn.id, &reason, &text).await;
                pilot_instruction = Some(text);
            } else if start.message.is_none() {
                // Reuse the same instruction after a quota/network interruption.
                // This is still one run in the automatic launch budget.
                pilot_instruction = state.retry_instruction().map(str::to_owned);
            }
            if pilot_instruction.is_some()
                && thread
                    .next_actions
                    .starts_with("The previous request completed.")
            {
                thread.next_actions.clear();
            }
            self.save_pilot(thread_id, state).await?;
        }
        let user_message = match (&start.message, has_history) {
            (Some(msg), _) if msg.echo_user_message => Some(msg.text.trim()),
            (Some(_), _) => None,
            // An earlier try that failed to start has already shown it.
            (None, false)
                if am_db::repos::agent_thread_message::user_has_spoken(
                    &self.db.pool,
                    thread_id,
                )
                .await? =>
            {
                None
            }
            (None, false) => Some(thread.objective.trim()),
            (None, true) => None,
        }
        .filter(|msg| !msg.is_empty());
        let user_client_message_id = match &start.message {
            Some(msg) if msg.echo_user_message => msg.client_message_id.as_deref(),
            _ => None,
        };

        let defer_echo = start.message.as_ref().is_some_and(|m| m.defer_echo);
        if let Some(message) = user_message.filter(|_| !defer_echo) {
            let mut ev = user_thread_event(thread_id, &turn.id, message, user_client_message_id);
            if thread.continued_from.is_some() {
                let replay = match &start.message {
                    None => true,
                    Some(msg) if msg.queued && thread.active_request_id.is_some() => {
                        am_db::repos::agent_thread_message::active_request(&self.db.pool, thread_id)
                            .await?
                            .is_some_and(|text| text.trim() == message)
                    }
                    _ => false,
                };
                ev.data["continuation_echo"] = json!(replay);
            }
            am_db::repos::agent_thread_message::insert(&self.db.pool, &ev).await?;
            // An echo is a UI copy. Keep the original cursor so later
            // transfers do not turn one user message into two.
            if ev.data["continuation_echo"] != true || thread.active_request_id.is_none() {
                thread.active_request_id = Some(ev.id.clone());
            }
            self.events.publish(AppEvent::AgentThreadEvent(ev));
            self.maybe_name_chat(thread_id).await;
        }
        if let Some(message) = start.message.as_mut().filter(|_| !defer_echo) {
            message.echo_user_message = false;
        }

        thread.status = TaskStatus::Running;
        thread.active_agent = Some(agent);
        thread.provider_account_id = account.as_ref().map(|account| account.id.clone());
        // Auto runs once. Keep the chosen account until an explicit selection or handoff.
        if thread.rotate_accounts.is_some() {
            thread.pinned_account_id = thread.provider_account_id.clone();
            thread.limit_reset_at = None;
            if matches!(
                thread.handoff_state.as_str(),
                "retrying_after_error"
                    | "waiting_for_pool"
                    | "waiting_for_slot"
                    | "waiting_for_account_queue"
            ) {
                thread.handoff_state = "none".into();
            }
        }
        thread.permission = permission_string.clone();
        thread.execution_backend = backend;
        if thread.preferred_agent.is_none() {
            thread.preferred_agent = Some(agent);
        }
        let thread = am_db::repos::agent_thread::save(&self.db.pool, &thread).await?;
        self.events
            .publish(AppEvent::AgentThreadUpdated(thread.clone()));
        self.activity(
            thread.project_id.clone(),
            None,
            "thread.turn_started",
            json!({
                "thread_id": thread_id,
                "turn_id": turn.id,
                "agent": agent.as_str(),
                "resumed_agent_session_id": resumed_agent_session_id,
                "startup_timing_ms": {
                    "preflight": preflight_ms,
                    "account_ready": account_ready_ms,
                    "workspace_ready": workspace_ready_ms,
                    "turn_ready": startup_started.elapsed().as_millis(),
                },
            }),
        )
        .await?;

        let context_files_available = !workspace.uses_visible_repo;
        let workspace_path = workspace.path;
        let mut runtime_policy = policy.runtime_policy.clone();
        runtime_policy.task_budget = Some(thread.task_budget.clone());
        let run_account = account.as_ref().map(|account| RunAccount {
            id: account.id.clone(),
            sign_in: account.sign_in.clone(),
        });
        if let Some(account) = account {
            runtime_policy.launch_env = account.env;
            runtime_policy.provider_account_id = Some(account.id);
        }
        if backend == ExecutionBackend::Host && !workspace.uses_visible_repo {
            let managed_root = std::fs::canonicalize(&workspace_path)
                .map_err(|error| CoreError::Other(error.to_string()))?;
            let links =
                am_db::repos::agent_thread_repo::list_for_thread(&self.db.pool, thread_id).await?;
            let managed_repos = links
                .iter()
                .filter_map(|link| link.worktree_path.as_deref())
                .filter_map(|path| std::fs::canonicalize(path).ok())
                .filter(|path| path.starts_with(&managed_root) && path != &managed_root)
                .collect::<Vec<_>>();
            add_managed_git_safe_directories(&mut runtime_policy.launch_env, &managed_repos)?;
        }
        let resuming = start.message.is_none() && has_history;
        let mut prompt = match (&start.message, has_history) {
            (Some(msg), _) if agent == AgentKind::ModelApi => msg.text.clone(),
            (None, false) if agent == AgentKind::ModelApi => thread.objective.clone(),
            (Some(msg), _) if prior.is_some() => build_thread_followup_prompt(&thread, &msg.text),
            (Some(msg), _) => {
                build_thread_initial_prompt(&thread, &msg.text, context_files_available)
            }
            (None, true) => build_thread_resume_prompt(&thread, context_files_available),
            (None, false) => {
                build_thread_initial_prompt(&thread, &thread.objective, context_files_available)
            }
        };
        if !resuming {
            dialogue::fit_draft(self, &thread, agent, &mut prompt).await;
        }
        if agent != AgentKind::ModelApi {
            prompt = am_agents::attachments::prepare(&prompt, &workspace_path)
                .map_err(|e| CoreError::Other(e.to_string()))?;
        }
        if (has_history || thread.continued_from.is_some())
            && (prior.is_none() || matches!(agent, AgentKind::Codex | AgentKind::ModelApi))
        {
            let requirements = if resuming && thread.active_request_id.is_some() {
                am_db::repos::agent_thread_message::active_request(&self.db.pool, thread_id).await?
            } else {
                None
            };
            let reference = requirements
                .as_deref()
                .map(|text| am_agents::attachments::for_continuation(text, &workspace_path))
                .transpose()
                .map_err(|e| CoreError::Other(e.to_string()))?;
            let native = agent == AgentKind::ModelApi;
            let skip = (!resuming && !defer_echo)
                .then_some(thread.active_request_id.as_deref())
                .flatten();
            let context = dialogue::context(
                self,
                &thread,
                agent,
                (!resuming).then_some(prompt.as_str()),
                reference.as_deref(),
                skip,
                native,
            )
            .await?;
            runtime_policy.dialogue = context.native;
            if let Some(session) = prior.as_mut() {
                session.fallback_context = Some(context.text);
            } else {
                prompt.insert_str(0, &context.text);
            }
        }
        let guidance_start = prompt.len();
        if let Some(text) = pilot_instruction {
            prompt.push_str("\n\n[Autopilot]\n");
            prompt.push_str(&text);
        }
        if let Some(state) = &pilot {
            prompt.push_str(&state.config.guidance());
        }
        if !pilot.as_ref().is_some_and(|p| p.config.follow_up)
            && self.queue_guidance(thread_id).await?
        {
            prompt.push_str("\n\n[Task status]\nEnd your final reply with a standalone line [[OCTOAI:DONE]] if the current request is complete, [[OCTOAI:CONTINUE]] if work remains or [[OCTOAI:BLOCKED]] if you require help. Do not invent extra tasks.");
        }
        append_budget_instruction(
            &mut prompt,
            &thread.task_budget,
            budget_spent_tokens,
            budget_spent_percent,
        );
        let continuation = format!("Permissions have changed. Continue the same unfinished task from the last step. Verify the outcome of any interrupted action before retrying it. Do not repeat completed actions or start a new task.{}", &prompt[guidance_start..]);
        let mut spec = SessionSpec {
            worktree: workspace_path,
            prompt,
            model: thread.model.clone(),
            reasoning: thread.reasoning.clone(),
            local_model,
            permission,
            runtime,
            policy: Some(runtime_policy),
            approver: self.approver_for(
                permission,
                agent,
                ApprovalScope {
                    project_id: thread.project_id.clone(),
                    thread_id: Some(thread_id.to_string()),
                    session_id: Some(turn.id.clone()),
                    ..Default::default()
                },
            ),
        };

        if pilot.as_ref().is_some_and(|p| p.config.skip_questions) {
            spec.approver = spec.approver.map(|a| a.skip_question_guidance(true));
        }
        let activity = run_account.as_ref().map(|account| {
            self.account_usage.activity.begin(
                &account.id,
                &turn.id,
                thread.model.clone(),
                thread.reasoning.clone(),
            )
        });
        let mut resume_spec = spec.clone();
        if let Some(policy) = &mut resume_spec.policy {
            policy.dialogue.clear();
        }
        resume_spec.prompt = continuation;
        let handle = match prior {
            Some(prior) => adapter.resume(prior, spec).await,
            None => adapter.start(spec).await,
        };
        let handle = match handle {
            Ok(handle) => handle,
            Err(err) => {
                self.sandboxes.release(sandbox_lease).await;
                if thread.rotate_accounts == Some(true) && thread.task_budget.is_unlimited() {
                    am_db::repos::agent_turn::finish(&self.db.pool, &turn.id, SessionState::Failed)
                        .await?;
                    self.add_thread_error(thread_id, &turn.id, err.to_string())
                        .await;
                    if let Some(message) = start.message.as_mut() {
                        message.queued = true;
                    }
                    self.queue_known_limited_message(
                        thread_id,
                        agent,
                        permission,
                        &mut start.message,
                        policy.envelope_id.as_deref(),
                    )
                    .await?;
                    self.rotate_after_error(
                        &thread,
                        agent,
                        thread.provider_account_id.as_deref(),
                        "error",
                    )
                    .await?;
                    return Ok(turn.id);
                }
                return Err(CoreError::Other(err.to_string()));
            }
        };
        let SessionHandle { events, control } = handle;

        if let Some(message) = start
            .message
            .as_mut()
            .filter(|m| m.defer_echo && m.echo_user_message)
        {
            let event = user_thread_event(
                thread_id,
                &turn.id,
                &message.text,
                message.client_message_id.as_deref(),
            );
            message.echo_user_message = false;
            match am_db::repos::agent_thread_message::insert(&self.db.pool, &event).await {
                Ok(()) => {
                    if let Err(error) =
                        sqlx::query("UPDATE agent_threads SET active_request_id=? WHERE id=?")
                            .bind(&event.id)
                            .bind(thread_id)
                            .execute(&self.db.pool)
                            .await
                    {
                        tracing::error!(%error, "could not save active queue request");
                    }
                    self.events.publish(AppEvent::AgentThreadEvent(event));
                    self.maybe_name_chat(thread_id).await;
                }
                Err(error) => {
                    let message = format!("The agent accepted the queued request, but the transcript could not be saved: {error}");
                    self.add_thread_error(thread_id, &turn.id, message).await;
                }
            }
        }
        self.sessions.register(thread_id, control).await;
        if pilot.is_some() {
            self.wake_scheduler();
        }

        let core = self.clone();
        let tid = thread_id.to_string();
        let turn_id = turn.id.clone();
        let message = start.message.take();
        tokio::spawn(async move {
            let turn = {
                let (core, tid, turn_id) = (core.clone(), tid.clone(), turn_id.clone());
                async move {
                    core.consume_agent_thread_turn(
                        turn_id,
                        tid,
                        agent,
                        events,
                        permit,
                        sandbox_lease,
                        message,
                        run_account,
                        activity,
                        account_lease,
                        Some(resume_spec),
                    )
                    .await;
                }
            };
            core.watch_turn(&tid, &turn_id, turn).await;
        });

        Ok(turn.id)
    }

    /// Follows a run to its end. A bug that stops it halfway must not leave the
    /// chat busy until the service restarts.
    async fn watch_turn(
        &self,
        thread_id: &str,
        turn_id: &str,
        turn: impl std::future::Future<Output = ()> + Send + 'static,
    ) {
        let mut task = tokio::task::JoinSet::new();
        task.spawn(turn);
        let Some(Err(error)) = task.join_next().await else {
            return;
        };
        tracing::error!(thread_id, %error, "a run stopped halfway");
        self.sessions.cancel(thread_id).await;
        self.sessions.remove(thread_id).await;
        self.cancel_session_approvals(turn_id).await;
        self.dismiss_message_questions(thread_id);
        let _ =
            am_db::repos::agent_turn::finish(&self.db.pool, turn_id, SessionState::Failed).await;
        let goes_on = self.retries.start_failed(thread_id).is_some();
        if !goes_on {
            let _ = self.hold_queue(thread_id, "Task failed").await;
        }
        let outlook = if goes_on {
            "The chat goes on by itself."
        } else {
            "The chat is paused."
        };
        self.add_thread_error(
            thread_id,
            turn_id,
            format!("An error in Infinite AI Workflow stopped this run. {outlook} ({error})"),
        )
        .await;
        if let Ok(Some(mut thread)) =
            am_db::repos::agent_thread::get(&self.db.pool, thread_id).await
        {
            thread.status = if goes_on {
                TaskStatus::Queued
            } else {
                TaskStatus::Paused
            };
            if let Ok(saved) = am_db::repos::agent_thread::save(&self.db.pool, &thread).await {
                self.events.publish(AppEvent::AgentThreadUpdated(saved));
            }
        }
    }

    /// Stops the run of a chat, or the waiting for its next one.
    pub async fn stop_agent_thread(&self, thread_id: &str) -> Result<(), CoreError> {
        if self.sessions.cancel(thread_id).await {
            return Ok(());
        }
        // The run may be starting right now. Then there is something to stop
        // as soon as the start is through.
        let _start = tokio::time::timeout(
            std::time::Duration::from_secs(30),
            self.sessions.lock_start(thread_id),
        )
        .await
        .map_err(|_| {
            CoreError::Other("The chat is still starting. Try again in a moment.".into())
        })?;
        if self.sessions.cancel(thread_id).await {
            return Ok(());
        }
        let mut thread = am_db::repos::agent_thread::get(&self.db.pool, thread_id)
            .await?
            .ok_or(CoreError::NotFound)?;
        let stopped_pilot = self.stop_pilot(thread_id, "stopped").await?;
        let stopped_queue = self.hold_queue(thread_id, "Stopped").await?;
        if !stopped_pilot
            && !stopped_queue
            && !matches!(
                thread.status,
                TaskStatus::Queued | TaskStatus::WaitingForLimit | TaskStatus::WaitingForNetwork
            )
        {
            return Err(CoreError::Other("agent thread is not running".into()));
        }
        self.retries.forget(thread_id);
        thread.status = TaskStatus::Paused;
        let saved = am_db::repos::agent_thread::save(&self.db.pool, &thread).await?;
        self.events.publish(AppEvent::AgentThreadUpdated(saved));
        Ok(())
    }

    async fn try_steer_message(
        &self,
        thread_id: &str,
        agent: AgentKind,
        permission: PermissionPolicy,
        message: &str,
        client_message_id: Option<&str>,
        steer_turn_id: Option<&str>,
    ) -> Result<Option<String>, CoreError> {
        let permission_string = permission_to_string(permission);
        if agent == AgentKind::Codex {
            if let Some(id) = steer_turn_id {
                let turn = am_db::repos::agent_turn::get(&self.db.pool, id).await?;
                if turn.is_some_and(|t| {
                    t.thread_id == thread_id
                        && t.agent_kind == agent
                        && t.state == SessionState::Running
                        && t.execution_backend == ExecutionBackend::Host
                        && t.permission == permission_string
                }) {
                    use am_agents::SteerResult;
                    match self.sessions.steer_user(thread_id, message.to_owned()).await {
                        SteerResult::Accepted => {
                            let mut event = user_thread_event(thread_id, id, message, client_message_id);
                            event.data["steer"] = json!(true);
                            if let Err(error) = am_db::repos::agent_thread_message::insert(&self.db.pool, &event).await {
                                tracing::error!(%error, "could not save an accepted Codex follow-up");
                                self.add_thread_error(thread_id, id, "Codex accepted your message, but it could not be saved in the local transcript.".into()).await;
                            }
                            self.events.publish(AppEvent::AgentThreadEvent(event));
                            self.maybe_name_chat(thread_id).await;
                            return Ok(Some(id.to_owned()));
                        }
                        SteerResult::Unconfirmed => return Err(CoreError::Other(
                            "Codex did not confirm delivery. Check the reply before resending your message.".into()
                        )),
                        SteerResult::Rejected => {}
                    }
                }
            }
        }
        Ok(None)
    }

    pub async fn send_thread_message(
        &self,
        thread_id: &str,
        agent: AgentKind,
        permission: PermissionPolicy,
        message: String,
        client_message_id: Option<String>,
        steer_turn_id: Option<String>,
    ) -> Result<Option<String>, CoreError> {
        let launch = self.sessions.lock_start(thread_id).await;
        self.send_thread_message_locked(
            thread_id,
            agent,
            permission,
            message,
            client_message_id,
            steer_turn_id,
            false,
            launch,
        )
        .await
    }

    // Serialize with startup and the terminal queue transfer. A late follow-up
    // must never be injected into a replacement run or stranded in its queue.
    #[allow(clippy::too_many_arguments)]
    pub(crate) async fn send_thread_message_locked(
        &self,
        thread_id: &str,
        agent: AgentKind,
        permission: PermissionPolicy,
        message: String,
        client_message_id: Option<String>,
        steer_turn_id: Option<String>,
        question_reply: bool,
        launch: tokio::sync::OwnedMutexGuard<()>,
    ) -> Result<Option<String>, CoreError> {
        am_agents::attachments::unpack(&message).map_err(|e| CoreError::Other(e.to_string()))?;
        let message = message.trim().to_string();
        if message.is_empty() {
            return Err(CoreError::Other("message is empty".into()));
        }
        let permission_string = permission_to_string(permission);
        // A cloud-active thread has no local session, but starting one would
        // race the provider run. Queue instead; the reclaim path drains the
        // queue as soon as work returns from the cloud.
        let cloud_active = am_db::repos::cloud_run::active_for_thread(&self.db.pool, thread_id)
            .await?
            .is_some();
        let collaboration_assignments =
            am_db::repos::collaboration::list_assignments(&self.db.pool, None, true).await?;
        if collaboration_assignments.iter().any(|assignment| {
            assignment.thread_id == thread_id
                && assignment.status == am_proto::CollaborationAssignmentStatus::Review
        }) {
            return Err(CoreError::Other(
                "Apply or reject the returned device changes before sending the next request."
                    .into(),
            ));
        }
        let collaboration_active = collaboration_assignments.iter().any(|assignment| {
            assignment.thread_id == thread_id
                && matches!(
                    assignment.status,
                    am_proto::CollaborationAssignmentStatus::Queued
                        | am_proto::CollaborationAssignmentStatus::Running
                )
        });
        let active = self.sessions.is_active(thread_id).await;
        if !active && steer_turn_id.is_some() && !question_reply {
            return Err(CoreError::NeedsUser(
                "The current task already ended. Check your message before sending.".into(),
            ));
        }
        if active && !cloud_active && !collaboration_active {
            if let Some(id) = self
                .try_steer_message(
                    thread_id,
                    agent,
                    permission,
                    &message,
                    client_message_id.as_deref(),
                    steer_turn_id.as_deref(),
                )
                .await?
            {
                return Ok(Some(id));
            }
            if !question_reply {
                return Err(CoreError::NeedsUser(
                    "Live input unavailable. Choose Queue or Stop and send.".into(),
                ));
            }
        }
        if active || cloud_active || collaboration_active {
            let queued = am_db::repos::queued_turn::enqueue_with_echo(
                &self.db.pool,
                thread_id,
                agent,
                &permission_string,
                &message,
                None,
                true,
                client_message_id.as_deref(),
            )
            .await?;
            let thread = am_db::repos::agent_thread::get(&self.db.pool, thread_id).await?;
            self.activity(
                thread.and_then(|t| t.project_id),
                None,
                "thread.message_queued",
                json!({ "thread_id": thread_id, "queue_id": queued.id }),
            )
            .await?;
            Ok(None)
        } else {
            self.run_agent_thread_inner_locked(
                thread_id,
                agent,
                permission,
                Some(PendingThreadMessage::public(message, client_message_id)),
                None,
                launch,
            )
            .await
            .map(Some)
        }
    }

    /// Replace this user turn and discard its replies. Start a fresh provider
    /// session from retained conversation text, so neither provider can retain
    /// the superseded message (including after an account/provider switch).
    /// Files in the workspace and usage accounting are intentionally preserved.
    pub async fn edit_thread_message(
        &self,
        thread_id: &str,
        event_id: &str,
        agent: AgentKind,
        permission: PermissionPolicy,
        message: String,
        client_message_id: Option<String>,
    ) -> Result<Option<String>, CoreError> {
        let launch = self.sessions.lock_start(thread_id).await;
        if message.trim().is_empty() {
            return Err(CoreError::Other("message is empty".into()));
        }
        am_agents::attachments::unpack(&message).map_err(|e| CoreError::Other(e.to_string()))?;
        if self.sessions.is_active(thread_id).await
            || am_db::repos::cloud_run::active_for_thread(&self.db.pool, thread_id)
                .await?
                .is_some()
            || !self.list_queued_turns(thread_id).await?.is_empty()
            || self.queue_waiting(thread_id).await?
            || am_db::repos::collaboration::list_assignments(&self.db.pool, None, true)
                .await?
                .iter()
                .any(|a| a.thread_id == thread_id)
        {
            return Err(CoreError::Other(
                "Stop the task and clear queued or remote work before editing.".into(),
            ));
        }
        let events = self.list_thread_events(thread_id).await?;
        let index = events
            .iter()
            .position(|e| e.id == event_id && e.role == "user")
            .ok_or_else(|| {
                CoreError::Other("This user message is no longer available to edit.".into())
            })?;
        let turn_id = &events[index].turn_id;
        // A steered turn may contain multiple messages. Editing one would
        // otherwise retain a partial provider turn; rewind the entire turn.
        let cut = events
            .iter()
            .position(|e| &e.turn_id == turn_id)
            .unwrap_or(index);
        let mut thread = self
            .get_agent_thread(thread_id)
            .await?
            .ok_or_else(|| CoreError::Other("Task not found".into()))?;
        let original_thread = thread.clone();
        let original_turns = self.list_thread_turns(thread_id).await?;
        let history = events[..cut]
            .iter()
            .filter(|e| matches!(e.role.as_str(), "user" | "assistant"))
            .filter_map(|e| {
                e.text.as_ref().map(|text| {
                    format!("{}: {}", e.role, am_agents::attachments::display_text(text))
                })
            })
            .collect::<Vec<_>>()
            .join("\n\n");
        let mut tx = self
            .db
            .pool
            .begin()
            .await
            .map_err(|e| CoreError::Other(e.to_string()))?;
        for event in &events[cut..] {
            sqlx::query("DELETE FROM agent_thread_messages WHERE id = ? AND thread_id = ?")
                .bind(&event.id)
                .bind(thread_id)
                .execute(&mut *tx)
                .await
                .map_err(|e| CoreError::Other(e.to_string()))?;
        }
        sqlx::query("UPDATE agent_turns SET agent_session_id = NULL WHERE thread_id = ?")
            .bind(thread_id)
            .execute(&mut *tx)
            .await
            .map_err(|e| CoreError::Other(e.to_string()))?;
        // Context summaries may mention discarded turns; rebuild only from
        // retained messages instead of carrying that stale guidance forward.
        if cut == 0 {
            thread.objective = message.clone();
        }
        thread.progress = history;
        thread.decisions.clear();
        thread.open_questions.clear();
        thread.next_actions.clear();
        thread.active_request_id = None;
        thread.status = TaskStatus::Paused;
        sqlx::query("UPDATE agent_threads SET objective = ?, progress = ?, decisions = '', open_questions = '', next_actions = '', active_request_id = NULL, status = 'paused' WHERE id = ?")
            .bind(&thread.objective).bind(&thread.progress).bind(thread_id).execute(&mut *tx).await.map_err(|e| CoreError::Other(e.to_string()))?;
        tx.commit()
            .await
            .map_err(|e| CoreError::Other(e.to_string()))?;
        self.events.publish(AppEvent::AgentThreadUpdated(thread));
        match self
            .run_agent_thread_inner_locked(
                thread_id,
                agent,
                permission,
                Some(PendingThreadMessage::public(message, client_message_id)),
                None,
                launch,
            )
            .await
            .map(Some)
        {
            Ok(turn) => Ok(turn),
            Err(error) => {
                // A failed preflight must not destroy the old conversation or
                // make its edit target disappear; keep the draft retryable.
                let mut tx = self
                    .db
                    .pool
                    .begin()
                    .await
                    .map_err(|e| CoreError::Other(e.to_string()))?;
                sqlx::query("DELETE FROM agent_thread_messages WHERE thread_id = ?")
                    .bind(thread_id)
                    .execute(&mut *tx)
                    .await
                    .map_err(|e| CoreError::Other(e.to_string()))?;
                for event in &events {
                    let content = json!({"text":event.text,"data":event.data,"client_message_id":event.client_message_id}).to_string();
                    sqlx::query("INSERT INTO agent_thread_messages (id, thread_id, turn_id, role, type, content_json, ts) VALUES (?, ?, ?, ?, ?, ?, ?)")
                        .bind(&event.id).bind(&event.thread_id).bind(&event.turn_id).bind(&event.role).bind(&event.kind).bind(content).bind(event.ts)
                        .execute(&mut *tx).await.map_err(|e| CoreError::Other(e.to_string()))?;
                }
                for turn in original_turns {
                    sqlx::query("UPDATE agent_turns SET agent_session_id = ? WHERE id = ?")
                        .bind(turn.agent_session_id)
                        .bind(turn.id)
                        .execute(&mut *tx)
                        .await
                        .map_err(|e| CoreError::Other(e.to_string()))?;
                }
                tx.commit()
                    .await
                    .map_err(|e| CoreError::Other(e.to_string()))?;
                let restored =
                    am_db::repos::agent_thread::save(&self.db.pool, &original_thread).await?;
                let workspace = self.thread_workspace_path(
                    original_thread.workspace_id(),
                    original_thread.execution_backend,
                );
                if workspace.exists() {
                    let _ = self
                        .render_thread_context_files(&original_thread, &workspace)
                        .await;
                }
                self.events.publish(AppEvent::AgentThreadUpdated(restored));
                Err(error)
            }
        }
    }

    pub async fn list_thread_events(
        &self,
        thread_id: &str,
    ) -> Result<Vec<AgentThreadEvent>, CoreError> {
        Ok(am_db::repos::agent_thread_message::list_for_thread(&self.db.pool, thread_id).await?)
    }

    /// One page of a transcript: the newest `limit` events, or the newest ones
    /// older than `before`. A long task holds tens of thousands of events, far
    /// more than a view can show or should be sent with every refresh.
    pub async fn list_thread_event_page(
        &self,
        thread_id: &str,
        limit: u32,
        before: Option<&str>,
    ) -> Result<Vec<AgentThreadEvent>, CoreError> {
        Ok(am_db::repos::agent_thread_message::list_page_for_thread(
            &self.db.pool,
            thread_id,
            limit,
            before,
        )
        .await?)
    }

    pub async fn list_thread_turns(
        &self,
        thread_id: &str,
    ) -> Result<Vec<am_proto::AgentTurn>, CoreError> {
        Ok(am_db::repos::agent_turn::list_for_thread(&self.db.pool, thread_id).await?)
    }

    pub async fn list_queued_turns(&self, thread_id: &str) -> Result<Vec<QueuedTurn>, CoreError> {
        Ok(am_db::repos::queued_turn::list_for_thread(&self.db.pool, thread_id).await?)
    }

    pub async fn delete_queued_turn(&self, id: &str) -> Result<(), CoreError> {
        am_db::repos::queued_turn::delete(&self.db.pool, id).await?;
        Ok(())
    }

    pub async fn update_queued_turn(&self, id: &str, message: &str) -> Result<(), CoreError> {
        am_db::repos::queued_turn::update_message(&self.db.pool, id, message).await?;
        Ok(())
    }

    pub async fn reorder_queued_turns(
        &self,
        thread_id: &str,
        ordered_ids: Vec<String>,
    ) -> Result<(), CoreError> {
        am_db::repos::queued_turn::reorder(&self.db.pool, thread_id, &ordered_ids).await?;
        Ok(())
    }

    pub async fn thread_diff(&self, thread_id: &str) -> Result<AgentThreadDiff, CoreError> {
        let full_managed_patch = am_db::repos::agent_thread::get(&self.db.pool, thread_id)
            .await?
            .is_some_and(|thread| thread.force_managed_workspace);
        let links =
            am_db::repos::agent_thread_repo::list_for_thread(&self.db.pool, thread_id).await?;
        let mut repos = Vec::new();
        for link in links {
            let Some(worktree) = link.worktree_path.clone() else {
                continue;
            };
            let Some(base_ref) = link.base_ref.clone() else {
                continue;
            };
            let repo = am_db::repos::repo::get(&self.db.pool, &link.repo_id).await?;
            let uses_visible_repo = repo
                .as_ref()
                .and_then(|repo| repo.local_path.as_deref())
                .is_some_and(|path| same_path(Path::new(&worktree), Path::new(path)));
            let base_for_diff = base_ref.clone();
            let base_for_full_patch = base_ref.clone();
            let worktree_for_diff = worktree.clone();
            let mut diff = tokio::task::spawn_blocking(move || {
                if uses_visible_repo {
                    direct_repo_diff_with_excludes(
                        Path::new(&worktree_for_diff),
                        am_vcs::MAX_DIFF_BYTES,
                        GENERATED_CONTEXT_FILES,
                    )
                } else {
                    am_vcs::worktree_diff_with_excludes(
                        Path::new(&worktree_for_diff),
                        &base_ref,
                        am_vcs::MAX_DIFF_BYTES,
                        GENERATED_CONTEXT_FILES,
                    )
                    .map_err(|err| CoreError::Other(err.to_string()))
                }
            })
            .await
            .map_err(|e| CoreError::Other(e.to_string()))??;
            if full_managed_patch && !uses_visible_repo {
                let worktree_for_patch = PathBuf::from(&worktree);
                diff.patch = tokio::task::spawn_blocking(move || {
                    am_vcs::worktree_patch_with_excludes(
                        &worktree_for_patch,
                        &base_for_full_patch,
                        GENERATED_CONTEXT_FILES,
                    )
                })
                .await
                .map_err(|error| CoreError::Other(error.to_string()))?
                .map_err(|error| CoreError::Other(error.to_string()))?;
            }
            let remote_url = repo.as_ref().and_then(|repo| repo.remote_url.clone());
            repos.push(AgentThreadRepoDiff {
                repo_id: link.repo_id,
                repo_name: link.repo_name,
                remote_url,
                branch: diff.branch.take(),
                base_ref: diff.base_ref.take().or(Some(base_for_diff)),
                head_ref: diff.head_ref.take(),
                worktree_path: diff.worktree_path.take(),
                files: diff.files,
                patch: diff.patch,
            });
        }
        Ok(AgentThreadDiff { repos })
    }

    pub async fn apply_thread_changes(
        &self,
        thread_id: &str,
    ) -> Result<AgentThreadApplyResult, CoreError> {
        am_db::repos::agent_thread::get(&self.db.pool, thread_id)
            .await?
            .ok_or(CoreError::NotFound)?;
        // Two windows may ask at the same time, and a run must not start while
        // the files move. Whoever comes second finds nothing left to apply.
        let start = tokio::time::timeout(
            std::time::Duration::from_secs(30),
            self.sessions.lock_start(thread_id),
        )
        .await;
        if start.is_err() || self.sessions.is_active(thread_id).await {
            return Ok(AgentThreadApplyResult {
                thread_id: thread_id.to_string(),
                applied: false,
                repos: Vec::new(),
                blockers: vec![
                    "Stop the running session before applying managed changes.".to_string()
                ],
            });
        }

        struct PreparedRepo {
            result: AgentThreadRepoApplyResult,
            target: PathBuf,
            worktree: PathBuf,
            branch: Option<String>,
            workspace_backend: ExecutionBackend,
            patch: String,
        }

        let links =
            am_db::repos::agent_thread_repo::list_for_thread(&self.db.pool, thread_id).await?;
        let mut prepared = Vec::new();
        let mut repos = Vec::new();
        let mut blockers = Vec::new();

        for link in links {
            let repo = am_db::repos::repo::get(&self.db.pool, &link.repo_id).await?;
            let target_path = repo.as_ref().and_then(|repo| repo.local_path.clone());
            let mut result = AgentThreadRepoApplyResult {
                repo_id: link.repo_id.clone(),
                repo_name: link.repo_name.clone(),
                target_path: target_path.clone(),
                worktree_path: link.worktree_path.clone(),
                files: Vec::new(),
                applied: false,
                blocker: None,
            };

            let Some(target_path) = target_path else {
                result.blocker = Some("Repository has no visible local path.".to_string());
                blockers.push(format!(
                    "{}: repository has no visible local path",
                    link.repo_name
                ));
                repos.push(result);
                continue;
            };
            let Some(worktree_path) = link.worktree_path.clone() else {
                repos.push(result);
                continue;
            };
            let Some(base_ref) = link.base_ref.clone() else {
                if same_path(Path::new(&target_path), Path::new(&worktree_path)) {
                    repos.push(result);
                    continue;
                }
                result.blocker = Some("Managed worktree has no base revision.".to_string());
                blockers.push(format!(
                    "{}: managed worktree has no base revision",
                    link.repo_name
                ));
                repos.push(result);
                continue;
            };

            let worktree = PathBuf::from(worktree_path);
            let target = PathBuf::from(target_path);
            let uses_visible_repo = same_path(&worktree, &target);
            let worktree_for_diff = worktree.clone();
            let base_for_diff = base_ref.clone();
            let diff = tokio::task::spawn_blocking(move || {
                if uses_visible_repo {
                    direct_repo_diff_with_excludes(
                        &worktree_for_diff,
                        am_vcs::MAX_DIFF_BYTES,
                        GENERATED_CONTEXT_FILES,
                    )
                } else {
                    am_vcs::worktree_diff_with_excludes(
                        &worktree_for_diff,
                        &base_for_diff,
                        am_vcs::MAX_DIFF_BYTES,
                        GENERATED_CONTEXT_FILES,
                    )
                    .map_err(|err| CoreError::Other(err.to_string()))
                }
            })
            .await
            .map_err(|e| CoreError::Other(e.to_string()))??;
            result.files = diff.files.clone();
            if result.files.is_empty() {
                repos.push(result);
                continue;
            }
            if uses_visible_repo {
                result.applied = true;
                repos.push(result);
                continue;
            }

            let paths = result
                .files
                .iter()
                .map(|file| file.path.clone())
                .collect::<Vec<_>>();
            let target_for_dirty = target.clone();
            let dirty =
                tokio::task::spawn_blocking(move || am_vcs::dirty_paths(&target_for_dirty, &paths))
                    .await
                    .map_err(|e| CoreError::Other(e.to_string()))?
                    .map_err(|e| CoreError::Other(e.to_string()))?;
            if !dirty.is_empty() {
                let preview = dirty.iter().take(5).cloned().collect::<Vec<_>>().join(", ");
                let suffix = if dirty.len() > 5 { ", ..." } else { "" };
                let message = format!("Visible repo has uncommitted changes in {preview}{suffix}");
                result.blocker = Some(message.clone());
                blockers.push(format!("{}: {message}", link.repo_name));
                repos.push(result);
                continue;
            }

            let worktree_for_patch = worktree.clone();
            let base_for_patch = base_ref;
            let patch = tokio::task::spawn_blocking(move || {
                am_vcs::worktree_patch_with_excludes(
                    &worktree_for_patch,
                    &base_for_patch,
                    GENERATED_CONTEXT_FILES,
                )
            })
            .await
            .map_err(|e| CoreError::Other(e.to_string()))?
            .map_err(|e| CoreError::Other(e.to_string()))?;
            let target_for_check = target.clone();
            let patch_for_check = patch.clone();
            if let Err(err) = tokio::task::spawn_blocking(move || {
                am_vcs::check_patch_applies(&target_for_check, &patch_for_check)
            })
            .await
            .map_err(|e| CoreError::Other(e.to_string()))?
            {
                let message = format!("Patch does not apply cleanly: {err}");
                result.blocker = Some(message.clone());
                blockers.push(format!("{}: {message}", link.repo_name));
                repos.push(result);
                continue;
            }

            prepared.push(PreparedRepo {
                result,
                target,
                worktree,
                branch: link.branch.clone(),
                workspace_backend: link.workspace_backend,
                patch,
            });
        }

        if !blockers.is_empty() {
            repos.extend(prepared.into_iter().map(|item| item.result));
            return Ok(AgentThreadApplyResult {
                thread_id: thread_id.to_string(),
                applied: false,
                repos,
                blockers,
            });
        }

        for item in prepared {
            let target = item.target.clone();
            let patch = item.patch.clone();
            tokio::task::spawn_blocking(move || am_vcs::apply_patch_to_repo(&target, &patch))
                .await
                .map_err(|e| CoreError::Other(e.to_string()))?
                .map_err(|e| CoreError::Other(e.to_string()))?;
            // The visible checkout now contains the applied files, but they are
            // still uncommitted there. Keep the managed workspace at the same
            // content so a follow-up turn can read those files. Advancing its
            // diff base also prevents Changes from offering them a second time.
            let worktree = item.worktree.clone();
            let checkpoint = tokio::task::spawn_blocking(move || {
                am_vcs::checkpoint_worktree_with_excludes(
                    &worktree,
                    "Infinite AI Workflow applied changes checkpoint",
                    GENERATED_CONTEXT_FILES,
                )
            })
            .await
            .map_err(|e| CoreError::Other(e.to_string()))?;
            let mut result = item.result;
            result.applied = true;
            match checkpoint {
                Ok(Some(base_ref)) => {
                    am_db::repos::agent_thread_repo::upsert(
                        &self.db.pool,
                        thread_id,
                        &result.repo_id,
                        Some(&item.worktree.to_string_lossy()),
                        item.branch.as_deref(),
                        Some(&base_ref),
                        item.workspace_backend,
                    )
                    .await?;
                }
                Ok(None) => {}
                Err(err) => {
                    result.blocker = Some(format!(
                        "Changes were applied, but the managed workspace could not be checkpointed: {err}"
                    ));
                    blockers.push(format!(
                        "{}: {}",
                        result.repo_name,
                        result.blocker.as_deref().unwrap_or_default()
                    ));
                    self.activity(
                        None,
                        None,
                        "thread.workspace_checkpoint_failed",
                        json!({
                            "thread_id": thread_id,
                            "repo_id": result.repo_id,
                            "worktree_path": item.worktree.to_string_lossy(),
                            "reason": err.to_string(),
                        }),
                    )
                    .await?;
                }
            }
            repos.push(result);
        }

        let applied = repos.iter().any(|repo| repo.applied);
        self.activity(
            None,
            None,
            "thread.changes_applied",
            json!({
                "thread_id": thread_id,
                "repo_count": repos.iter().filter(|repo| repo.applied).count(),
            }),
        )
        .await?;
        Ok(AgentThreadApplyResult {
            thread_id: thread_id.to_string(),
            applied,
            repos,
            blockers,
        })
    }

    /// Apply coordinator-approved peer work into a mirrored device thread's
    /// managed worktree before its provider starts. Visible checkouts are never
    /// accepted here, which keeps cross-device synchronization isolated.
    pub async fn import_collaboration_patch(
        &self,
        thread_id: &str,
        repo_id: &str,
        patch: &str,
    ) -> Result<(), CoreError> {
        if patch.len() > 16 * 1024 * 1024 {
            return Err(CoreError::Other(
                "Collaboration patch exceeds the 16 MiB safety limit.".into(),
            ));
        }
        let thread = am_db::repos::agent_thread::get(&self.db.pool, thread_id)
            .await?
            .ok_or(CoreError::NotFound)?;
        if !thread.force_managed_workspace {
            return Err(CoreError::Other(
                "Peer patches may only be imported into managed collaboration workspaces.".into(),
            ));
        }
        self.ensure_thread_workspace(
            &thread,
            thread.execution_backend,
            PermissionPolicy::WorkspaceWrite,
        )
        .await?;
        let link = am_db::repos::agent_thread_repo::list_for_thread(&self.db.pool, thread_id)
            .await?
            .into_iter()
            .find(|link| link.repo_id == repo_id)
            .ok_or_else(|| CoreError::Other("Repository is not attached to the mirror.".into()))?;
        let worktree = link
            .worktree_path
            .ok_or_else(|| CoreError::Other("Managed workspace was not created.".into()))?;
        let worktree = PathBuf::from(worktree);
        let check_path = worktree.clone();
        let check_patch = patch.to_string();
        tokio::task::spawn_blocking(move || am_vcs::check_patch_applies(&check_path, &check_patch))
            .await
            .map_err(|err| CoreError::Other(err.to_string()))?
            .map_err(|err| {
                CoreError::Other(format!(
                    "This device's repository is not aligned with the shared workspace: {err}"
                ))
            })?;
        let apply_path = worktree;
        let apply_patch = patch.to_string();
        tokio::task::spawn_blocking(move || am_vcs::apply_patch_to_repo(&apply_path, &apply_patch))
            .await
            .map_err(|err| CoreError::Other(err.to_string()))?
            .map_err(|err| CoreError::Other(err.to_string()))?;
        Ok(())
    }

    pub(crate) async fn publish_thread_message(&self, event: AgentThreadEvent) {
        self.events.publish(AppEvent::AgentThreadEvent(event));
    }

    #[allow(clippy::too_many_arguments)]
    async fn consume_agent_thread_turn(
        &self,
        turn_id: String,
        thread_id: String,
        agent: AgentKind,
        mut events: Receiver<NormalizedEvent>,
        permit: crate::SessionPermit,
        sandbox_lease: Option<SandboxLease>,
        pending_message: Option<PendingThreadMessage>,
        run_account: Option<RunAccount>,
        activity: Option<crate::usage_forecast::Guard>,
        account_lease: Option<crate::account_groups::Lease>,
        mut resume_spec: Option<SessionSpec>,
    ) {
        let mut applying = None;
        let provider_account_id = run_account.as_ref().map(|account| account.id.clone());
        let mut refusal: Option<AccountRefusal> = None;
        let mut saw_usage_limit = false;
        let mut credit_redeemed = false;
        let mut saw_network_loss = false;
        let mut saw_approval_needed = false;
        let mut completed_ok = false;
        let mut made_progress = false;
        let mut marker = None;
        let mut seen_questions = std::collections::HashSet::new();
        let mut message_forms = Vec::new();
        let pilot_was_active = self
            .autopilot(&thread_id)
            .await
            .ok()
            .flatten()
            .is_some_and(|p| p.config.active());
        let mut pilot_enabled =
            pilot_was_active || self.queue_guidance(&thread_id).await.unwrap_or(false);
        let mut handoff_status;
        // The last error of the run, and whether that passes by itself.
        let mut failure: Option<(String, bool)> = None;
        let mut failed = false;
        let mut retry = None;
        let mut limit_reset_at = None;
        let mut budget_exhausted = false;
        let mut saw_token_telemetry = false;
        let mut saw_final_weekly_telemetry = false;
        let mut streaming_assistant: Option<AgentThreadEvent> = None;
        let mut answer_finished = false;
        let mut stream_checkpoint = std::time::Instant::now();
        let usage_turn = am_db::repos::agent_turn::get(&self.db.pool, &turn_id)
            .await
            .ok()
            .flatten();
        let usage_thread = am_db::repos::agent_thread::get(&self.db.pool, &thread_id)
            .await
            .ok()
            .flatten();
        let usage_project_id = usage_thread
            .as_ref()
            .and_then(|thread| thread.project_id.clone());
        let usage_budget = usage_thread
            .as_ref()
            .map(|thread| thread.task_budget.clone())
            .unwrap_or_default();
        let percentage_budget = crate::budget::is_percentage_budget(&usage_budget);
        // The token ledger follows the task even when its transcript changes.
        let budget_id = usage_thread
            .as_ref()
            .map(AgentThread::workspace_id)
            .unwrap_or(&thread_id);
        let usage_total_result =
            am_db::repos::usage_ledger::total_for_session(&self.db.pool, budget_id).await;
        let mut usage_total = usage_total_result.as_ref().copied().unwrap_or(0);
        let mut budget_accounting_failed = usage_total_result.is_err();
        let (mut enforcement_state, budget_state_invalid) =
            match am_db::repos::task_budget_state::get(&self.db.pool, &thread_id).await {
                Ok(value) => match crate::budget::EnforcementState::from_json(value) {
                    Ok(state) => (state, false),
                    Err(_) => (crate::budget::EnforcementState::default(), true),
                },
                Err(_) => (crate::budget::EnforcementState::default(), true),
            };
        let usage_model = usage_turn.as_ref().and_then(|turn| turn.model.clone());
        let usage_policy_envelope_id = usage_turn
            .as_ref()
            .and_then(|turn| turn.policy_envelope_id.clone());

        let mut stream_dirty = false;
        let mut stream_tick = tokio::time::interval(std::time::Duration::from_millis(16));
        stream_tick.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
        loop {
            let event = tokio::select! {
                biased;
                _ = stream_tick.tick(), if stream_dirty => {
                    if let Some(streamed) = streaming_assistant.as_ref() {
                        self.events.publish(AppEvent::AgentThreadEvent(streamed.clone()));
                        if stream_checkpoint.elapsed() >= std::time::Duration::from_millis(100) {
                            let _ = am_db::repos::agent_thread_message::upsert(&self.db.pool, streamed).await;
                            stream_checkpoint = std::time::Instant::now();
                        }
                    }
                    stream_dirty = false;
                    continue;
                }
                event = events.recv() => event,
            };
            let mut event = match event {
                Some(NormalizedEvent::AnswerFinished) => {
                    answer_finished = true;
                    continue;
                }
                Some(NormalizedEvent::ContextWindow { tokens }) => {
                    if let Some(thread) = usage_thread.as_ref() {
                        dialogue::remember_window(self, thread, agent, tokens).await;
                    }
                    continue;
                }
                Some(event) => event,
                None => {
                    let message = format!(
                        "{} stopped before it finished. The progress is saved.",
                        agent.label()
                    );
                    self.add_thread_error(&thread_id, &turn_id, message.clone())
                        .await;
                    failure = Some((message, true));
                    // A crashed adapter still needs the normal terminal path:
                    // save partial output, release approvals, and finish the turn.
                    NormalizedEvent::SessionEnded {
                        status: SessionStatus::Failed,
                    }
                }
            };
            if matches!(
                event,
                NormalizedEvent::AssistantText { .. }
                    | NormalizedEvent::AssistantTextDelta { .. }
                    | NormalizedEvent::ToolUse { .. }
                    | NormalizedEvent::FileChanged { .. }
                    | NormalizedEvent::PlanUpdated { .. }
            ) {
                answer_finished = false;
            }
            if let NormalizedEvent::AssistantTextDelta { delta } = &event {
                if delta.is_empty() {
                    continue;
                }
                let first_delta = streaming_assistant.is_none();
                let mut streamed = if let Some(mut streamed) = streaming_assistant.take() {
                    streamed
                        .text
                        .get_or_insert_with(String::new)
                        .push_str(delta);
                    streamed
                } else {
                    map_thread_event(&thread_id, &turn_id, &event)
                };
                streamed.data = json!({ "streaming": true });
                // First text is immediate. Subsequent tokens share one snapshot
                // per display frame, before serialization, IPC and replay storage.
                if first_delta {
                    self.events
                        .publish(AppEvent::AgentThreadEvent(streamed.clone()));
                    let _ =
                        am_db::repos::agent_thread_message::upsert(&self.db.pool, &streamed).await;
                    stream_checkpoint = std::time::Instant::now();
                } else {
                    stream_dirty = true;
                }
                streaming_assistant = Some(streamed);
                continue;
            }

            if let NormalizedEvent::AssistantText { text } = &mut event {
                if !pilot_enabled && text.contains("[[OCTOAI:") {
                    pilot_enabled = self.queue_guidance(&thread_id).await.unwrap_or(false)
                        || self
                            .autopilot(&thread_id)
                            .await
                            .ok()
                            .flatten()
                            .is_some_and(|p| p.config.active());
                }
                if pilot_enabled {
                    marker = crate::autopilot::strip_status(text);
                }
                if let Some(mut streamed) = streaming_assistant.take() {
                    stream_dirty = false;
                    streamed.text = Some(text.clone());
                    streamed.data = json!({ "streaming": false });
                    let _ =
                        am_db::repos::agent_thread_message::upsert(&self.db.pool, &streamed).await;
                    self.publish_thread_message(streamed).await;
                    continue;
                }
            }

            // Some provider failures can end a stream without a completed text
            // item. Preserve the accumulated text and remove its live caret.
            if let NormalizedEvent::SessionEnded { status } = &event {
                stream_dirty = false;
                if let Some(mut streamed) = streaming_assistant.take() {
                    streamed.data = json!({ "streaming": false, "incomplete": *status != SessionStatus::Completed });
                    if pilot_enabled {
                        marker = streamed
                            .text
                            .as_mut()
                            .and_then(crate::autopilot::strip_status);
                    }
                    let _ =
                        am_db::repos::agent_thread_message::upsert(&self.db.pool, &streamed).await;
                    self.publish_thread_message(streamed).await;
                }
            }

            let ended_status = match &event {
                NormalizedEvent::SessionEnded { status } => Some(*status),
                _ => None,
            };
            if let Some(status) = ended_status {
                if applying.is_some() {
                    // The replacement never acknowledged its start. Never
                    // rotate, retry automatically or fall back to older rights.
                    self.sessions.cancel(&thread_id).await;
                } else if let Some(permission) = self.sessions.pending_permission(&thread_id).await
                {
                    let budget_ok = usage_budget.is_unlimited()
                        || (!budget_accounting_failed
                            && !budget_state_invalid
                            && if percentage_budget {
                                saw_final_weekly_telemetry
                            } else {
                                saw_token_telemetry
                            });
                    let can_resume = status == SessionStatus::Interrupted
                        && !budget_exhausted
                        && budget_ok
                        && !saw_network_loss
                        && !saw_usage_limit
                        && refusal.is_none();
                    if let Some((spec, thread)) = resume_spec
                        .as_mut()
                        .zip(usage_thread.as_ref())
                        .filter(|_| can_resume)
                    {
                        match self
                            .resume_with_permission(thread, &turn_id, agent, spec, permission)
                            .await
                        {
                            Ok(replacement) => {
                                events = replacement;
                                applying = Some(permission);
                                saw_approval_needed = false;
                                saw_final_weekly_telemetry = false;
                                saw_token_telemetry = false;
                                marker = None;
                                failure = None;
                                continue;
                            }
                            Err(error) => {
                                self.add_thread_error(&thread_id, &turn_id, error.to_string())
                                    .await;
                            }
                        }
                    }
                    if status != SessionStatus::Completed {
                        self.sessions.cancel(&thread_id).await;
                    }
                }
            }

            match &event {
                // Texts do not count. Claude Code also says its errors as text.
                NormalizedEvent::ToolResult { .. } | NormalizedEvent::PluginSuggestions { .. } => {
                    made_progress = true
                }
                NormalizedEvent::Error { message, retryable } => {
                    failure = Some((message.clone(), *retryable));
                }
                NormalizedEvent::AwaitingApproval { .. } => saw_approval_needed = true,
                NormalizedEvent::TokenUsage { input, output } => {
                    saw_token_telemetry = true;
                    if *input == 0 && *output == 0 {
                        continue;
                    }
                    match self
                        .record_token_usage(
                            usage_project_id.clone(),
                            Some(budget_id.to_owned()),
                            Some(turn_id.clone()),
                            agent,
                            usage_model.clone(),
                            usage_policy_envelope_id.clone(),
                            *input,
                            *output,
                        )
                        .await
                    {
                        Ok(recorded) => usage_total = usage_total.saturating_add(recorded),
                        Err(_) => budget_accounting_failed = true,
                    }
                    if let TaskBudget::Tokens { limit_tokens } = &usage_budget {
                        let remaining = limit_tokens.saturating_sub(usage_total);
                        if usage_total >= *limit_tokens {
                            budget_exhausted = true;
                            let _ = self.sessions.cancel(&thread_id).await;
                        } else if remaining <= crate::budget::token_reserve(*limit_tokens)
                            && !enforcement_state.closeout_sent
                        {
                            enforcement_state.closeout_sent = true;
                            let _ = am_db::repos::task_budget_state::save(
                                &self.db.pool,
                                &thread_id,
                                &enforcement_state.to_json(),
                            )
                            .await;
                            let _ = self
                                .sessions
                                .steer(&thread_id, crate::budget::closeout_instruction())
                                .await;
                        }
                        if usage_total.saturating_mul(2) >= *limit_tokens
                            && !enforcement_state.reminder_sent
                        {
                            enforcement_state.reminder_sent = true;
                            let _ = am_db::repos::task_budget_state::save(
                                &self.db.pool,
                                &thread_id,
                                &enforcement_state.to_json(),
                            )
                            .await;
                            let _ = self
                                .sessions
                                .steer(&thread_id, crate::budget::progress_instruction())
                                .await;
                        }
                    }
                }
                NormalizedEvent::QuotaReport {
                    usage,
                    final_sample,
                } => {
                    self.report_usage(agent, provider_account_id.as_deref(), usage)
                        .await;
                    // Budgets count the 7-day window of Codex accounts only.
                    let weekly = usage.weekly.as_ref().filter(|_| agent == AgentKind::Codex);
                    let Some(weekly) = weekly else { continue };
                    saw_final_weekly_telemetry |= *final_sample;
                    let quota_account = provider_account_id.as_deref().unwrap_or(agent.as_str());
                    let window = QuotaWindowKind::Weekly;
                    let before = enforcement_state.clone();
                    let consumed = enforcement_state.observe(
                        window,
                        weekly.used_percent,
                        quota_account,
                        weekly.reset_at,
                    );
                    if enforcement_state != before
                        && am_db::repos::task_budget_state::save(
                            &self.db.pool,
                            &thread_id,
                            &enforcement_state.to_json(),
                        )
                        .await
                        .is_err()
                    {
                        budget_accounting_failed = true;
                    }
                    if let Some(limit) = crate::budget::quota_limit(&usage_budget, window) {
                        let remaining = (limit - consumed).max(0.0);
                        if consumed >= limit {
                            budget_exhausted = true;
                            let _ = self.sessions.cancel(&thread_id).await;
                        } else if remaining <= limit * 0.15 && !enforcement_state.closeout_sent {
                            enforcement_state.closeout_sent = true;
                            let _ = am_db::repos::task_budget_state::save(
                                &self.db.pool,
                                &thread_id,
                                &enforcement_state.to_json(),
                            )
                            .await;
                            let _ = self
                                .sessions
                                .steer(&thread_id, crate::budget::closeout_instruction())
                                .await;
                        }
                        if consumed >= limit * 0.5 && !enforcement_state.reminder_sent {
                            enforcement_state.reminder_sent = true;
                            let _ = am_db::repos::task_budget_state::save(
                                &self.db.pool,
                                &thread_id,
                                &enforcement_state.to_json(),
                            )
                            .await;
                            let _ = self
                                .sessions
                                .steer(&thread_id, crate::budget::progress_instruction())
                                .await;
                        }
                    }
                }
                NormalizedEvent::SessionStarted {
                    session_id: provider,
                } => {
                    if let Some(permission) = applying.take() {
                        if let Err(error) = self
                            .confirm_turn_permission(&thread_id, &turn_id, provider, permission)
                            .await
                        {
                            self.sessions.cancel(&thread_id).await;
                            self.add_thread_error(&thread_id, &turn_id, error.to_string())
                                .await;
                        }
                        // Keep a single session-start marker for the logical turn.
                        continue;
                    }
                    let _ = am_db::repos::agent_turn::set_agent_session_id(
                        &self.db.pool,
                        &turn_id,
                        provider,
                    )
                    .await;
                }
                NormalizedEvent::UsageLimitReached { reset_at } => {
                    saw_usage_limit = true;
                    let mut reset_at = *reset_at;
                    if let (None, Some(id)) = (reset_at, provider_account_id.as_deref()) {
                        reset_at = self.limit_end(id).await;
                    }
                    limit_reset_at = reset_at;
                    if let Some(account_id) = provider_account_id.as_deref() {
                        credit_redeemed = self
                            .try_consume_provider_credit(account_id)
                            .await
                            .unwrap_or(false);
                        if credit_redeemed {
                            let _ = am_db::repos::provider_account::mark_available(
                                &self.db.pool,
                                account_id,
                            )
                            .await;
                        } else {
                            let _ = self
                                .mark_provider_account_limited(account_id, reset_at)
                                .await;
                        }
                    } else {
                        let _ = self.mark_agent_limited(agent, reset_at).await;
                    }
                    if let Ok(Some(mut thread)) =
                        am_db::repos::agent_thread::get(&self.db.pool, &thread_id).await
                    {
                        thread.status = if percentage_budget {
                            TaskStatus::Paused
                        } else {
                            TaskStatus::WaitingForLimit
                        };
                        thread.limit_reset_at = reset_at;
                        thread.handoff_state = if percentage_budget {
                            "budget_paused_provider_limit".to_string()
                        } else {
                            "waiting_for_fallback".to_string()
                        };
                        if let Ok(saved) =
                            am_db::repos::agent_thread::save(&self.db.pool, &thread).await
                        {
                            self.events.publish(AppEvent::AgentThreadUpdated(saved));
                        }
                    }
                    let _ = self
                        .activity(
                            None,
                            None,
                            "thread.agent_limited",
                            json!({
                                "thread_id": thread_id,
                                "agent": agent.as_str(),
                                "reset_at": reset_at,
                            }),
                        )
                        .await;
                }
                NormalizedEvent::AccountRejected { reason, message } => {
                    if let Some(account) = run_account.as_ref() {
                        let was_news = refusal.as_ref().is_some_and(|earlier| earlier.is_news);
                        let mut latest =
                            self.record_account_refusal(account, *reason, message).await;
                        latest.is_news |= was_news;
                        refusal = Some(latest);
                    }
                }
                NormalizedEvent::NetworkUnavailable { message } => {
                    saw_network_loss = true;
                    if let Ok(Some(mut thread)) =
                        am_db::repos::agent_thread::get(&self.db.pool, &thread_id).await
                    {
                        thread.status = TaskStatus::WaitingForNetwork;
                        thread.handoff_state = "waiting_for_network".to_string();
                        if let Ok(saved) =
                            am_db::repos::agent_thread::save(&self.db.pool, &thread).await
                        {
                            self.events.publish(AppEvent::AgentThreadUpdated(saved));
                        }
                    }
                    let _ = self
                        .activity(
                            None,
                            None,
                            "thread.network_unavailable",
                            json!({
                                "thread_id": thread_id,
                                "agent": agent.as_str(),
                                "message": message,
                            }),
                        )
                        .await;
                }
                NormalizedEvent::SessionEnded { status } => {
                    let effective_status = if saw_network_loss {
                        SessionStatus::Interrupted
                    } else {
                        *status
                    };
                    completed_ok = effective_status == SessionStatus::Completed;
                    let state = match effective_status {
                        SessionStatus::Completed => SessionState::Completed,
                        SessionStatus::Interrupted => SessionState::Interrupted,
                        SessionStatus::Failed => SessionState::Failed,
                    };
                    let _ = am_db::repos::agent_turn::finish(&self.db.pool, &turn_id, state).await;
                    let _ = am_db::repos::work_graph::finish_runs_for_ref(
                        &self.db.pool,
                        &turn_id,
                        state,
                    )
                    .await;
                    if effective_status == SessionStatus::Completed && !saw_usage_limit {
                        let _ = self.mark_agent_available(agent).await;
                    }
                    let broke_off = effective_status == SessionStatus::Failed
                        && failure.as_ref().is_some_and(|(_, passes)| *passes)
                        && !saw_usage_limit
                        && refusal.is_none()
                        && usage_budget.is_unlimited();
                    if broke_off || saw_network_loss {
                        let pause =
                            self.retries
                                .run_failed(&thread_id, saw_network_loss, made_progress);
                        retry = pause.filter(|_| broke_off);
                    } else {
                        self.retries.forget(&thread_id);
                    }

                    if let Ok(Some(mut thread)) =
                        am_db::repos::agent_thread::get(&self.db.pool, &thread_id).await
                    {
                        let budget_telemetry_complete = match &usage_budget {
                            TaskBudget::Unlimited => true,
                            TaskBudget::Tokens { .. } => saw_token_telemetry,
                            TaskBudget::WeeklyPercent { .. } => saw_final_weekly_telemetry,
                        };
                        thread.status = if budget_exhausted
                            || (!usage_budget.is_unlimited()
                                && (!budget_telemetry_complete
                                    || budget_state_invalid
                                    || budget_accounting_failed))
                        {
                            TaskStatus::Paused
                        } else if !message_forms.is_empty() {
                            // The user can now resume with an answer. The
                            // interruption is intentional, including on EOF.
                            TaskStatus::Review
                        } else if saw_network_loss {
                            TaskStatus::WaitingForNetwork
                        } else if saw_usage_limit && percentage_budget {
                            // Such a session never moves to another account, and
                            // its own quota decides when it goes on.
                            TaskStatus::Paused
                        } else if saw_usage_limit || (refusal.is_some() && !percentage_budget) {
                            TaskStatus::WaitingForLimit
                        } else {
                            match effective_status {
                                // Approval requests are only actionable while
                                // the provider session is alive. If it ended,
                                // let the user send a follow-up or switch agents.
                                SessionStatus::Completed if saw_approval_needed => {
                                    TaskStatus::Paused
                                }
                                SessionStatus::Completed => TaskStatus::Review,
                                SessionStatus::Interrupted
                                    if thread.rotate_accounts == Some(true)
                                        && !saw_approval_needed =>
                                {
                                    TaskStatus::Failed
                                }
                                SessionStatus::Interrupted => TaskStatus::Paused,
                                SessionStatus::Failed if retry.is_some() => TaskStatus::Queued,
                                SessionStatus::Failed => TaskStatus::Failed,
                            }
                        };
                        failed = thread.status == TaskStatus::Failed;
                        if retry.is_some() {
                            thread.handoff_state = "retrying_after_error".to_string();
                        }
                        if saw_usage_limit {
                            thread.limit_reset_at = limit_reset_at;
                        }
                        if let Ok(saved) =
                            am_db::repos::agent_thread::save(&self.db.pool, &thread).await
                        {
                            self.events.publish(AppEvent::AgentThreadUpdated(saved));
                        }
                    }
                }
                _ => {}
            }

            if !matches!(event, NormalizedEvent::QuotaReport { .. })
                && (usage_budget.is_unlimited()
                    || !matches!(event, NormalizedEvent::TokenUsage { .. }))
            {
                let mut ev = map_thread_event(&thread_id, &turn_id, &event);
                if ended_status.is_some() {
                    if let Some(ms) = self.account_usage.activity.elapsed_ms(&turn_id) {
                        ev.data["active_ms"] = json!(ms);
                    }
                }
                if let NormalizedEvent::AsyncQuestions { questions, item_id } = &event {
                    let _registration = self.sessions.lock_start(&thread_id).await;
                    if let Ok(Some(state)) = self.autopilot(&thread_id).await {
                        if state.config.active() && state.config.skip_questions {
                            if seen_questions.insert(item_id.clone()) {
                                self.skip_background(
                                    &thread_id,
                                    &turn_id,
                                    &state.config.skip_prompt,
                                )
                                .await;
                            }
                            continue;
                        }
                    }
                    if questions.is_empty() || !seen_questions.insert(item_id.clone()) {
                        continue;
                    }
                    if message_forms.is_empty() {
                        self.sessions.interrupt_for_question(&thread_id).await;
                    }
                    message_forms.push((ev.clone(), questions.clone()));
                }
                let _ = am_db::repos::agent_thread_message::insert(&self.db.pool, &ev).await;
                self.publish_thread_message(ev).await;
            }

            if let Some(status) = ended_status {
                handoff_status = if saw_network_loss || saw_usage_limit || refusal.is_some() {
                    SessionStatus::Interrupted
                } else {
                    status
                };
                break;
            }
        }

        drop(activity);
        // Providers may close the channel without a final message or SessionEnded.
        if let Some(mut streamed) = streaming_assistant.take() {
            streamed.data = json!({ "streaming": false, "incomplete": true });
            let _ = am_db::repos::agent_thread_message::upsert(&self.db.pool, &streamed).await;
            self.publish_thread_message(streamed).await;
        }

        self.cancel_session_approvals(&turn_id).await;
        // Keep a new send or a scheduler tick behind the queue transfer.
        let _finishing = self.sessions.lock_start(&thread_id).await;
        let cancelled = self.sessions.finish(&thread_id).await;
        // Quota reporting and answer completion are independent events. A
        // late limit must keep the account marked limited, without generating
        // a second answer or dismissing an unanswered form.
        // Publish only once the old process has stopped. A fast answer
        // must never steer the interrupted process or land in its queue.
        let mut held_state = None;
        if !cancelled
            && !budget_exhausted
            && !message_forms.is_empty()
            && self
                .get_agent_thread(&thread_id)
                .await
                .ok()
                .flatten()
                .is_some_and(|t| t.status == TaskStatus::Review)
        {
            self.post_message_questions(message_forms);
            self.retries.forget(&thread_id);
            held_state = Some(conversation_state::State::AwaitingChoice);
            handoff_status = SessionStatus::Interrupted;
        }
        if !cancelled
            && held_state.is_none()
            && !budget_exhausted
            && !pilot_was_active
            && (saw_usage_limit || saw_network_loss || refusal.is_some() || retry.is_some())
        {
            let terminal = (answer_finished || completed_ok || marker == Some("DONE"))
                && marker != Some("CONTINUE");
            if let Ok(Some(state)) =
                conversation_state::on_interruption(self, &thread_id, &turn_id, terminal).await
            {
                if let Ok(Some(mut t)) = self.get_agent_thread(&thread_id).await {
                    if t.status != TaskStatus::Paused && t.handoff_state != "continued" {
                        let paused = state == conversation_state::State::Paused;
                        t.status = if paused {
                            TaskStatus::Paused
                        } else {
                            TaskStatus::Review
                        };
                        t.handoff_state = "none".into();
                        if let Ok(saved) = am_db::repos::agent_thread::save(&self.db.pool, &t).await
                        {
                            self.events.publish(AppEvent::AgentThreadUpdated(saved));
                            self.retries.forget(&thread_id);
                            handoff_status = if paused {
                                SessionStatus::Interrupted
                            } else {
                                SessionStatus::Completed
                            };
                            held_state = Some(state);
                        }
                    }
                }
            }
        }
        // Decide before clearing active_request_id. A completed provider reply
        // may still represent an unfinished user request.
        let mut release_queue = false;
        if cancelled {
            let _ = self
                .hold_queue(
                    &thread_id,
                    if budget_exhausted {
                        "Budget reached"
                    } else {
                        "Stopped"
                    },
                )
                .await;
            handoff_status = SessionStatus::Interrupted;
            let _ = self
                .stop_pilot(
                    &thread_id,
                    if budget_exhausted {
                        "budget"
                    } else {
                        "stopped"
                    },
                )
                .await;
        } else if let Ok(Some(current)) = self.get_agent_thread(&thread_id).await {
            if current.status == TaskStatus::Review
                && (handoff_status == SessionStatus::Completed
                    || held_state == Some(conversation_state::State::AwaitingChoice))
                && !saw_approval_needed
            {
                match self.pilot_complete(&current, &turn_id, marker).await {
                    Ok(true) => handoff_status = SessionStatus::Interrupted,
                    Ok(false) => {
                        if self.queue_waiting(&thread_id).await.unwrap_or(true) {
                            match self
                                .queue_final(&thread_id, &turn_id, marker, pilot_was_active)
                                .await
                            {
                                Ok(true) if failure.is_none() => release_queue = true,
                                _ if self
                                    .pending_questions()
                                    .iter()
                                    .any(|q| q.thread_id == thread_id) =>
                                {
                                    // Answering the form resumes the same task. A
                                    // manual pause here would outlive the form.
                                    handoff_status = SessionStatus::Interrupted;
                                }
                                _ => {
                                    handoff_status = SessionStatus::Interrupted;
                                    let _ =
                                        self.hold_queue(&thread_id, "Task needs attention").await;
                                }
                            }
                        }
                    }
                    Err(err) => {
                        tracing::warn!(%err, "could not schedule Autopilot");
                        handoff_status = SessionStatus::Interrupted;
                        let _ = self
                            .hold_queue(&thread_id, "Could not verify completion")
                            .await;
                    }
                }
            } else if current.status == TaskStatus::Paused {
                let _ = self.hold_queue(&thread_id, "Task paused").await;
                handoff_status = SessionStatus::Interrupted;
                let _ = self
                    .stop_pilot(
                        &thread_id,
                        if saw_approval_needed {
                            "blocked"
                        } else {
                            "paused"
                        },
                    )
                    .await;
            }
        }
        let checkpoint_saved = match self
            .apply_thread_handoff(&thread_id, &turn_id, agent, handoff_status)
            .await
        {
            Ok(saved) => saved,
            Err(err) => {
                tracing::warn!(%err, %thread_id, "could not save task checkpoint");
                let _ = self
                    .hold_queue(&thread_id, "Could not save task progress")
                    .await;
                release_queue = false;
                false
            }
        };
        drop(account_lease);
        drop(permit);
        self.sandboxes.release(sandbox_lease).await;
        let _ = am_db::repos::work_graph::release_locks_for_thread(&self.db.pool, &thread_id).await;
        // Capacity and repo locks just freed: queued work can start now.
        self.wake_scheduler();
        if let Some(project_id) = usage_project_id.as_deref() {
            self.notify_plan_watchers(project_id);
        }

        let latest = self.get_agent_thread(&thread_id).await.ok().flatten();
        if !cancelled && held_state.is_none() && handoff_status == SessionStatus::Completed {
            if let (Some(t), Some(spec)) = (latest.as_ref(), resume_spec) {
                dialogue::schedule(self, t, agent, spec);
            }
        }
        // An async form can still be answered after normal completion.
        if cancelled
            || latest
                .as_ref()
                .is_none_or(|t| t.status != TaskStatus::Review)
        {
            self.dismiss_message_questions(&thread_id);
        }
        if cancelled {
            self.retries.forget(&thread_id);
            if let Some(mut thread) = latest {
                thread.status = TaskStatus::Paused;
                thread.limit_reset_at = None;
                thread.handoff_state = "none".into();
                if let Ok(saved) = am_db::repos::agent_thread::save(&self.db.pool, &thread).await {
                    self.events.publish(AppEvent::AgentThreadUpdated(saved));
                }
            }
            return;
        }
        if let Some(state) = held_state {
            // A completed reply can have a separate, explicitly queued
            // message. Never dequeue it across a pause or an open form.
            if state == conversation_state::State::Finished {
                self.dispatch_next_message(thread_id, turn_id, release_queue)
                    .await;
            }
            return;
        }
        let rotate_error = latest
            .as_ref()
            .is_some_and(|thread| thread.rotate_accounts == Some(true))
            && !saw_approval_needed
            && !saw_usage_limit
            && refusal.is_none()
            && (failed || retry.is_some() || saw_network_loss);
        // Only retry undelivered input. A started request stays in the source
        // transcript and its checkpoint travels with the task across accounts.
        let switches_account = refusal.is_some() && !percentage_budget;
        if !budget_exhausted
            && !checkpoint_saved
            && (saw_usage_limit
                || saw_network_loss
                || switches_account
                || retry.is_some()
                || rotate_error)
            && pending_message.is_some()
        {
            if let Some(message) = pending_message {
                let permission = am_db::repos::agent_thread::get(&self.db.pool, &thread_id)
                    .await
                    .ok()
                    .flatten()
                    .map(|thread| parse_permission(&thread.permission))
                    .unwrap_or_default();
                // The interrupted turn is older than follow-ups that arrived
                // while it was running. Put it back at the head so a limit or
                // network interruption cannot make later messages overtake
                // the user's original request.
                let message = PendingThreadMessage {
                    queued: true,
                    ..message
                };
                let _ = self
                    .queue_message(&thread_id, agent, permission, &message, None)
                    .await;
            }
        }

        let budget_telemetry_complete = match &usage_budget {
            TaskBudget::Unlimited => true,
            TaskBudget::Tokens { .. } => saw_token_telemetry,
            TaskBudget::WeeklyPercent { .. } => saw_final_weekly_telemetry,
        };
        let stopped_by_budget = budget_exhausted
            || (!usage_budget.is_unlimited()
                && (!budget_telemetry_complete
                    || budget_state_invalid
                    || budget_accounting_failed));
        if let (Some(refusal), Some(account)) = (refusal, run_account.as_ref()) {
            let next = if stopped_by_budget || !switches_account || saw_network_loss {
                None
            } else {
                self.start_thread_fallback(
                    &thread_id,
                    agent,
                    (!refusal.outdated).then_some(account.id.as_str()),
                    None,
                    Some(refusal.kind),
                )
                .await
            };
            self.report_account_refusal(
                Some(&thread_id),
                usage_project_id.clone(),
                &account.id,
                &refusal,
                next.as_ref(),
            )
            .await;
            if switches_account && !saw_network_loss {
                return;
            }
        }
        if stopped_by_budget {
            return;
        }

        if let Some(thread) = latest.filter(|_| rotate_error && !percentage_budget) {
            let reason = if saw_network_loss { "network" } else { "error" };
            if let Err(err) = self
                .rotate_after_error(&thread, agent, provider_account_id.as_deref(), reason)
                .await
            {
                self.add_thread_error(&thread_id, &turn_id, err.to_string())
                    .await;
            }
            return;
        }

        if saw_network_loss && !usage_budget.is_unlimited() {
            return;
        }

        if saw_network_loss {
            self.handle_thread_network_loss(&thread_id, agent).await;
            return;
        }

        if saw_usage_limit {
            if percentage_budget {
                return;
            }
            if credit_redeemed {
                if let Ok(Some(mut thread)) =
                    am_db::repos::agent_thread::get(&self.db.pool, &thread_id).await
                {
                    thread.status = TaskStatus::Queued;
                    thread.handoff_state = "credit_reset_redeemed".into();
                    let permission = parse_permission(&thread.permission);
                    if let Ok(saved) =
                        am_db::repos::agent_thread::save(&self.db.pool, &thread).await
                    {
                        self.events.publish(AppEvent::AgentThreadUpdated(saved));
                    }
                    let core = self.clone();
                    let id = thread_id.clone();
                    tokio::spawn(async move {
                        let _ = core
                            .run_agent_thread_boxed(&id, agent, permission, None)
                            .await;
                    });
                }
                return;
            }
            self.start_thread_fallback(
                &thread_id,
                agent,
                provider_account_id.as_deref(),
                limit_reset_at,
                None,
            )
            .await;
            return;
        }

        if let Some(pause) = retry {
            let retry_at = now() + chrono::Duration::from_std(pause).unwrap_or_default();
            let _ = self
                .activity(
                    usage_project_id,
                    None,
                    "thread.retry_scheduled",
                    json!({
                        "thread_id": thread_id,
                        "agent": agent.as_str(),
                        "error": failure.map(|(message, _)| message),
                        "retry_at": retry_at,
                    }),
                )
                .await;
            return;
        }

        if failed {
            let _ = self.hold_queue(&thread_id, "Task failed").await;
            if self.stop_pilot(&thread_id, "failed").await.unwrap_or(false) {
                if let Ok(Some(thread)) = self.get_agent_thread(&thread_id).await {
                    self.events.publish(AppEvent::AgentThreadUpdated(thread));
                }
            }
            let gave_up = failure.as_ref().is_some_and(|(_, passes)| *passes);
            let told = failure.is_some();
            let mut reason = failure
                .map(|(message, _)| message)
                .unwrap_or_else(|| format!("{} ended without telling why.", agent.label()));
            if gave_up {
                let tries = crate::scheduler::PROVIDER_TRIES;
                reason = format!(
                    "{reason}\n\nThe last {tries} tries have failed, so the chat waits for you now."
                );
            }
            if gave_up || !told {
                self.add_thread_error(&thread_id, &turn_id, reason.clone())
                    .await;
            }
            let _ = self
                .activity(
                    usage_project_id,
                    None,
                    "thread.run_failed",
                    json!({
                        "thread_id": thread_id,
                        "agent": agent.as_str(),
                        "error": reason,
                    }),
                )
                .await;
            // The messages in the queue would only fail in the same way.
            if gave_up {
                return;
            }
        }

        if completed_ok {
            self.maybe_mark_thread_switchback_ready(&thread_id).await;
        }

        self.dispatch_next_message(thread_id, turn_id, release_queue)
            .await;
    }

    async fn dispatch_next_message(&self, thread_id: String, turn_id: String, release_queue: bool) {
        if let Ok(Some(next)) = am_db::repos::queued_turn::pop_next(&self.db.pool, &thread_id).await
        {
            // A queued message records the agent selected when it was sent,
            // but an automatic switchback may have completed while the
            // previous turn was draining. Re-read the thread so the queued
            // continuation follows the resolved active agent instead of
            // immediately re-entering the fallback provider.
            let next_agent = am_db::repos::agent_thread::get(&self.db.pool, &thread_id)
                .await
                .ok()
                .flatten()
                .and_then(|thread| thread.active_agent)
                .unwrap_or(next.agent_kind);
            let core = self.clone();
            tokio::spawn(async move {
                let permission = parse_permission(&next.permission);
                let _ = core
                    .run_agent_thread_boxed(
                        &thread_id,
                        next_agent,
                        permission,
                        Some(PendingThreadMessage::from_queued(next)),
                    )
                    .await;
            });
        } else if release_queue {
            if let Err(error) = self.queue_completed(&thread_id, &turn_id).await {
                tracing::warn!(%error, "could not release message queue");
            }
            if let Ok(Some(latest)) = self.get_agent_thread(&thread_id).await {
                self.events.publish(AppEvent::AgentThreadUpdated(latest));
            }
        }
    }

    fn run_agent_thread_boxed<'a>(
        &'a self,
        thread_id: &'a str,
        agent: AgentKind,
        permission: PermissionPolicy,
        message: Option<PendingThreadMessage>,
    ) -> std::pin::Pin<Box<dyn std::future::Future<Output = Result<String, CoreError>> + Send + 'a>>
    {
        Box::pin(self.run_agent_thread_inner(thread_id, agent, permission, message, None))
    }

    async fn known_limited_agent_reset(
        &self,
        agent: AgentKind,
    ) -> Result<Option<Option<chrono::DateTime<chrono::Utc>>>, CoreError> {
        let Some(record) = am_db::repos::agent::get(&self.db.pool, agent).await? else {
            return Ok(None);
        };
        if record.availability != AvailabilityState::Limited {
            return Ok(None);
        }
        if record
            .reset_at
            .is_some_and(|reset_at| reset_at <= chrono::Utc::now())
        {
            return Ok(None);
        }
        Ok(Some(record.reset_at))
    }

    async fn start_known_limited_thread_fallback(
        &self,
        mut thread: AgentThread,
        current: AgentKind,
        permission: PermissionPolicy,
        message: &mut Option<PendingThreadMessage>,
        reset_at: Option<chrono::DateTime<chrono::Utc>>,
        policy_envelope_id: Option<String>,
    ) -> Result<String, CoreError> {
        let thread_id = thread.id.clone();
        self.activity(
            thread.project_id.clone(),
            None,
            "thread.agent_limited",
            json!({
                "thread_id": thread_id,
                "agent": current.as_str(),
                "reset_at": reset_at,
                "reason": "preflight",
            }),
        )
        .await?;

        match self.fallback_decision(current, reset_at).await? {
            crate::fallback::FallbackDecision::Switch { agent, switch_back } => {
                if thread.original_agent.is_none() {
                    thread.original_agent = Some(current);
                    thread.original_model = thread.model.clone();
                    thread.original_reasoning = thread.reasoning.clone();
                    thread.original_local_provider = thread.local_provider;
                    thread.original_local_base_url = thread.local_base_url.clone();
                }
                thread.fallback_agent = Some(agent);
                thread.active_agent = Some(agent);
                let compatible_model = thread
                    .model
                    .clone()
                    .filter(|m| model_compatible_with_agent(agent, m));
                let (profile_model, profile_reasoning) = self.agent_target_profile(agent).await;
                let next_model = profile_model.or(compatible_model);
                thread.model = next_model.clone();
                thread.fallback_model = next_model;
                thread.reasoning = profile_reasoning.clone();
                thread.fallback_reasoning = profile_reasoning;
                thread.local_provider = None;
                thread.local_base_url = None;
                thread.execution_backend =
                    fallback_backend_for_agent(agent, thread.execution_backend);
                thread.status = TaskStatus::Queued;
                thread.switch_back = switch_back;
                thread.limit_reset_at = reset_at;
                thread.handoff_state = "fallback_active".to_string();
                let saved = am_db::repos::agent_thread::save(&self.db.pool, &thread).await?;
                self.events
                    .publish(AppEvent::AgentThreadUpdated(saved.clone()));
                self.activity(
                    saved.project_id.clone(),
                    None,
                    "thread.fallback_started",
                    json!({
                        "thread_id": thread_id,
                        "from": current.as_str(),
                        "to": agent.as_str(),
                        "reset_at": reset_at,
                        "reason": "known_limited",
                    }),
                )
                .await?;
                self.run_agent_thread_boxed(&thread_id, agent, permission, message.take())
                    .await
            }
            crate::fallback::FallbackDecision::Wait { reset_at } => {
                let local_policy = self.get_local_model_policy().await.unwrap_or_default();
                if thread.task_budget.is_unlimited() {
                    if let Ok(Some(target)) = self.best_ready_local_target(&local_policy).await {
                        let queued_id = self
                            .queue_known_limited_message(
                                &thread_id,
                                current,
                                permission,
                                message,
                                policy_envelope_id.as_deref(),
                            )
                            .await?;
                        self.start_thread_local_fallback(
                            &thread_id,
                            current,
                            target,
                            &local_policy,
                        )
                        .await;
                        return Ok(queued_id.unwrap_or(thread_id));
                    }
                }
                let queued_id = self
                    .queue_known_limited_message(
                        &thread_id,
                        current,
                        permission,
                        message,
                        policy_envelope_id.as_deref(),
                    )
                    .await?;
                thread.status = TaskStatus::WaitingForLimit;
                thread.limit_reset_at = reset_at;
                thread.handoff_state = "waiting_for_reset".to_string();
                let saved = am_db::repos::agent_thread::save(&self.db.pool, &thread).await?;
                self.events
                    .publish(AppEvent::AgentThreadUpdated(saved.clone()));
                self.activity(
                    saved.project_id,
                    None,
                    "thread.fallback_waiting",
                    json!({
                        "thread_id": thread_id,
                        "agent": current.as_str(),
                        "reset_at": reset_at,
                        "queue_id": queued_id,
                        "reason": "no_ready_fallback",
                    }),
                )
                .await?;
                Ok(queued_id.unwrap_or(thread_id))
            }
            crate::fallback::FallbackDecision::Disabled => {
                let queued_id = self
                    .queue_known_limited_message(
                        &thread_id,
                        current,
                        permission,
                        message,
                        policy_envelope_id.as_deref(),
                    )
                    .await?;
                thread.status = TaskStatus::WaitingForLimit;
                thread.limit_reset_at = reset_at;
                thread.handoff_state = "waiting_for_reset".to_string();
                let saved = am_db::repos::agent_thread::save(&self.db.pool, &thread).await?;
                self.events
                    .publish(AppEvent::AgentThreadUpdated(saved.clone()));
                self.activity(
                    saved.project_id,
                    None,
                    "thread.fallback_disabled",
                    json!({
                        "thread_id": thread_id,
                        "agent": current.as_str(),
                        "reset_at": reset_at,
                        "queue_id": queued_id,
                        "reason": "auto_switch_disabled",
                    }),
                )
                .await?;
                Ok(queued_id.unwrap_or(thread_id))
            }
        }
    }

    async fn queue_known_limited_message(
        &self,
        thread_id: &str,
        agent: AgentKind,
        permission: PermissionPolicy,
        message: &mut Option<PendingThreadMessage>,
        policy_envelope_id: Option<&str>,
    ) -> Result<Option<String>, CoreError> {
        let Some(waiting) = message.as_ref().filter(|m| !m.text.trim().is_empty()) else {
            return Ok(None);
        };
        let queued = self
            .queue_message(thread_id, agent, permission, waiting, policy_envelope_id)
            .await?;
        *message = None;
        Ok(Some(queued.id))
    }

    /// Continues a chat elsewhere after its account reached a limit or, with
    /// `refused`, was turned away by the provider. Returns the account that
    /// takes over, or `None` when the chat has to wait.
    async fn start_thread_fallback(
        &self,
        thread_id: &str,
        current: AgentKind,
        current_account_id: Option<&str>,
        reset_at: Option<chrono::DateTime<chrono::Utc>>,
        refused: Option<am_proto::AccountProblemKind>,
    ) -> Option<NextAccount> {
        // An editor has an explicit per-chat rotation choice. Non-interactive
        // jobs retain the existing policy and task identity.
        let Ok(Some(mut thread)) = am_db::repos::agent_thread::get(&self.db.pool, thread_id).await
        else {
            return None;
        };
        let pinned = thread.pinned_account_id.as_deref();
        let current_account_id = current_account_id.or(pinned);
        if thread.handoff_state == "continued" {
            return None;
        }
        if thread.rotate_accounts == Some(true) {
            let reason = refused.map_or("limit", |kind| kind.as_str());
            match self
                .continue_on_next_account(&thread, current, current_account_id, reason)
                .await
            {
                Ok(Some((next, _))) => return Some(next),
                Ok(None) => {}
                Err(err) => tracing::warn!(thread_id, %err, "could not transfer chat"),
            }
        }
        if thread.rotate_accounts.is_some()
            || pinned.is_some()
            || self.provider_accounts_configured().await
        {
            let auto_switch = thread.rotate_accounts.is_none()
                && pinned.is_none()
                && self
                    .get_limit_policy()
                    .await
                    .map(|p| p.auto_switch)
                    .unwrap_or(true);
            if auto_switch {
                if let Ok(Some(next)) = self.next_ready_provider_account(current_account_id).await {
                    let taking_over = NextAccount {
                        account_id: next.id.clone(),
                        name: next.name.clone(),
                        agent: next.agent,
                    };
                    self.start_thread_account_fallback(
                        thread_id,
                        current,
                        current_account_id,
                        next,
                        refused,
                    )
                    .await;
                    return Some(taking_over);
                }
            }
            // Without automatic switching the session waits for its own
            // account; otherwise for whichever account resets first.
            let own_reset = match current_account_id {
                Some(id) => am_db::repos::provider_account::get(&self.db.pool, id)
                    .await
                    .ok()
                    .flatten()
                    .and_then(|state| state.reset_at),
                None => None,
            };
            let reset_at = if auto_switch || thread.rotate_accounts == Some(true) {
                self.earliest_provider_account_reset()
                    .await
                    .ok()
                    .flatten()
                    .or(reset_at)
            } else {
                own_reset.or(reset_at)
            };
            thread.status = TaskStatus::WaitingForLimit;
            thread.limit_reset_at = reset_at;
            thread.handoff_state = if refused.is_some() && reset_at.is_none() {
                // No reset brings this account back, only the user can.
                "waiting_for_sign_in".into()
            } else if auto_switch || thread.rotate_accounts == Some(true) {
                "waiting_for_account".into()
            } else {
                "waiting_for_reset".into()
            };
            if let Ok(saved) = am_db::repos::agent_thread::save(&self.db.pool, &thread).await {
                self.events.publish(AppEvent::AgentThreadUpdated(saved));
            }
            return None;
        }
        let Ok(decision) = self.fallback_decision(current, reset_at).await else {
            return None;
        };
        match decision {
            crate::fallback::FallbackDecision::Switch { agent, switch_back } => {
                let Ok(Some(mut thread)) =
                    am_db::repos::agent_thread::get(&self.db.pool, thread_id).await
                else {
                    return None;
                };
                if thread.original_agent.is_none() {
                    thread.original_agent = Some(current);
                    thread.original_model = thread.model.clone();
                    thread.original_reasoning = thread.reasoning.clone();
                    thread.original_local_provider = thread.local_provider;
                    thread.original_local_base_url = thread.local_base_url.clone();
                }
                thread.fallback_agent = Some(agent);
                thread.active_agent = Some(agent);
                // Drop a model that belongs to the previous agent so the fallback
                // agent runs (and is shown) with a compatible model instead of an
                // incompatible id like `gpt-5.5` on Claude. None lets the CLI pick
                // its own default; switch-back restores the original model.
                let compatible_model = thread
                    .model
                    .clone()
                    .filter(|m| model_compatible_with_agent(agent, m));
                let (profile_model, profile_reasoning) = self.agent_target_profile(agent).await;
                let next_model = profile_model.or(compatible_model);
                thread.model = next_model.clone();
                thread.fallback_model = next_model;
                thread.reasoning = profile_reasoning.clone();
                thread.fallback_reasoning = profile_reasoning;
                thread.local_provider = None;
                thread.local_base_url = None;
                thread.execution_backend =
                    fallback_backend_for_agent(agent, thread.execution_backend);
                thread.status = TaskStatus::Queued;
                thread.switch_back = switch_back;
                thread.limit_reset_at = reset_at;
                thread.handoff_state = "fallback_active".to_string();
                let permission = parse_permission(&thread.permission);
                if let Ok(saved) = am_db::repos::agent_thread::save(&self.db.pool, &thread).await {
                    self.events
                        .publish(AppEvent::AgentThreadUpdated(saved.clone()));
                    let _ = self
                        .activity(
                            saved.project_id.clone(),
                            None,
                            "thread.fallback_started",
                            json!({
                                "thread_id": thread_id,
                                "from": current.as_str(),
                                "to": agent.as_str(),
                            }),
                        )
                        .await;
                }
                let core = self.clone();
                let tid = thread_id.to_string();
                tokio::spawn(async move {
                    let _ = core
                        .run_agent_thread_boxed(&tid, agent, permission, None)
                        .await;
                });
            }
            crate::fallback::FallbackDecision::Wait { reset_at } => {
                let local_policy = self.get_local_model_policy().await.unwrap_or_default();
                if let Ok(Some(target)) = self.best_ready_local_target(&local_policy).await {
                    self.start_thread_local_fallback(thread_id, current, target, &local_policy)
                        .await;
                    return None;
                }
                if let Ok(Some(mut thread)) =
                    am_db::repos::agent_thread::get(&self.db.pool, thread_id).await
                {
                    thread.status = TaskStatus::WaitingForLimit;
                    thread.limit_reset_at = reset_at;
                    thread.handoff_state = "waiting_for_reset".to_string();
                    if let Ok(saved) =
                        am_db::repos::agent_thread::save(&self.db.pool, &thread).await
                    {
                        self.events
                            .publish(AppEvent::AgentThreadUpdated(saved.clone()));
                        let _ = self
                            .activity(
                                saved.project_id,
                                None,
                                "thread.fallback_waiting",
                                json!({
                                    "thread_id": thread_id,
                                    "agent": current.as_str(),
                                    "reset_at": reset_at,
                                    "reason": "no_ready_fallback",
                                }),
                            )
                            .await;
                    }
                }
            }
            crate::fallback::FallbackDecision::Disabled => {
                if let Ok(Some(thread)) =
                    am_db::repos::agent_thread::get(&self.db.pool, thread_id).await
                {
                    let _ = self
                        .activity(
                            thread.project_id,
                            None,
                            "thread.fallback_disabled",
                            json!({
                                "thread_id": thread_id,
                                "agent": current.as_str(),
                                "reset_at": reset_at,
                                "reason": "auto_switch_disabled",
                            }),
                        )
                        .await;
                }
            }
        }
        None
    }

    async fn start_thread_account_fallback(
        &self,
        thread_id: &str,
        current: AgentKind,
        current_account_id: Option<&str>,
        next: crate::provider_accounts::AccountRuntime,
        refused: Option<am_proto::AccountProblemKind>,
    ) {
        let Ok(Some(mut thread)) = am_db::repos::agent_thread::get(&self.db.pool, thread_id).await
        else {
            return;
        };
        let from = match current_account_id {
            Some(id) => self.provider_account_name(id).await,
            None => None,
        };
        let profile = self.agent_target_profile(next.agent).await;
        move_thread_to_agent(&mut thread, current, next.agent, profile);
        thread.status = TaskStatus::Queued;
        thread.handoff_state = "account_fallback_active".into();
        thread.limit_reset_at = None;
        let permission = parse_permission(&thread.permission);
        if let Ok(saved) = am_db::repos::agent_thread::save(&self.db.pool, &thread).await {
            self.events
                .publish(AppEvent::AgentThreadUpdated(saved.clone()));
            let _ = self
                .activity(
                    saved.project_id,
                    None,
                    "thread.account_switched",
                    json!({
                        "thread_id": thread_id,
                        "from_agent": current.as_str(),
                        "to_agent": next.agent.as_str(),
                        "account_id": next.id,
                        "from_name": from,
                        "to_name": next.name,
                        "reason": refused.map_or("limit", |kind| kind.as_str()),
                    }),
                )
                .await;
            let core = self.clone();
            let id = thread_id.to_string();
            tokio::spawn(async move {
                let _ = core
                    .run_agent_thread_boxed(&id, next.agent, permission, None)
                    .await;
            });
        }
    }

    async fn handle_thread_network_loss(&self, thread_id: &str, current: AgentKind) {
        let policy = self.get_local_model_policy().await.unwrap_or_default();
        if policy.offline_grace_secs > 0 {
            tokio::time::sleep(std::time::Duration::from_secs(policy.offline_grace_secs)).await;
        }
        // The user may have stopped the chat or gone on in the meantime. After
        // several losses in a row, the scheduler waits before the next try.
        let waits_for_network = am_db::repos::agent_thread::get(&self.db.pool, thread_id)
            .await
            .ok()
            .flatten()
            .is_some_and(|thread| thread.status == TaskStatus::WaitingForNetwork);
        if !waits_for_network || self.retries.waits(thread_id) {
            return;
        }

        if policy.auto_resume_cloud {
            match self.cloud_connectivity_stable(&policy).await {
                Ok(true) => {
                    self.resume_thread_cloud_after_network(thread_id, current, "network.restored")
                        .await;
                    return;
                }
                Ok(false) => {}
                Err(err) => {
                    let _ = self
                        .activity(
                            None,
                            None,
                            "thread.network_probe_failed",
                            json!({ "thread_id": thread_id, "error": err.to_string() }),
                        )
                        .await;
                }
            }
        }

        if policy.use_local_fallback {
            match self.best_ready_local_target(&policy).await {
                Ok(Some(target)) => {
                    self.start_thread_local_fallback(thread_id, current, target, &policy)
                        .await;
                }
                Ok(None) => {
                    let _ = self
                        .activity(
                            None,
                            None,
                            "thread.network_waiting",
                            json!({ "thread_id": thread_id, "agent": current.as_str() }),
                        )
                        .await;
                }
                Err(err) => {
                    let _ = self
                        .activity(
                            None,
                            None,
                            "thread.local_fallback_failed",
                            json!({ "thread_id": thread_id, "error": err.to_string() }),
                        )
                        .await;
                }
            }
        }
    }

    pub(crate) async fn start_thread_local_fallback(
        &self,
        thread_id: &str,
        current: AgentKind,
        target: am_proto::LocalModelTarget,
        policy: &am_proto::LocalModelPolicy,
    ) {
        let Ok(Some(mut thread)) = am_db::repos::agent_thread::get(&self.db.pool, thread_id).await
        else {
            return;
        };
        if self.sessions.is_active(thread_id).await {
            thread.switch_back_pending = true;
            let _ = am_db::repos::agent_thread::save(&self.db.pool, &thread).await;
            return;
        }

        if thread.original_agent.is_none() {
            thread.original_agent = Some(current);
            thread.original_model = thread.model.clone();
            thread.original_reasoning = thread.reasoning.clone();
            thread.original_local_provider = thread.local_provider;
            thread.original_local_base_url = thread.local_base_url.clone();
        }
        let target_provider = target.provider;
        let target_model = target.model.clone();
        let target_base_url = target.base_url.clone();
        let runtime_probe = am_agents::LocalModelRuntime {
            provider: target_provider,
            model: target_model.clone(),
            base_url: target_base_url.clone(),
            api_token: None,
        };
        let backend_adjusted = thread.execution_backend == ExecutionBackend::DockerSandbox
            && local_model_uses_container_localhost(&runtime_probe);
        if backend_adjusted {
            thread.execution_backend = ExecutionBackend::Host;
        }
        thread.fallback_agent = Some(AgentKind::Codex);
        thread.fallback_model = Some(target_model.clone());
        thread.fallback_reasoning = None;
        thread.fallback_local_provider = Some(target_provider);
        thread.fallback_local_base_url = target_base_url.clone();
        thread.active_agent = Some(AgentKind::Codex);
        thread.model = Some(target_model);
        thread.reasoning = None;
        thread.local_provider = Some(target_provider);
        thread.local_base_url = target_base_url;
        thread.status = TaskStatus::Queued;
        thread.switch_back = policy.switch_back_to_cloud;
        thread.switch_back_pending = false;
        thread.handoff_state = "local_fallback_active".to_string();
        let permission = parse_permission(&thread.permission);

        if let Ok(saved) = am_db::repos::agent_thread::save(&self.db.pool, &thread).await {
            self.events
                .publish(AppEvent::AgentThreadUpdated(saved.clone()));
            let _ = self
                .activity(
                    saved.project_id.clone(),
                    None,
                    "thread.local_fallback_started",
                    json!({
                        "thread_id": thread_id,
                        "from": current.as_str(),
                        "to": AgentKind::Codex.as_str(),
                        "provider": saved.local_provider.map(|provider| provider.as_str()),
                        "model": saved.model,
                        "backend_adjusted": backend_adjusted,
                    }),
                )
                .await;
        }

        let core = self.clone();
        let tid = thread_id.to_string();
        tokio::spawn(async move {
            let _ = core
                .run_agent_thread_boxed(&tid, AgentKind::Codex, permission, None)
                .await;
        });
    }

    pub(crate) async fn resume_thread_cloud_after_network(
        &self,
        thread_id: &str,
        current: AgentKind,
        activity_kind: &str,
    ) {
        let Ok(Some(mut thread)) = am_db::repos::agent_thread::get(&self.db.pool, thread_id).await
        else {
            return;
        };
        if self.sessions.is_active(thread_id).await {
            thread.switch_back_pending = true;
            if let Ok(saved) = am_db::repos::agent_thread::save(&self.db.pool, &thread).await {
                self.events.publish(AppEvent::AgentThreadUpdated(saved));
            }
            return;
        }

        let had_original = thread.original_agent.is_some();
        let agent = thread.original_agent.unwrap_or(current);
        thread.active_agent = Some(agent);
        if had_original {
            thread.model = thread.original_model.clone();
            thread.reasoning = thread.original_reasoning.clone();
            thread.local_provider = thread.original_local_provider;
            thread.local_base_url = thread.original_local_base_url.clone();
        }
        thread.fallback_agent = None;
        thread.fallback_model = None;
        thread.fallback_reasoning = None;
        thread.fallback_local_provider = None;
        thread.fallback_local_base_url = None;
        thread.original_agent = None;
        thread.original_model = None;
        thread.original_reasoning = None;
        thread.original_local_provider = None;
        thread.original_local_base_url = None;
        thread.switch_back_pending = false;
        thread.status = TaskStatus::Queued;
        thread.handoff_state = "network_restored".to_string();
        let permission = parse_permission(&thread.permission);

        if let Ok(saved) = am_db::repos::agent_thread::save(&self.db.pool, &thread).await {
            self.events
                .publish(AppEvent::AgentThreadUpdated(saved.clone()));
            let _ = self
                .activity(
                    saved.project_id.clone(),
                    None,
                    activity_kind,
                    json!({ "thread_id": thread_id, "agent": agent.as_str() }),
                )
                .await;
        }

        let core = self.clone();
        let tid = thread_id.to_string();
        tokio::spawn(async move {
            let _ = core
                .run_agent_thread_boxed(&tid, agent, permission, None)
                .await;
        });
    }

    async fn maybe_mark_thread_switchback_ready(&self, thread_id: &str) {
        let Ok(Some(mut thread)) = am_db::repos::agent_thread::get(&self.db.pool, thread_id).await
        else {
            return;
        };
        let Some(original) = thread.original_agent else {
            return;
        };
        if !thread.switch_back {
            return;
        }
        if thread.rotate_accounts.is_some() {
            return;
        }
        if self.provider_accounts_configured().await {
            let original_ready = self
                .provider_account_statuses()
                .await
                .map(|statuses| {
                    statuses.into_iter().any(|status| {
                        status.account.agent == original
                            && status.in_rotation()
                            && status.authenticated
                            && status.availability != AvailabilityState::Limited
                    })
                })
                .unwrap_or(false);
            if !original_ready {
                thread.switch_back_pending = true;
                if let Ok(saved) = am_db::repos::agent_thread::save(&self.db.pool, &thread).await {
                    self.events.publish(AppEvent::AgentThreadUpdated(saved));
                }
                return;
            }
        }
        if thread.fallback_local_provider.is_some() {
            let policy = self.get_local_model_policy().await.unwrap_or_default();
            if !policy.switch_back_to_cloud {
                return;
            }
            match self.cloud_connectivity_stable(&policy).await {
                Ok(true) => {
                    self.resume_thread_cloud_after_network(
                        thread_id,
                        original,
                        "thread.local_switchback_started",
                    )
                    .await;
                }
                Ok(false) => {
                    thread.switch_back_pending = true;
                    thread.status = TaskStatus::WaitingForNetwork;
                    thread.handoff_state = "local_fallback_waiting_for_cloud".to_string();
                    if let Ok(saved) =
                        am_db::repos::agent_thread::save(&self.db.pool, &thread).await
                    {
                        self.events.publish(AppEvent::AgentThreadUpdated(saved));
                    }
                }
                Err(_) => {}
            }
            return;
        }
        if thread
            .limit_reset_at
            .is_some_and(|reset_at| reset_at > chrono::Utc::now())
        {
            return;
        }
        let project_id = thread.project_id.clone();
        let from = thread.fallback_agent.or(thread.active_agent);
        let _ = self
            .activity(
                project_id.clone(),
                None,
                "thread.switchback_started",
                json!({
                    "thread_id": thread_id,
                    "from": from.map(|agent| agent.as_str()),
                    "to": original.as_str(),
                }),
            )
            .await;
        thread.active_agent = Some(original);
        thread.fallback_agent = None;
        thread.model = thread.original_model.clone();
        thread.reasoning = thread.original_reasoning.clone();
        thread.local_provider = thread.original_local_provider;
        thread.local_base_url = thread.original_local_base_url.clone();
        thread.original_agent = None;
        thread.original_model = None;
        thread.original_reasoning = None;
        thread.original_local_provider = None;
        thread.original_local_base_url = None;
        thread.fallback_model = None;
        thread.fallback_reasoning = None;
        thread.fallback_local_provider = None;
        thread.fallback_local_base_url = None;
        thread.switch_back_pending = false;
        thread.limit_reset_at = None;
        thread.handoff_state = "resolved".to_string();
        if let Ok(saved) = am_db::repos::agent_thread::save(&self.db.pool, &thread).await {
            self.events.publish(AppEvent::AgentThreadUpdated(saved));
            let _ = self
                .activity(
                    project_id,
                    None,
                    "thread.switchback_completed",
                    json!({
                        "thread_id": thread_id,
                        "agent": original.as_str(),
                    }),
                )
                .await;
        }
    }

    async fn latest_thread_session_ref(
        &self,
        thread_id: &str,
        agent: AgentKind,
        target_hash: &str,
        legacy_target_hash: &str,
    ) -> Result<Option<SessionRef>, CoreError> {
        let turns = am_db::repos::agent_turn::list_for_thread(&self.db.pool, thread_id).await?;
        // An older matching session is stale if a different account or model
        // has worked on this chat since. Start fresh with the latest checkpoint.
        Ok(turns.into_iter().next_back().and_then(|turn| {
            let target_matches =
                target_hash_matches(turn.target_hash.as_deref(), target_hash, legacy_target_hash);
            if turn.agent_kind == agent && target_matches {
                turn.agent_session_id.map(|agent_session_id| SessionRef {
                    require_resume: false,
                    agent_session_id,
                    fallback_context: None,
                })
            } else {
                None
            }
        }))
    }

    async fn thread_execution_backend(
        &self,
        thread: &AgentThread,
        requested: Option<ExecutionBackend>,
    ) -> Result<ExecutionBackend, CoreError> {
        if let Some(requested) = requested {
            return Ok(requested);
        }
        let links =
            am_db::repos::agent_thread_repo::list_for_thread(&self.db.pool, &thread.id).await?;
        if links.iter().any(|link| link.worktree_path.is_some()) {
            return Ok(thread.execution_backend);
        }
        Ok(thread.execution_backend)
    }

    /// A single local chat can use its folder directly. Only Git checkouts
    /// have a branch and base revision to record for change review.
    async fn direct_thread_folder(
        &self,
        link: &am_proto::AgentThreadRepo,
        path: &Path,
        permission: PermissionPolicy,
    ) -> Result<Option<ThreadWorkspace>, CoreError> {
        if !path.is_dir() {
            return Err(CoreError::Other(format!(
                "Working folder is unavailable: {}",
                path.display()
            )));
        }
        let already_direct = link.workspace_backend == ExecutionBackend::Host
            && link
                .worktree_path
                .as_deref()
                .is_some_and(|p| same_path(Path::new(p), path));
        let folder = ThreadWorkspace {
            path: path.to_owned(),
            uses_visible_repo: true,
        };
        if already_direct && link.base_ref.is_some() && path.join(".git").exists() {
            return Ok(Some(folder));
        }

        // Recheck the directory on launch. A saved folder may have gained its
        // first commit or lost its Git metadata since it was connected.
        let selected = path.to_owned();
        let checkout = tokio::task::spawn_blocking(move || am_vcs::local_checkout(&selected))
            .await
            .map_err(|e| CoreError::Other(e.to_string()))?;
        if already_direct && checkout.is_none() && link.base_ref.is_none() {
            return Ok(Some(folder));
        }
        // Keep read-only Git sessions isolated. A folder without a revision
        // runs in place with the provider's read-only policy.
        if !already_direct && permission == PermissionPolicy::ReadOnly && checkout.is_some() {
            return Ok(None);
        }
        let (branch, base_ref) = checkout.unzip();
        am_db::repos::agent_thread_repo::upsert(
            &self.db.pool,
            &link.thread_id,
            &link.repo_id,
            Some(&path.to_string_lossy()),
            branch.as_deref(),
            base_ref.as_deref(),
            ExecutionBackend::Host,
        )
        .await?;
        Ok(Some(folder))
    }

    async fn ensure_thread_workspace(
        &self,
        thread: &AgentThread,
        backend: ExecutionBackend,
        permission: PermissionPolicy,
    ) -> Result<ThreadWorkspace, CoreError> {
        let links =
            am_db::repos::agent_thread_repo::list_for_thread(&self.db.pool, &thread.id).await?;
        let single_local = links.len() == 1
            && backend == ExecutionBackend::Host
            && !thread.force_managed_workspace;
        let mut managed = Vec::with_capacity(links.len());
        for link in links {
            let repo = am_db::repos::repo::get(&self.db.pool, &link.repo_id)
                .await?
                .ok_or(CoreError::NotFound)?;
            let path = PathBuf::from(
                repo.local_path
                    .as_deref()
                    .ok_or_else(|| CoreError::Other("folder has no local path".into()))?,
            );
            if single_local {
                if let Some(folder) = self.direct_thread_folder(&link, &path, permission).await? {
                    return Ok(folder);
                }
            } else if repo.is_plain_folder() {
                return Err(CoreError::Other(
                    "Choose one local folder for this chat. Managed worktrees require Git repositories with a commit.".into(),
                ));
            }
            managed.push((link, path));
        }
        // An older sandbox thread may contain unsaved work in its clone
        // workspace. Continue on the host in that same directory.
        let legacy_workspace = (backend == ExecutionBackend::Host)
            .then(|| {
                self.thread_workspace_path(thread.workspace_id(), ExecutionBackend::DockerSandbox)
            })
            .filter(|path| path.exists());
        let workspace = legacy_workspace
            .unwrap_or_else(|| self.thread_workspace_path(thread.workspace_id(), backend));
        tokio::fs::create_dir_all(&workspace)
            .await
            .map_err(|e| CoreError::Other(e.to_string()))?;
        for (link, repo_path) in managed {
            let worktree = workspace.join(safe_repo_dir(&link.repo_name, &link.repo_id));
            if link.worktree_path.as_ref().is_some_and(|path| {
                (link.workspace_backend == backend
                    || (backend == ExecutionBackend::Host
                        && link.workspace_backend == ExecutionBackend::DockerSandbox))
                    && Path::new(path).exists()
                    && same_path(Path::new(path), &worktree)
            }) {
                continue;
            }
            let short_thread = thread.id.split('-').next().unwrap_or("thread");
            let short_repo = link.repo_id.split('-').next().unwrap_or("repo");
            let branch = format!("am/thread-{short_thread}-{short_repo}");

            let worktree_for_blocking = worktree.clone();
            let branch_for_blocking = branch.clone();
            let base_ref =
                tokio::task::spawn_blocking(move || -> Result<String, am_vcs::VcsError> {
                    let base = am_vcs::head_sha(&repo_path)?;
                    match backend {
                        // Cloud legs checkpoint from and reclaim into the
                        // host worktree, so they share its workspace shape.
                        ExecutionBackend::Host | ExecutionBackend::Cloud => {
                            am_vcs::create_worktree(
                                &repo_path,
                                &worktree_for_blocking,
                                &branch_for_blocking,
                                &base,
                            )?;
                        }
                        ExecutionBackend::DockerSandbox => {
                            am_vcs::create_clone_workspace(
                                &repo_path,
                                &worktree_for_blocking,
                                &branch_for_blocking,
                                &base,
                            )?;
                        }
                    }
                    Ok(base)
                })
                .await
                .map_err(|e| CoreError::Other(e.to_string()))?
                .map_err(|e| CoreError::Other(e.to_string()))?;

            am_db::repos::agent_thread_repo::upsert(
                &self.db.pool,
                &thread.id,
                &link.repo_id,
                Some(&worktree.to_string_lossy()),
                Some(&branch),
                Some(&base_ref),
                backend,
            )
            .await?;
        }

        Ok(ThreadWorkspace {
            path: workspace,
            uses_visible_repo: false,
        })
    }

    pub(crate) fn thread_workspace_path(
        &self,
        thread_id: &str,
        backend: ExecutionBackend,
    ) -> PathBuf {
        match backend {
            ExecutionBackend::Host | ExecutionBackend::Cloud => {
                self.data_dir.join("workbench").join(thread_id)
            }
            ExecutionBackend::DockerSandbox => self
                .data_dir
                .join("sandbox-workspaces")
                .join("workbench")
                .join(thread_id),
        }
    }

    pub(crate) async fn render_thread_context_files(
        &self,
        thread: &AgentThread,
        workspace: &Path,
    ) -> Result<(), CoreError> {
        let repos =
            am_db::repos::agent_thread_repo::list_for_thread(&self.db.pool, &thread.id).await?;
        let block = render_thread_context(thread, &repos);
        if !self.is_visible_repo_path(&repos, workspace).await? {
            for file in [THREAD_CONTEXT_FILE, CLAUDE_FILE, AGENTS_FILE] {
                write_thread_context(&workspace.join(file), &block, file == THREAD_CONTEXT_FILE)
                    .await?;
            }
        }
        for repo in repos {
            if let Some(path) = repo.worktree_path.as_deref() {
                let path = PathBuf::from(path);
                if path.exists()
                    && !self
                        .is_visible_repo_path(std::slice::from_ref(&repo), &path)
                        .await?
                {
                    for file in [CLAUDE_FILE, AGENTS_FILE] {
                        write_thread_context(&path.join(file),
                            "# Infinite AI Workflow Session Context\n\nUse the session context supplied by the parent workspace instructions. The recovery copy is ../TASK_CONTEXT.md; read it only if that context is missing.\n", false).await?;
                    }
                }
            }
        }
        Ok(())
    }

    async fn is_visible_repo_path(
        &self,
        repos: &[am_proto::AgentThreadRepo],
        path: &Path,
    ) -> Result<bool, CoreError> {
        for link in repos {
            let Some(repo) = am_db::repos::repo::get(&self.db.pool, &link.repo_id).await? else {
                continue;
            };
            if let Some(local_path) = repo.local_path {
                if same_path(path, Path::new(&local_path)) {
                    return Ok(true);
                }
            }
        }
        Ok(false)
    }

    async fn apply_thread_handoff(
        &self,
        thread_id: &str,
        turn_id: &str,
        agent: AgentKind,
        status: SessionStatus,
    ) -> Result<bool, CoreError> {
        let Some(mut thread) = am_db::repos::agent_thread::get(&self.db.pool, thread_id).await?
        else {
            return Ok(false);
        };
        let events =
            am_db::repos::agent_thread_message::checkpoint_events(&self.db.pool, turn_id).await?;
        let made_progress = checkpoint::work_started(agent, &events);
        if status == SessionStatus::Completed {
            thread.active_request_id = None;
        }
        // An outage across several accounts must not push useful work out of
        // the summary or replace the last actionable checkpoint with an error.
        if made_progress || thread.progress.is_empty() || status == SessionStatus::Completed {
            checkpoint::record_work(&mut thread, agent, status, &events);
        }
        let workspace = self.thread_workspace_path(thread.workspace_id(), thread.execution_backend);
        let thread = am_db::repos::agent_thread::save(&self.db.pool, &thread).await?;
        let _ = self.render_thread_context_files(&thread, &workspace).await;
        let _ = self
            .activity(
                thread.project_id.clone(),
                None,
                "thread.context_handoff",
                json!({
                    "thread_id": thread_id,
                    "turn_id": turn_id,
                    "agent": agent.as_str(),
                    "status": status,
                }),
            )
            .await;
        Ok(made_progress && thread.active_request_id.is_some())
    }
}

/// Codex may run tools under a different Windows sandbox identity. Git then
/// rejects the app-owned worktree as "dubious ownership". Trust only the
/// managed worktrees for this provider process and its child tools.
fn add_managed_git_safe_directories(
    env: &mut Vec<(String, String)>,
    paths: &[PathBuf],
) -> Result<(), CoreError> {
    if paths.is_empty() {
        return Ok(());
    }
    let inherited = env
        .iter()
        .rev()
        .find(|(key, _)| key == "GIT_CONFIG_COUNT")
        .map(|(_, value)| value.clone())
        .or_else(|| std::env::var("GIT_CONFIG_COUNT").ok());
    let start = inherited
        .as_deref()
        .unwrap_or("0")
        .parse::<usize>()
        .map_err(|_| CoreError::Other("Invalid inherited GIT_CONFIG_COUNT".into()))?;
    let count = start
        .checked_add(paths.len())
        .filter(|count| *count <= 256)
        .ok_or_else(|| CoreError::Other("Too many Git config entries".into()))?;
    for (offset, path) in paths.iter().enumerate() {
        let index = start + offset;
        env.push((format!("GIT_CONFIG_KEY_{index}"), "safe.directory".into()));
        env.push((format!("GIT_CONFIG_VALUE_{index}"), git_safe_path(path)));
    }
    env.push(("GIT_CONFIG_COUNT".into(), count.to_string()));
    Ok(())
}

fn git_safe_path(path: &Path) -> String {
    let raw = path.to_string_lossy();
    if let Some(rest) = raw.strip_prefix(r"\\?\UNC\") {
        format!(r"\\{rest}").replace('\\', "/")
    } else {
        raw.strip_prefix(r"\\?\").unwrap_or(&raw).replace('\\', "/")
    }
}

pub(crate) fn permission_to_string(permission: PermissionPolicy) -> String {
    match permission {
        PermissionPolicy::ReadOnly => "read_only",
        PermissionPolicy::WorkspaceWrite => "workspace_write",
        PermissionPolicy::Ask => "ask",
        PermissionPolicy::Autonomous => "autonomous",
    }
    .to_string()
}

pub(crate) fn parse_permission(value: &str) -> PermissionPolicy {
    match value {
        "read_only" => PermissionPolicy::ReadOnly,
        "ask" => PermissionPolicy::Ask,
        "autonomous" => PermissionPolicy::Autonomous,
        _ => PermissionPolicy::WorkspaceWrite,
    }
}

/// Whether a stored model id can be used by `agent`. A blank model means "use
/// the CLI default" and is always compatible. Mirrors the frontend's
/// `modelCompatibleWithAgent` so an auto-switch doesn't carry over an
/// incompatible model id (e.g. a `gpt-*` model onto Claude).
fn model_compatible_with_agent(agent: AgentKind, model: &str) -> bool {
    let model = model.trim().to_lowercase();
    if model.is_empty() {
        return true;
    }
    match agent {
        AgentKind::Codex => !is_claude_model(&model),
        AgentKind::ClaudeCode => !is_codex_model(&model),
        _ => true,
    }
}

/// Lets another account continue a chat. The same provider keeps the model the
/// user chose. The provider the chat began with gets its own choice back, and
/// any other one starts with its profile: it does not know the current model.
pub(crate) fn move_thread_to_agent(
    thread: &mut AgentThread,
    current: AgentKind,
    next: AgentKind,
    (model, reasoning): (Option<String>, Option<String>),
) {
    thread.active_agent = Some(next);
    if next == current {
        return;
    }
    if thread.original_agent == Some(next) {
        thread.model = thread.original_model.take();
        thread.reasoning = thread.original_reasoning.take();
        thread.original_agent = None;
        thread.fallback_agent = None;
        thread.fallback_model = None;
        thread.fallback_reasoning = None;
        thread.switch_back_pending = false;
    } else {
        if thread.original_agent.is_none() {
            thread.original_agent = Some(current);
            thread.original_model = thread.model.clone();
            thread.original_reasoning = thread.reasoning.clone();
        }
        thread.fallback_agent = Some(next);
        thread.model = model.clone();
        thread.fallback_model = model;
        thread.reasoning = reasoning.clone();
        thread.fallback_reasoning = reasoning;
    }
    thread.execution_backend = fallback_backend_for_agent(next, thread.execution_backend);
}

fn fallback_backend_for_agent(agent: AgentKind, backend: ExecutionBackend) -> ExecutionBackend {
    if backend == ExecutionBackend::DockerSandbox && agent != AgentKind::Codex {
        ExecutionBackend::Host
    } else {
        backend
    }
}

fn local_model_uses_container_localhost(local: &am_agents::LocalModelRuntime) -> bool {
    let base = local
        .base_url
        .as_deref()
        .unwrap_or_else(|| local.provider.default_base_url())
        .trim()
        .to_ascii_lowercase();
    base.contains("://127.")
        || base.contains("://localhost")
        || base.contains("://0.0.0.0")
        || base.starts_with("127.")
        || base.starts_with("localhost")
}

fn is_claude_model(model: &str) -> bool {
    matches!(model, "opus" | "sonnet" | "haiku" | "fable") || model.starts_with("claude-")
}

fn is_codex_model(model: &str) -> bool {
    model.contains("gpt-") || matches!(model.as_bytes(), [b'o', b'1'..=b'9', ..])
}

fn safe_repo_dir(name: &str, id: &str) -> String {
    let mut s = name
        .chars()
        .map(|ch| {
            if ch.is_ascii_alphanumeric() || ch == '-' || ch == '_' {
                ch
            } else {
                '-'
            }
        })
        .collect::<String>();
    while s.contains("--") {
        s = s.replace("--", "-");
    }
    let s = s.trim_matches('-');
    let prefix = if s.is_empty() { "repo" } else { s };
    format!("{}-{}", prefix, id.split('-').next().unwrap_or("repo"))
}

fn same_path(a: &Path, b: &Path) -> bool {
    let a = a.canonicalize().unwrap_or_else(|_| a.to_path_buf());
    let b = b.canonicalize().unwrap_or_else(|_| b.to_path_buf());
    a == b
}

// Visible repositories show outstanding edits, not the history since a chat began.
// Managed task worktrees continue to compare against their task base until applied.
fn direct_repo_diff_with_excludes(
    repo: &Path,
    max_bytes: usize,
    exclude_paths: &[&str],
) -> Result<TaskDiff, CoreError> {
    if !repo.exists() {
        return Ok(TaskDiff::default());
    }

    let base_sha = am_vcs::head_sha(repo).map_err(|error| CoreError::Other(error.to_string()))?;
    let base_sha = base_sha.as_str();
    let name_status = git_read(
        repo,
        &git_diff_args(&["diff", "--name-status", base_sha], exclude_paths, false),
    )?;
    let numstat = git_read(
        repo,
        &git_diff_args(&["diff", "--numstat", base_sha], exclude_paths, false),
    )?;
    let mut patch = git_read(
        repo,
        &git_diff_args(
            &["diff", "--binary", "--full-index", base_sha],
            exclude_paths,
            false,
        ),
    )?;
    let mut files = merge_file_changes(&name_status, &numstat);
    let untracked = git_read(
        repo,
        &git_diff_args(
            &["ls-files", "--others", "--exclude-standard", "-z"],
            exclude_paths,
            true,
        ),
    )
    .unwrap_or_default();
    for path in untracked.split('\0').filter(|path| !path.is_empty()) {
        if files.iter().any(|file| file.path == path) {
            continue;
        }
        let stat = git_untracked_diff(repo, path, true)?;
        let (additions, deletions, _) = parse_numstat(&stat).into_iter().next().unwrap_or_default();
        files.push(FileChange {
            path: path.to_string(),
            status: "untracked".to_string(),
            additions,
            deletions,
        });
        if patch.len() < max_bytes {
            patch.push_str(&git_untracked_diff(repo, path, false)?);
        }
    }
    if patch.len() > max_bytes {
        let mut end = max_bytes;
        while !patch.is_char_boundary(end) {
            end -= 1;
        }
        patch.truncate(end);
        patch.push_str("\n[diff truncated]\n");
    }

    Ok(TaskDiff {
        files,
        patch,
        repo_id: None,
        repo_name: None,
        remote_url: None,
        branch: git_read_static(repo, &["symbolic-ref", "--quiet", "--short", "HEAD"])
            .ok()
            .filter(|value| !value.trim().is_empty()),
        base_ref: Some(base_sha.to_string()),
        head_ref: am_vcs::head_sha(repo).ok(),
        worktree_path: Some(repo.to_string_lossy().to_string()),
    })
}

// git diff --no-index returns 1 for a successful comparison with differences.
// This is read-only: unlike intent-to-add, it never alters the user's index.
fn git_untracked_diff(repo: &Path, path: &str, stats: bool) -> Result<String, CoreError> {
    let mut command = Command::new("git");
    command
        .arg("-C")
        .arg(repo)
        .args(["-c", "core.quotepath=false", "diff", "--no-index"]);
    if stats {
        command.arg("--numstat");
    } else {
        command.args(["--binary", "--full-index"]);
    }
    let output = am_proto::hide_console(&mut command)
        .args(["--", "/dev/null", path])
        .output()
        .map_err(|error| CoreError::Other(error.to_string()))?;
    if !matches!(output.status.code(), Some(0 | 1)) {
        return Err(CoreError::Other(
            String::from_utf8_lossy(&output.stderr).trim().to_string(),
        ));
    }
    Ok(String::from_utf8_lossy(&output.stdout).to_string())
}

fn git_diff_args(prefix: &[&str], exclude_paths: &[&str], include_pathspec: bool) -> Vec<String> {
    let mut args = prefix
        .iter()
        .map(|arg| (*arg).to_string())
        .collect::<Vec<_>>();
    if include_pathspec || !exclude_paths.is_empty() {
        args.push("--".to_string());
        args.push(".".to_string());
        args.extend(exclude_paths.iter().map(|path| format!(":(exclude){path}")));
    }
    args
}

fn git_read(repo: &Path, args: &[String]) -> Result<String, CoreError> {
    let output = am_proto::hide_console(&mut Command::new("git"))
        .arg("-C")
        .arg(repo)
        .args(args)
        .output()
        .map_err(|err| CoreError::Other(err.to_string()))?;
    if !output.status.success() {
        return Err(CoreError::Other(
            String::from_utf8_lossy(&output.stderr).trim().to_string(),
        ));
    }
    Ok(String::from_utf8_lossy(&output.stdout).to_string())
}

fn git_read_static(repo: &Path, args: &[&str]) -> Result<String, CoreError> {
    let owned = args
        .iter()
        .map(|arg| (*arg).to_string())
        .collect::<Vec<_>>();
    git_read(repo, &owned)
}

fn merge_file_changes(name_status: &str, numstat: &str) -> Vec<FileChange> {
    let stats = parse_numstat(numstat);
    name_status
        .lines()
        .filter_map(|line| {
            let parts = line.split('\t').collect::<Vec<_>>();
            let status = parts.first().copied()?;
            let path = parts.last()?.to_string();
            let letter = status.chars().next().unwrap_or('M');
            let (additions, deletions) = stats
                .iter()
                .find(|(_, _, p)| *p == path)
                .map(|(a, d, _)| (*a, *d))
                .unwrap_or((0, 0));
            Some(FileChange {
                path,
                status: file_status_label(letter).to_string(),
                additions,
                deletions,
            })
        })
        .collect()
}

fn parse_numstat(output: &str) -> Vec<(u32, u32, String)> {
    output
        .lines()
        .filter_map(|line| {
            let mut parts = line.split('\t');
            let additions = parts.next()?;
            let deletions = parts.next()?;
            let path = parts.next()?;
            let additions = additions.parse::<u32>().unwrap_or(0);
            let deletions = deletions.parse::<u32>().unwrap_or(0);
            Some((additions, deletions, path.to_string()))
        })
        .collect()
}

fn file_status_label(letter: char) -> &'static str {
    match letter {
        'A' => "added",
        'D' => "deleted",
        'R' => "renamed",
        'C' => "copied",
        _ => "modified",
    }
}

fn cleanup_managed_workspace(
    repo: &Path,
    worktree: &Path,
    branch: Option<&str>,
    backend: ExecutionBackend,
) -> Result<(), CoreError> {
    match backend {
        ExecutionBackend::Host | ExecutionBackend::Cloud => {
            am_vcs::remove_worktree(repo, worktree)
                .map_err(|err| CoreError::Other(err.to_string()))?;
            delete_managed_branch(repo, branch)?;
        }
        ExecutionBackend::DockerSandbox => {
            if worktree.exists() {
                std::fs::remove_dir_all(worktree).map_err(|err| {
                    CoreError::Other(format!(
                        "failed to remove managed workspace {}: {err}",
                        worktree.display()
                    ))
                })?;
            }
        }
    }
    Ok(())
}

fn delete_managed_branch(repo: &Path, branch: Option<&str>) -> Result<(), CoreError> {
    let Some(branch) = branch else {
        return Ok(());
    };
    if !branch.starts_with("am/thread-") {
        return Ok(());
    }
    let output = am_proto::hide_console(&mut Command::new("git"))
        .arg("-C")
        .arg(repo)
        .args(["branch", "-D", branch])
        .output()
        .map_err(|err| CoreError::Other(err.to_string()))?;
    if output.status.success() {
        return Ok(());
    }
    let stderr = String::from_utf8_lossy(&output.stderr);
    if stderr.contains("not found") || stderr.contains("branch not found") {
        return Ok(());
    }
    Err(CoreError::Other(stderr.trim().to_string()))
}

fn validate_runtime_budget(
    budget: &TaskBudget,
    agent: AgentKind,
    backend: ExecutionBackend,
    uses_local_model: bool,
) -> Result<(), CoreError> {
    if budget.is_unlimited() {
        return Ok(());
    }
    if backend != ExecutionBackend::Host || uses_local_model {
        return Err(CoreError::NeedsUser(
            "Task budgets require host execution with a hosted agent. Local models are not supported.".into(),
        ));
    }
    if matches!(budget, TaskBudget::WeeklyPercent { .. }) && agent != AgentKind::Codex {
        return Err(CoreError::NeedsUser(
            "Weekly % budgets currently require Codex with ChatGPT account usage telemetry.".into(),
        ));
    }
    Ok(())
}

fn append_budget_instruction(
    prompt: &mut String,
    budget: &TaskBudget,
    used_tokens: u64,
    used_weekly_percent: f64,
) {
    if let Some(instruction) =
        crate::budget::launch_instruction(budget, used_tokens, used_weekly_percent)
    {
        prompt.push_str("\n\n[Internal session guidance]\n");
        prompt.push_str(&instruction);
    }
}

fn build_thread_initial_prompt(
    thread: &AgentThread,
    message: &str,
    context_files_available: bool,
) -> String {
    let mut prompt = if message.trim().is_empty() {
        thread.objective.clone()
    } else {
        message.to_string()
    };
    if prompt.trim().is_empty() {
        prompt = thread.title.clone();
    }
    if context_files_available {
        prompt.push_str(
            "\n\nUse the session context already supplied in the workspace instructions. Multiple repositories, if selected, are sibling directories under the current workspace root. Answer conversational requests directly; inspect files and use tools only when the request requires it. Do not reread the Infinite AI Workflow context files just to start a turn. Keep session restoration, account handoffs, and internal context filenames out of routine user-facing updates; continue the user’s request directly.",
        );
    } else {
        prompt.push_str(
            "\n\nUse the current working folder directly. Apply edits in place as you work.",
        );
    }
    prompt
}

fn build_thread_resume_prompt(thread: &AgentThread, context_files_available: bool) -> String {
    let workspace = if context_files_available {
        "Use the supplied workspace instructions."
    } else {
        "Use the current working folder directly."
    };
    let mut prompt = String::new();
    checkpoint::remaining_steps(&mut prompt, thread);
    prompt.push_str(&format!("## Automatic continuation\nNo new user message. {workspace} Preserve the conversation's state. Answer an unanswered question or finish an interrupted reply. When work was explicitly authorized and remains unfinished, verify uncertain outcomes before proceeding. Respect a pause, completed answer or pending choice. Never turn a discussion or proposal into permission to act. Do not narrate the handoff."));
    prompt
}

fn build_thread_followup_prompt(_thread: &AgentThread, message: &str) -> String {
    format!("{message}\n\n[Internal continuity guidance]\nInterpret this message in the ongoing conversation. Keep account/session restoration and internal context filenames out of routine updates. Prior provider failures are not new tasks to investigate unless the user asks. Answer conversational requests without setup tools.")
}

/// Update only our context block in instruction files. Repository-authored
/// instructions must survive every account switch and context refresh.
fn merge_instruction_context(existing: &str, context: &str) -> String {
    const START: &str = "<!-- OctoAI-Infinite session context start -->";
    const END: &str = "<!-- OctoAI-Infinite session context end -->";
    let context = context
        .replace(START, "[session context start]")
        .replace(END, "[session context end]");
    let block = format!("{START}\n{}{END}\n", context.trim_end().to_string() + "\n");
    if let Some(merged) =
        crate::task_context::replace_generated_block(existing, &block, START, END, "Session")
    {
        return merged;
    }
    // Migrate earlier files owned entirely by Infinite AI Workflow to a bounded block.
    let legacy = ["# OctoAI-Infinite Session Context\n\nSession:",
        "# OctoAI-Infinite Session Context\n\nInternal continuity for the existing task.",
        "# OctoAI-Infinite Session Context\n\nUse the session context supplied by the parent workspace instructions."];
    if existing.trim().is_empty() || legacy.iter().any(|prefix| existing.starts_with(prefix)) {
        block
    } else {
        format!("{block}\n{existing}")
    }
}

async fn write_thread_context(
    path: &Path,
    context: &str,
    replace_all: bool,
) -> Result<(), CoreError> {
    let existing = match tokio::fs::read_to_string(path).await {
        Ok(existing) => existing,
        Err(err) if err.kind() == ErrorKind::NotFound => String::new(),
        Err(err) => {
            return Err(CoreError::Other(format!(
                "failed to read {}: {err}",
                path.display()
            )))
        }
    };
    let content = if replace_all {
        context.to_string()
    } else {
        merge_instruction_context(&existing, context)
    };
    if existing == content {
        return Ok(());
    }
    tokio::fs::write(path, content)
        .await
        .map_err(|err| CoreError::Other(format!("failed to write {}: {err}", path.display())))
}

fn render_thread_context(thread: &AgentThread, repos: &[am_proto::AgentThreadRepo]) -> String {
    let mut out = String::new();
    out.push_str("# Infinite AI Workflow Session Context\n\n");
    out.push_str("Internal continuity for the existing task. Earlier requests are historical only. Never reactivate previous chat controls. Follow new messages and the latest corrections first. A discussion or pending decision is not authorization to act. Verify uncertain outcomes before repeating actions. Keep recovery details out of routine updates. Answer conversational requests directly without setup tools.\n\n");
    out.push_str(&format!("Session: {}\n", thread.title));
    out.push('\n');
    push_section(
        &mut out,
        "Objective",
        dialogue::split_draft(&am_agents::attachments::display_text(&thread.objective)).1,
    );
    out.push_str("## Repositories\n");
    if repos.is_empty() {
        out.push_str("None selected.\n\n");
    } else {
        for repo in repos {
            let dir = repo
                .worktree_path
                .as_deref()
                .and_then(|p| Path::new(p).file_name())
                .and_then(|name| name.to_str())
                .unwrap_or(&repo.repo_name);
            out.push_str(&format!("- {}: ./{}\n", repo.repo_name, dir));
        }
        out.push('\n');
    }
    push_section(&mut out, "Decisions", &thread.decisions);
    out.push_str(&checkpoint::work_summary(&thread.progress));
    push_section(&mut out, "Open Questions", &thread.open_questions);
    checkpoint::remaining_steps(&mut out, thread);
    out
}

fn push_section(out: &mut String, title: &str, value: &str) {
    out.push_str("## ");
    out.push_str(title);
    out.push('\n');
    if value.trim().is_empty() {
        out.push_str("None recorded.");
    } else {
        out.push_str(value.trim());
    }
    out.push_str("\n\n");
}

fn map_thread_event(thread_id: &str, turn_id: &str, ev: &NormalizedEvent) -> AgentThreadEvent {
    let (role, kind, text, data): (&str, &str, Option<String>, serde_json::Value) = match ev {
        NormalizedEvent::SessionStarted { session_id } => (
            "system",
            "session_started",
            None,
            json!({ "agent_session_id": session_id }),
        ),
        NormalizedEvent::AssistantText { text } => {
            ("assistant", "assistant_text", Some(text.clone()), json!({}))
        }
        NormalizedEvent::AssistantTextDelta { delta } => (
            "assistant",
            "assistant_text",
            Some(delta.clone()),
            json!({ "streaming": true }),
        ),
        NormalizedEvent::PlanUpdated { steps } => {
            ("app", "plan_updated", None, json!({ "steps": steps }))
        }
        NormalizedEvent::AsyncQuestions { item_id, questions } => (
            "tool",
            "tool_use",
            Some("request_user_input_async".into()),
            json!({ "input": { "questions": questions }, "call_id": item_id }),
        ),
        NormalizedEvent::ToolUse {
            call_id,
            name,
            input,
        } => (
            "tool",
            "tool_use",
            Some(name.clone()),
            json!({ "input": input, "call_id": call_id }),
        ),
        NormalizedEvent::ToolResult {
            call_id,
            ok,
            summary,
        } => (
            "tool",
            "tool_result",
            Some(compact_thread_event_detail(summary)),
            json!({ "ok": ok, "summary": capped_thread_event_detail(summary), "call_id": call_id }),
        ),
        NormalizedEvent::McpWidget { data } => ("app", "mcp_widget", None, data.clone()),
        NormalizedEvent::ProviderActivity { activity, detail } => (
            "app",
            "provider_activity",
            Some(activity.clone()),
            json!({"detail":detail}),
        ),
        NormalizedEvent::PluginSuggestions {
            call_id,
            suggestions,
        } => {
            let summary = suggestions
                .iter()
                .map(|app| app.name.as_str())
                .collect::<Vec<_>>()
                .join(", ");
            (
                "tool",
                "tool_result",
                Some(summary.clone()),
                json!({"ok":true, "summary":summary, "call_id":call_id, "plugin_suggestions":suggestions}),
            )
        }
        NormalizedEvent::FileChanged { path, change } => (
            "app",
            "file_changed",
            Some(format!(
                "{} {}",
                thread_change_label(*change),
                path.to_string_lossy()
            )),
            json!({ "change": change }),
        ),
        NormalizedEvent::AnswerFinished => ("system", "answer_finished", None, json!({})),
        NormalizedEvent::ContextWindow { tokens } => {
            ("system", "context_window", None, json!({"tokens":tokens}))
        }
        NormalizedEvent::TokenUsage { input, output } => (
            "system",
            "token_usage",
            Some(format!("Token usage: {input} in / {output} out")),
            json!({ "input": input, "output": output }),
        ),
        NormalizedEvent::QuotaReport { .. } => ("system", "quota_window", None, json!({})),
        NormalizedEvent::AwaitingApproval { detail } => (
            "system",
            "awaiting_approval",
            Some(detail.clone()),
            json!({}),
        ),
        NormalizedEvent::UsageLimitReached { reset_at } => (
            "system",
            "usage_limit",
            Some("Usage limit reached".to_string()),
            json!({ "reset_at": reset_at }),
        ),
        NormalizedEvent::NetworkUnavailable { message } => (
            "system",
            "network_unavailable",
            Some(message.clone()),
            json!({}),
        ),
        NormalizedEvent::AccountRejected { reason, message } => (
            "system",
            "error",
            Some(message.clone()),
            json!({ "retryable": false, "account_problem": reason }),
        ),
        NormalizedEvent::Error { message, retryable } => (
            "system",
            "error",
            Some(message.clone()),
            json!({ "retryable": retryable }),
        ),
        NormalizedEvent::SessionEnded { status } => (
            "system",
            "session_ended",
            Some(format!("{status:?}")),
            json!({ "status": status }),
        ),
    };

    AgentThreadEvent {
        id: new_id(),
        thread_id: thread_id.to_string(),
        turn_id: turn_id.to_string(),
        role: role.to_string(),
        kind: kind.to_string(),
        text,
        client_message_id: None,
        data,
        ts: now(),
    }
}

fn compact_thread_event_detail(value: &str) -> String {
    let first_line = value
        .lines()
        .find(|line| !line.trim().is_empty())
        .unwrap_or("");
    let compact = if first_line.trim().is_empty() {
        "Completed"
    } else {
        first_line.trim()
    };
    truncate_thread_chars(compact, 160)
}

fn capped_thread_event_detail(value: &str) -> String {
    truncate_thread_chars(value, MAX_EVENT_TEXT_CHARS)
}

fn truncate_thread_chars(value: &str, max_chars: usize) -> String {
    if value.chars().count() <= max_chars {
        return value.to_string();
    }
    let mut out = value.chars().take(max_chars).collect::<String>();
    out.push_str("\n\n[details truncated]");
    out
}

fn thread_change_label(change: am_agents::ChangeKind) -> &'static str {
    match change {
        am_agents::ChangeKind::Created => "Created",
        am_agents::ChangeKind::Modified => "Edited",
        am_agents::ChangeKind::Deleted => "Deleted",
    }
}

fn user_thread_event(
    thread_id: &str,
    turn_id: &str,
    message: &str,
    client_message_id: Option<&str>,
) -> AgentThreadEvent {
    AgentThreadEvent {
        id: new_id(),
        thread_id: thread_id.to_string(),
        turn_id: turn_id.to_string(),
        role: "user".to_string(),
        kind: "user_message".to_string(),
        text: Some(message.to_string()),
        client_message_id: client_message_id.map(str::to_string),
        data: json!({ "client_message_id": client_message_id }),
        ts: now(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::agents::testing::Pool;

    #[tokio::test]
    async fn plain_folder_chat_uses_the_selected_directory_without_creating_files() {
        let core = crate::test_core().await;
        let project = core.ensure_workbench_project().await.unwrap();
        let dir = std::env::temp_dir().join(format!("chat папка {}", new_id()));
        std::fs::create_dir(&dir).unwrap();
        let input = am_proto::NewLocalRepo {
            project_id: project.id.clone(),
            path: dir.to_string_lossy().into_owned(),
            initialize: false,
        };
        let repo = core.connect_local_repo(input.clone()).await.unwrap();
        assert!(repo.is_plain_folder());
        assert_eq!(
            core.connect_local_repo(input.clone()).await.unwrap().id,
            repo.id
        );
        for permission in [PermissionPolicy::ReadOnly, PermissionPolicy::WorkspaceWrite] {
            let thread = core
                .create_agent_thread(NewAgentThread {
                    project_id: Some(project.id.clone()),
                    title: "Plain folder".into(),
                    repo_ids: vec![repo.id.clone()],
                    ..Default::default()
                })
                .await
                .unwrap();
            for _ in 0..2 {
                let workspace = core
                    .ensure_thread_workspace(&thread, ExecutionBackend::Host, permission)
                    .await
                    .unwrap();
                assert!(workspace.uses_visible_repo);
                assert!(same_path(&workspace.path, &dir));
                core.render_thread_context_files(&thread, &workspace.path)
                    .await
                    .unwrap();
                let links = core.list_thread_repos(&thread.id).await.unwrap();
                assert_eq!(links[0].worktree_path, repo.local_path);
                assert!(links[0].branch.is_none() && links[0].base_ref.is_none());
                assert!(core.thread_diff(&thread.id).await.unwrap().repos.is_empty());
            }
            assert!(core
                .apply_thread_changes(&thread.id)
                .await
                .unwrap()
                .blockers
                .is_empty());
            core.delete_agent_thread(&thread.id, false).await.unwrap();
            assert_eq!(std::fs::read_dir(&dir).unwrap().count(), 0);
        }
        let file = dir.join("notes.txt");
        std::fs::write(&file, "keep").unwrap();
        assert!(core
            .connect_local_repo(am_proto::NewLocalRepo {
                path: file.to_string_lossy().into_owned(),
                ..input.clone()
            })
            .await
            .is_err());
        core.delete_repo(&repo.id).await.unwrap();
        assert_eq!(std::fs::read_to_string(&file).unwrap(), "keep");
        std::fs::remove_dir_all(&dir).unwrap();
        assert!(core.connect_local_repo(input).await.is_err());
    }

    #[tokio::test]
    async fn first_commit_enables_git_review_only_for_the_checkout_root() {
        let core = crate::test_core().await;
        let project = core.ensure_workbench_project().await.unwrap();
        let dir = std::env::temp_dir().join(format!("chat-git-{}", new_id()));
        let child = dir.join("subfolder");
        std::fs::create_dir_all(&child).unwrap();
        git_read_static(&dir, &["init"]).unwrap();
        let input = am_proto::NewLocalRepo {
            project_id: project.id.clone(),
            path: dir.to_string_lossy().into_owned(),
            initialize: false,
        };
        let initial = core.connect_local_repo(input.clone()).await.unwrap();
        assert!(initial.is_plain_folder());
        assert!(am_vcs::head_sha(&dir).is_err());
        let chat = core
            .create_agent_thread(NewAgentThread {
                title: "First commit".into(),
                project_id: Some(project.id.clone()),
                repo_ids: vec![initial.id.clone()],
                ..Default::default()
            })
            .await
            .unwrap();
        let workspace = core
            .ensure_thread_workspace(&chat, ExecutionBackend::Host, PermissionPolicy::ReadOnly)
            .await
            .unwrap();
        assert!(same_path(&workspace.path, &dir));
        assert!(core.thread_diff(&chat.id).await.unwrap().repos.is_empty());
        git_read_static(
            &dir,
            &[
                "-c",
                "user.name=Test",
                "-c",
                "user.email=test@example.test",
                "commit",
                "--allow-empty",
                "-m",
                "initial",
            ],
        )
        .unwrap();
        core.ensure_thread_workspace(
            &chat,
            ExecutionBackend::Host,
            PermissionPolicy::WorkspaceWrite,
        )
        .await
        .unwrap();
        let review = core.thread_diff(&chat.id).await.unwrap();
        assert_eq!(review.repos.len(), 1);
        assert!(review.repos[0].base_ref.is_some());
        let root = core.connect_local_repo(input.clone()).await.unwrap();
        assert_eq!(root.id, initial.id);
        assert!(!root.is_plain_folder());
        let nested = core
            .connect_local_repo(am_proto::NewLocalRepo {
                path: child.to_string_lossy().into_owned(),
                ..input
            })
            .await
            .unwrap();
        assert_ne!(root.id, nested.id);
        assert!(nested.is_plain_folder());
        assert_eq!(nested.name, "subfolder");
        let thread = core
            .create_agent_thread(NewAgentThread {
                title: "Nested folder".into(),
                project_id: Some(project.id),
                repo_ids: vec![nested.id],
                ..Default::default()
            })
            .await
            .unwrap();
        let workspace = core
            .ensure_thread_workspace(
                &thread,
                ExecutionBackend::Host,
                PermissionPolicy::WorkspaceWrite,
            )
            .await
            .unwrap();
        assert!(same_path(&workspace.path, &child));
        assert!(core.thread_diff(&thread.id).await.unwrap().repos.is_empty());
        std::fs::rename(dir.join(".git"), dir.join("saved-git")).unwrap();
        core.ensure_thread_workspace(
            &chat,
            ExecutionBackend::Host,
            PermissionPolicy::WorkspaceWrite,
        )
        .await
        .unwrap();
        assert!(core.thread_diff(&chat.id).await.unwrap().repos.is_empty());
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn visible_review_clears_commits_and_keeps_real_uncommitted_edits() {
        let dir = std::env::temp_dir().join(format!("octoai-infinite-review-{}", new_id()));
        std::fs::create_dir_all(&dir).unwrap();
        git_read_static(&dir, &["init"]).unwrap();
        git_read_static(&dir, &["config", "user.name", "Review Test"]).unwrap();
        git_read_static(&dir, &["config", "user.email", "review@example.test"]).unwrap();
        std::fs::write(dir.join("tracked.txt"), "initial\n").unwrap();
        git_read_static(&dir, &["add", "tracked.txt"]).unwrap();
        git_read_static(&dir, &["commit", "-m", "initial"]).unwrap();
        let task_base = am_vcs::head_sha(&dir).unwrap();
        std::fs::write(dir.join("tracked.txt"), "committed later\n").unwrap();
        git_read_static(&dir, &["commit", "-am", "later"]).unwrap();
        assert!(direct_repo_diff_with_excludes(&dir, 1024, &[])
            .unwrap()
            .files
            .is_empty());
        assert!(!am_vcs::worktree_diff(&dir, &task_base, 1024)
            .unwrap()
            .files
            .is_empty());
        std::fs::write(dir.join("tracked.txt"), "staged\n").unwrap();
        git_read_static(&dir, &["add", "tracked.txt"]).unwrap();
        std::fs::write(dir.join("new file.txt"), "one\ntwo\n").unwrap();
        std::fs::write(dir.join("excluded.txt"), "generated\n").unwrap();
        let index_before = std::fs::read(dir.join(".git/index")).unwrap();
        let diff = direct_repo_diff_with_excludes(&dir, 4096, &["excluded.txt"]).unwrap();
        assert_eq!(diff.files.len(), 2);
        let new_file = diff
            .files
            .iter()
            .find(|file| file.path == "new file.txt")
            .unwrap();
        assert_eq!(new_file.additions, 2);
        assert!(diff.patch.contains("+two"));
        assert!(diff.patch.contains("+staged"));
        assert_eq!(diff.base_ref, diff.head_ref);
        assert_eq!(std::fs::read(dir.join(".git/index")).unwrap(), index_before);
        std::fs::write(dir.join("new file.txt"), "\u{e9}".repeat(100)).unwrap();
        let limited = direct_repo_diff_with_excludes(&dir, 321, &["excluded.txt"]).unwrap();
        assert!(limited.patch.contains("[diff truncated]"));
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn managed_git_trust_is_limited_to_named_worktrees() {
        let mut env = vec![("GIT_CONFIG_COUNT".into(), "1".into())];
        let paths = [
            PathBuf::from("C:/qa/workbench/repo-a"),
            PathBuf::from("C:/qa/workbench/repo-b"),
        ];
        add_managed_git_safe_directories(&mut env, &paths).unwrap();
        assert!(env.contains(&("GIT_CONFIG_KEY_1".into(), "safe.directory".into())));
        assert!(env.contains(&("GIT_CONFIG_VALUE_1".into(), "C:/qa/workbench/repo-a".into())));
        assert!(env.contains(&("GIT_CONFIG_VALUE_2".into(), "C:/qa/workbench/repo-b".into())));
        assert_eq!(env.last(), Some(&("GIT_CONFIG_COUNT".into(), "3".into())));
        assert_eq!(
            git_safe_path(Path::new(r"\\?\C:\qa\workbench\repo-a")),
            "C:/qa/workbench/repo-a"
        );
    }

    fn test_thread() -> AgentThread {
        let now = chrono::Utc::now();
        AgentThread {
            id: "thread-1".into(),
            project_id: None,
            group_id: None,
            title: "Fix auth".into(),
            status: TaskStatus::Draft,
            active_agent: None,
            preferred_agent: Some(AgentKind::ClaudeCode),
            permission: permission_to_string(PermissionPolicy::WorkspaceWrite),
            execution_backend: ExecutionBackend::Host,
            force_managed_workspace: false,
            model: None,
            reasoning: None,
            local_provider: None,
            local_base_url: None,
            model_target: ModelTargetKind::default(),
            compute_lease_id: None,
            compute_provider: None,
            estimated_compute_cost_usd: None,
            fallback_model_target: None,
            original_agent: None,
            fallback_agent: None,
            original_model: None,
            fallback_model: None,
            original_reasoning: None,
            fallback_reasoning: None,
            original_local_provider: None,
            fallback_local_provider: None,
            original_local_base_url: None,
            fallback_local_base_url: None,
            switch_back_pending: false,
            limit_reset_at: None,
            switch_back: false,
            handoff_state: "local".into(),
            provider_account_id: None,
            account_route: None,
            pinned_account_id: None,
            rotate_accounts: None,
            rotation_strategy: Default::default(),
            continued_from: None,
            workspace_thread_id: None,
            objective: "Fix auth".into(),
            decisions: String::new(),
            progress: String::new(),
            open_questions: String::new(),
            next_actions: String::new(),
            active_request_id: None,
            task_budget: TaskBudget::default(),
            sort_order: 0,
            created_at: now,
            updated_at: now,
        }
    }

    #[test]
    fn initial_prompt_keeps_context_for_slash_like_text() {
        let prompt = build_thread_initial_prompt(&test_thread(), "/plan fix auth", false);
        assert!(prompt.starts_with("/plan fix auth\n\nUse the current working folder"));
    }

    #[test]
    fn ordinary_initial_prompt_keeps_context_reminder() {
        let prompt = build_thread_initial_prompt(&test_thread(), "fix auth", true);
        assert!(prompt.starts_with("fix auth\n\nUse the session context"));
        assert!(!prompt.contains("read TASK_CONTEXT.md and AGENTS.md"));
    }

    #[test]
    fn direct_initial_prompt_uses_visible_repo_instruction() {
        let prompt = build_thread_initial_prompt(&test_thread(), "fix auth", false);
        assert!(prompt.contains("current working folder directly"));
        assert!(!prompt.contains("TASK_CONTEXT.md"));
    }

    #[tokio::test]
    async fn new_threads_default_to_host_and_allow_explicit_docker() {
        let core = crate::test_core().await;
        let sandbox = core
            .create_agent_thread(NewAgentThread {
                title: "Sandbox request".into(),
                execution_backend: Some(ExecutionBackend::DockerSandbox),
                ..Default::default()
            })
            .await;
        assert_eq!(
            sandbox.unwrap().execution_backend,
            ExecutionBackend::DockerSandbox
        );
        let thread = core
            .create_agent_thread(NewAgentThread {
                title: "Hi".into(),
                objective: Some("Hi".into()),
                ..Default::default()
            })
            .await
            .unwrap();
        assert_eq!(thread.execution_backend, ExecutionBackend::Host);
    }

    #[tokio::test]
    async fn greeting_requires_the_selected_agent() {
        let core = crate::test_core().await;
        let thread = core
            .create_agent_thread(NewAgentThread {
                title: "Hi".into(),
                objective: Some("Hi".into()),
                ..Default::default()
            })
            .await
            .unwrap();
        let result = core
            .run_agent_thread(
                &thread.id,
                AgentKind::Gemini,
                PermissionPolicy::WorkspaceWrite,
                Some("Hi".into()),
            )
            .await;
        assert!(format!("{}", result.unwrap_err()).contains("no adapter available"));
    }

    #[test]
    fn model_compatibility_blocks_cross_agent_ids() {
        // Claude can't run a Codex model id, and vice versa.
        assert!(!model_compatible_with_agent(
            AgentKind::ClaudeCode,
            "gpt-5.5"
        ));
        assert!(!model_compatible_with_agent(AgentKind::ClaudeCode, "o3"));
        assert!(!model_compatible_with_agent(
            AgentKind::Codex,
            "claude-opus-4-8"
        ));
        assert!(!model_compatible_with_agent(AgentKind::Codex, "sonnet"));
    }

    #[test]
    fn model_compatibility_allows_matching_and_blank() {
        assert!(model_compatible_with_agent(
            AgentKind::ClaudeCode,
            "claude-opus-4-8"
        ));
        assert!(model_compatible_with_agent(AgentKind::Codex, "gpt-5.5"));
        // Blank means "use the CLI default" — always compatible.
        assert!(model_compatible_with_agent(AgentKind::ClaudeCode, ""));
        assert!(model_compatible_with_agent(AgentKind::Codex, "  "));
    }

    #[test]
    fn sandbox_preflight_detects_container_localhost_model_endpoints() {
        let local = am_agents::LocalModelRuntime {
            provider: am_proto::LocalModelProviderKind::Ollama,
            model: "qwen2.5-coder".into(),
            base_url: Some("http://localhost:11434".into()),
            api_token: None,
        };
        assert!(local_model_uses_container_localhost(&local));

        let local = am_agents::LocalModelRuntime {
            base_url: Some("http://host.docker.internal:11434".into()),
            ..local
        };
        assert!(!local_model_uses_container_localhost(&local));
    }
    #[test]
    fn context_is_stable_without_changes() {
        let thread = test_thread();
        assert_eq!(
            render_thread_context(&thread, &[]),
            render_thread_context(&thread, &[])
        );
    }

    fn refused(reason: am_proto::AccountProblemKind) -> NormalizedEvent {
        NormalizedEvent::AccountRejected {
            reason,
            message: "Your refresh token was revoked. Please log out and sign in again.".into(),
        }
    }

    const REVOKED: am_proto::AccountProblemKind = am_proto::AccountProblemKind::SignIn;

    #[tokio::test]
    async fn two_chats_can_use_different_accounts_without_reordering_the_pool() {
        let pool = Pool::new(&[("First", AgentKind::Codex), ("Second", AgentKind::Codex)]).await;
        let first = pool.chat().await;
        let second = pool.chat().await;
        let pinned = &pool.accounts[1].id;
        let patch = |id: &str| AgentThreadUpdate {
            account_route: None,
            pinned_account_id: Some(id.to_owned()),
            ..Default::default()
        };
        pool.core
            .update_agent_thread(&second.id, patch(pinned))
            .await
            .unwrap();
        let (one, two) = tokio::join!(
            pool.send(&first, Some("One")),
            pool.send(&second, Some("Two"))
        );
        one.unwrap();
        two.unwrap();
        let a = pool.settled(&first, TaskStatus::Review).await;
        let b = pool.settled(&second, TaskStatus::Review).await;
        assert_eq!(a.provider_account_id.as_ref(), Some(&pool.accounts[0].id));
        assert_eq!(b.provider_account_id.as_ref(), Some(pinned));
        assert_eq!(b.pinned_account_id.as_ref(), Some(pinned));
        assert!(pool.status(0).await.active);
        let cleared = pool
            .core
            .update_agent_thread(&second.id, patch(""))
            .await
            .unwrap();
        assert_eq!(cleared.pinned_account_id, None);
    }

    async fn successor(pool: &Pool, parent: &AgentThread) -> AgentThread {
        for _ in 0..300 {
            let chats = pool.core.list_agent_threads(None).await.unwrap();
            if let Some(chat) = chats
                .into_iter()
                .find(|t| t.continued_from.as_deref() == Some(&parent.id))
            {
                return chat;
            }
            tokio::time::sleep(std::time::Duration::from_millis(10)).await;
        }
        panic!("no continuation for {}", parent.id);
    }

    #[tokio::test]
    async fn api_edit_survives_switch_with_queue_and_original_request() {
        use crate::api_agent::tests::scripted;
        let pool = Pool::new(&[
            ("Start", AgentKind::Codex),
            ("A", AgentKind::ModelApi),
            ("Text only", AgentKind::ModelApi),
            ("B", AgentKind::ModelApi),
        ])
        .await;
        let chat = pool.chat().await;
        let original = pool
            .core
            .update_agent_thread(
                &chat.id,
                AgentThreadUpdate {
                    rotate_accounts: Some(true),
                    rotation_strategy: Some(am_proto::RotationStrategy::InOrder),
                    ..Default::default()
                },
            )
            .await
            .unwrap();
        let path = "resume.txt";
        let create = json!({"path":path,"old_text":"","new_text":"phase one"});
        let edit = json!({"path":path,"old_text":"phase one","new_text":"phase two"});
        let (one,first)=scripted("openai",vec![
            (200,json!({"choices":[{"message":{"tool_calls":[{"id":"a","type":"function","function":{"name":"edit_file","arguments":create.to_string()}}]}}]})),
            (429,json!({})),
        ]).await;
        let (two,second)=scripted("responses",vec![
            (200,json!({"output":[{"type":"function_call","call_id":"read","name":"read_file","arguments":json!({"path":path}).to_string()}]})),
            (200,json!({"output":[{"type":"function_call","call_id":"change","name":"edit_file","arguments":edit.to_string()}]})),
            (200,json!({"output":[{"type":"message","content":[{"type":"output_text","text":"Done"}]}]})),
        ]).await;
        let mut text: serde_json::Value = serde_json::from_str(&one).unwrap();
        text["tools"] = json!(false);
        for (index, data) in [(1, one), (2, text.to_string()), (3, two)] {
            pool.core
                .set_provider_account_token(&pool.accounts[index].id, &data)
                .await
                .unwrap();
        }
        pool.codex
            .next_run_fails_with(vec![NormalizedEvent::UsageLimitReached {
                reset_at: Some(now() + chrono::Duration::hours(1)),
            }]);
        pool.core
            .run_agent_thread(
                &original.id,
                AgentKind::Codex,
                PermissionPolicy::WorkspaceWrite,
                Some("Preserve both phases".into()),
            )
            .await
            .unwrap();
        let a = successor(&pool, &original).await;
        // A user correction arriving before the edit stays behind the interrupted request.
        am_db::repos::queued_turn::enqueue(
            &pool.core.db.pool,
            &a.id,
            AgentKind::ModelApi,
            "workspace_write",
            "Finish the second phase",
            None,
        )
        .await
        .unwrap();
        pool.core.run_thread_queued_continuations().await.unwrap();
        let b = successor(&pool, &a).await;
        assert_eq!(b.pinned_account_id.as_ref(), Some(&pool.accounts[3].id));
        assert_eq!(b.workspace_id(), original.id);
        let file = pool
            .core
            .thread_workspace_path(&original.id, ExecutionBackend::Host)
            .join(path);
        assert_eq!(std::fs::read_to_string(&file).unwrap(), "phase one");
        let waiting = pool.core.list_queued_turns(&b.id).await.unwrap();
        assert_eq!(waiting.len(), 1);
        assert_eq!(waiting[0].message, "Finish the second phase");
        pool.core.run_thread_queued_continuations().await.unwrap();
        pool.settled(&b, TaskStatus::Review).await;
        assert_eq!(std::fs::read_to_string(&file).unwrap(), "phase two");
        let req = first.await.unwrap();
        let first_messages = req[1]["messages"].as_array().unwrap();
        let tool = first_messages
            .iter()
            .find(|msg| msg["role"] == "tool")
            .unwrap();
        assert_eq!(tool["content"], "Edit saved");
        assert_eq!(
            req[0]["messages"]
                .to_string()
                .matches("Preserve both phases")
                .count(),
            1
        );
        let req = second.await.unwrap();
        let handoff = req[0]["input"].to_string();
        assert!(
            handoff.contains(path) && handoff.contains("Preserve both phases"),
            "{handoff}"
        );
        assert!(handoff.contains("Finish the second phase"));
        assert!(!handoff.contains("phase one"));
        for (i, id, expected) in [(1, "read", "phase one"), (2, "change", "Edit saved")] {
            let result = req[i]["input"]
                .as_array()
                .unwrap()
                .iter()
                .find(|item| item["type"] == "function_call_output" && item["call_id"] == id)
                .unwrap();
            assert_eq!(result["output"], expected);
        }
        assert!(pool.core.list_queued_turns(&b.id).await.unwrap().is_empty());
        for acct in &pool.accounts[1..] {
            pool.core.delete_provider_account(&acct.id).await.unwrap();
        }
    }

    #[tokio::test]
    async fn api_manual_profile_is_only_picked_explicitly() {
        use crate::provider_accounts::AccountSelection;
        let pool = Pool::new(&[("API", AgentKind::ModelApi)]).await;
        let id = &pool.accounts[0].id;
        let data = r#"{"endpoint":"https://example.test/v1","protocol":"openai","model":"test","key":"demo","tools":true}"#;
        pool.core
            .set_provider_account_token(id, data)
            .await
            .unwrap();
        let initial = pool.status(0).await;
        assert!(initial.in_rotation());
        assert!(initial.api_access.unwrap().commands);
        let access = am_proto::ApiAccess {
            rotation: false,
            files: true,
            commands: false,
        };
        pool.core.set_api_access(id, access.clone()).await.unwrap();
        let manual = pool.status(0).await;
        assert!(!manual.in_rotation() && !manual.active && manual.authenticated);
        assert_eq!(manual.api_access.as_ref(), Some(&access));
        assert!(pool
            .core
            .next_ready_provider_account(None)
            .await
            .unwrap()
            .is_none());
        assert!(!serde_json::to_string(&manual).unwrap().contains("demo"));
        assert!(crate::chat_rotation::pick_account(
            &[manual],
            None,
            am_proto::RotationStrategy::InOrder,
            |_| false
        )
        .is_none());
        assert!(matches!(
            pool.core
                .select_provider_account(AgentKind::ModelApi)
                .await
                .unwrap(),
            AccountSelection::SignedOut { .. }
        ));
        assert!(matches!(
            pool.core
                .select_provider_account_for(AgentKind::ModelApi, Some(id), None)
                .await
                .unwrap(),
            AccountSelection::Ready(_)
        ));
        pool.core.delete_provider_account(id).await.unwrap();
    }

    #[tokio::test]
    async fn api_account_rotation_preserves_queue_across_protocols() {
        let pool = Pool::new(&[
            ("Start", AgentKind::Codex),
            ("API A", AgentKind::ModelApi),
            ("API B", AgentKind::ModelApi),
        ])
        .await;
        let (one, first) = crate::api_agent::tests::server(429, "limited", "openai").await;
        let (two, second) = crate::api_agent::tests::server(
            200,
            r#"{"content":[{"type":"text","text":"second profile answered"}]}"#,
            "anthropic",
        )
        .await;
        for (index, data) in [(1, one), (2, two)] {
            pool.core
                .set_provider_account_token(&pool.accounts[index].id, &data)
                .await
                .unwrap();
            assert!(pool.status(index).await.authenticated);
        }
        let chat = pool.chat().await;
        let original = pool
            .core
            .update_agent_thread(
                &chat.id,
                AgentThreadUpdate {
                    rotate_accounts: Some(true),
                    rotation_strategy: Some(am_proto::RotationStrategy::InOrder),
                    ..Default::default()
                },
            )
            .await
            .unwrap();
        pool.codex
            .next_run_fails_with(vec![NormalizedEvent::UsageLimitReached {
                reset_at: Some(now() + chrono::Duration::hours(1)),
            }]);
        pool.send(&original, Some(r#"Preserve this request<octoai-attachments>[{"name":"attachment.png","mime":"image/png","data":"aGVsbG8="}]</octoai-attachments>"#))
            .await
            .unwrap();
        let a = successor(&pool, &original).await;
        assert_eq!(a.pinned_account_id.as_ref(), Some(&pool.accounts[1].id));
        pool.core.run_thread_queued_continuations().await.unwrap();
        let b = successor(&pool, &a).await;
        assert_eq!(b.active_agent, Some(AgentKind::ModelApi));
        assert_eq!(b.pinned_account_id.as_ref(), Some(&pool.accounts[2].id));
        assert_eq!(b.workspace_id(), original.id);
        assert!(pool.status(1).await.reset_at.is_some());
        assert_eq!(pool.core.list_queued_turns(&b.id).await.unwrap().len(), 1);
        pool.core.run_thread_queued_continuations().await.unwrap();
        pool.settled(&b, TaskStatus::Review).await;
        for req in [first, second] {
            let body = req.await.unwrap();
            assert!(body.contains("Preserve this request"));
            assert!(!body.contains("aGVsbG8="));
            assert!(!body.contains("Apply edits in place"));
            assert!(!body.contains("workspace instructions"));
        }
        assert!(pool.core.list_queued_turns(&b.id).await.unwrap().is_empty());
        for acct in &pool.accounts[1..] {
            pool.core.delete_provider_account(&acct.id).await.unwrap();
            assert!(crate::api_agent::load(&acct.id).is_err());
        }
    }

    #[tokio::test]
    async fn chat_rotation_wraps_in_order_with_a_fresh_transcript_and_the_pending_request() {
        let pool = Pool::new(&[
            ("First", AgentKind::Codex),
            ("Second", AgentKind::Codex),
            ("Third", AgentKind::Codex),
        ])
        .await;
        let chat = pool.chat().await;
        let original = pool
            .core
            .update_agent_thread(
                &chat.id,
                AgentThreadUpdate {
                    rotate_accounts: Some(true),
                    rotation_strategy: Some(am_proto::RotationStrategy::InOrder),
                    account_route: None,
                    pinned_account_id: Some(pool.accounts[1].id.clone()),
                    ..Default::default()
                },
            )
            .await
            .unwrap();
        pool.codex
            .next_run_fails_with(vec![NormalizedEvent::UsageLimitReached {
                reset_at: Some(now() + chrono::Duration::hours(1)),
            }]);
        pool.send(&original, Some("Keep my pending request"))
            .await
            .unwrap();
        let second = successor(&pool, &original).await;
        assert_eq!(second.pinned_account_id, Some(pool.accounts[2].id.clone()));
        assert_eq!(
            second.rotation_strategy,
            am_proto::RotationStrategy::InOrder
        );
        assert_eq!(second.workspace_id(), original.id);
        assert!(second.progress.contains("Handoff"));
        assert!(pool
            .core
            .list_thread_events(&second.id)
            .await
            .unwrap()
            .is_empty());
        assert_eq!(
            pool.core.list_queued_turns(&second.id).await.unwrap()[0].message,
            "Keep my pending request"
        );
        assert!(pool
            .core
            .list_queued_turns(&original.id)
            .await
            .unwrap()
            .is_empty());
        assert!(pool.send(&original, Some("stale send")).await.is_err());
        pool.codex.next_run_fails_with(vec![refused(REVOKED)]);
        pool.core.run_thread_queued_continuations().await.unwrap();
        let third = successor(&pool, &second).await;
        assert_eq!(third.pinned_account_id, Some(pool.accounts[0].id.clone()));
        assert_eq!(third.workspace_id(), original.id);
        assert_eq!(third.permission, "read_only");
        pool.core.run_thread_queued_continuations().await.unwrap();
        let end = pool.settled(&third, TaskStatus::Review).await;
        assert_eq!(end.provider_account_id, Some(pool.accounts[0].id.clone()));
        assert_eq!(pool.codex.started().len(), 3);
        assert!(pool
            .codex
            .started()
            .iter()
            .all(|run| run.prompt.contains("Keep my pending request")));
        assert_eq!(
            pool.core
                .list_thread_events(&third.id)
                .await
                .unwrap()
                .iter()
                .filter(|e| e.role == "user")
                .count(),
            1
        );
    }

    #[tokio::test]
    async fn context_boundaries_survive_progress_eviction_and_new_steering() {
        let pool = Pool::new(&[("Only", AgentKind::Codex)]).await;
        let chat = pool.chat().await;
        pool.send(&chat, Some("Build a calendar")).await.unwrap();
        let mut chat = pool.settled(&chat, TaskStatus::Review).await;
        let turn = pool.core.list_thread_events(&chat.id).await.unwrap()[0]
            .turn_id
            .clone();
        let pause = "заверши работу сейчас продолжим позже с точки остановки";
        let resume = "Resume the calendar and validate the dates";
        let correction = "Use UTC for all dates";
        let earlier = user_thread_event(&chat.id, &turn, "stop for now", None);
        let mut old = user_thread_event(&chat.id, &turn, pause, None);
        old.data["steer"] = json!(true);
        let request = user_thread_event(&chat.id, &turn, resume, None);
        let mut edit = user_thread_event(&chat.id, &turn, correction, None);
        edit.data["steer"] = json!(true);
        for event in [&earlier, &old, &request, &edit] {
            am_db::repos::agent_thread_message::insert(&pool.core.db.pool, event)
                .await
                .unwrap();
        }
        chat.active_request_id = Some(request.id);
        chat.progress =
            format!("### Handoff old (completed)\n- User request for this turn: {pause}");
        chat.next_actions = "- In progress: Validate leap years".into();
        for i in 0..10 {
            chat.progress = append_thread_progress(&chat.progress, &format!(
                "### Handoff {i} (interrupted)\n- Recent reported edits (newest first): dates.rs\nRecent assistant updates (may be partial):\n> {} Saved {i}",
                "д".repeat(1500)));
            am_db::repos::agent_thread::save(&pool.core.db.pool, &chat)
                .await
                .unwrap();
            let draft = pool.core.chat_context(&chat.id).await.unwrap();
            // Even a literal quote must stay in the same chronological
            // position. No filtering by keywords or promoting it to an order.
            assert!(draft.find("stop for now").unwrap() < draft.find(pause).unwrap());
            assert!(draft.find(pause).unwrap() < draft.find(resume).unwrap());
            assert_eq!(draft.matches(pause).count(), 1);
            assert!(!draft.contains("User instructions and clarifications"));
            assert!(!render_thread_context(&chat, &[]).contains(pause));
            if i == 9 {
                assert!(!chat.progress.contains(pause));
                assert_eq!(draft.matches("dates.rs").count(), 1);
                assert!(draft.contains("Validate leap years"));
                assert!(!draft.contains("### Handoff"));
                assert_eq!(draft.matches(resume).count(), 1);
                assert!(draft.find(resume).unwrap() < draft.find(correction).unwrap());
            }
        }
        let mut stop = user_thread_event(&chat.id, &turn, pause, None);
        stop.data["steer"] = json!(true);
        am_db::repos::agent_thread_message::insert(&pool.core.db.pool, &stop)
            .await
            .unwrap();
        let draft = pool.core.chat_context(&chat.id).await.unwrap();
        assert_eq!(draft.matches(pause).count(), 2);
        assert!(draft.find(correction).unwrap() < draft.rfind(pause).unwrap());
    }

    #[tokio::test]
    async fn late_limits_do_not_restart_a_final_answer_or_a_pause() {
        for (request, status) in [
            ("Which option?", TaskStatus::Review),
            ("стоп", TaskStatus::Paused),
        ] {
            let pool =
                Pool::new(&[("Only", AgentKind::Codex), ("Next", AgentKind::ClaudeCode)]).await;
            let mut chat = pool.chat().await;
            chat.rotate_accounts = Some(true);
            am_db::repos::agent_thread::save(&pool.core.db.pool, &chat)
                .await
                .unwrap();
            let mut events = vec![];
            if status == TaskStatus::Review {
                events.push(NormalizedEvent::AssistantText {
                    text: "Use UTC.".into(),
                });
                events.push(NormalizedEvent::AnswerFinished);
            }
            events.push(NormalizedEvent::UsageLimitReached {
                reset_at: Some(now() + chrono::Duration::hours(1)),
            });
            pool.codex.next_run_fails_with(events);
            pool.send(&chat, Some(request)).await.unwrap();
            pool.settled(&chat, status).await;
            pool.core.run_thread_queued_continuations().await.unwrap();
            assert!(pool.claude.started().is_empty());
            assert!(pool
                .core
                .list_queued_turns(&chat.id)
                .await
                .unwrap()
                .is_empty());
            let draft = pool.core.chat_context(&chat.id).await.unwrap();
            assert!(draft.contains(if status == TaskStatus::Review {
                "finished"
            } else {
                "paused"
            }));
        }
    }

    #[tokio::test]
    async fn oversized_reply_preserves_the_question_and_short_approval() {
        use am_db::repos::agent_thread_message as messages;
        let pool = Pool::new(&[("Only", AgentKind::Codex)]).await;
        let chat = pool.chat().await;
        pool.send(&chat, Some("Discuss calendars")).await.unwrap();
        let chat = pool.settled(&chat, TaskStatus::Review).await;
        let turn = pool.core.list_thread_events(&chat.id).await.unwrap()[0]
            .turn_id
            .clone();
        dialogue::remember_window(&pool.core, &chat, AgentKind::Codex, 8192).await;
        let question = user_thread_event(&chat.id, &turn, "Как сгруппировать даты?", None);
        let proposal = map_thread_event(
            &chat.id,
            &turn,
            &NormalizedEvent::AssistantText {
                text: format!(
                    "{}По году или по месяцу. Предлагаю второй.",
                    "Я".repeat(8800)
                ),
            },
        );
        let approval = user_thread_event(&chat.id, &turn, "делай", None);
        for event in [&question, &proposal, &approval] {
            messages::insert(&pool.core.db.pool, event).await.unwrap();
        }
        let draft = pool.core.chat_context(&chat.id).await.unwrap();
        assert!(draft.contains("**User**\n> Как сгруппировать даты?\n\n**Assistant**\n> […]"));
        assert!(draft.contains("По году или по месяцу. Предлагаю второй.\n\n**User**\n> делай"));
    }

    #[tokio::test]
    async fn dialogue_keeps_proposals_and_their_replies_across_compaction() {
        use am_db::repos::agent_thread_message as messages;
        let pool = Pool::new(&[("Only", AgentKind::Codex)]).await;
        let chat = pool.chat().await;
        pool.send(&chat, Some("Discuss calendars")).await.unwrap();
        let chat = pool.settled(&chat, TaskStatus::Review).await;
        let turn = pool.core.list_thread_events(&chat.id).await.unwrap()[0]
            .turn_id
            .clone();
        let db = &pool.core.db.pool;
        let mut last = String::new();
        for i in 0..21 {
            let ev = user_thread_event(
                &chat.id,
                &turn,
                &format!("Alternative {i} {}", "data ".repeat(90)),
                None,
            );
            messages::insert(db, &ev).await.unwrap();
            last = ev.id;
        }
        let proposal = map_thread_event(
            &chat.id,
            &turn,
            &NormalizedEvent::AssistantText {
                text: "Which matters more, ordering or grouping?".into(),
            },
        );
        messages::insert(db, &proposal).await.unwrap();
        messages::insert(db, &user_thread_event(&chat.id, &turn, "The latter", None))
            .await
            .unwrap();
        messages::save_dialogue_digest(
            db,
            &chat.id,
            &last,
            "Rejected sorting because dates repeat.",
        )
        .await
        .unwrap();
        let complete = pool.core.chat_context(&chat.id).await.unwrap();
        assert!(complete.contains("Alternative 0 ") && complete.contains("Alternative 20 "));
        assert!(!complete.contains("Rejected sorting"));
        dialogue::remember_window(&pool.core, &chat, AgentKind::Codex, 2048).await;
        let short = pool.core.chat_context(&chat.id).await.unwrap();
        assert!(short.contains("Rejected sorting") && !short.contains("Alternative 20 "));
        assert!(short.contains(
            "**Assistant**\n> Which matters more, ordering or grouping?\n\n**User**\n> The latter"
        ));
        assert!(!short.contains("first unfinished step"));
        let roles = dialogue::context(
            &pool.core,
            &chat,
            AgentKind::Codex,
            Some("Explain"),
            None,
            None,
            true,
        )
        .await
        .unwrap()
        .native;
        assert_eq!(roles[roles.len() - 2].0, "assistant");
        assert_eq!(roles.last().unwrap(), &("user".into(), "The latter".into()));
        sqlx::query("DELETE FROM agent_thread_messages WHERE id=?")
            .bind(last)
            .execute(db)
            .await
            .unwrap();
        assert!(messages::dialogue_digest(db, &chat.id)
            .await
            .unwrap()
            .is_none());
    }

    #[tokio::test]
    async fn milestone_and_local_evidence_reach_the_next_account_without_extra_calls() {
        let pool = Pool::new(&[
            ("First", AgentKind::Codex),
            ("Second", AgentKind::ClaudeCode),
        ])
        .await;
        let mut chat = pool.chat().await;
        chat.rotate_accounts = Some(true);
        chat.objective = "Support leap years".into();
        chat.progress = "### Handoff old (completed)\n- Recent checks in order: npm test (failed)\n- Workspace changes (sample, may predate this turn): unrelated.txt\nRecent assistant updates (may be partial):\n> Superseded update".into();
        am_db::repos::agent_thread::save(&pool.core.db.pool, &chat)
            .await
            .unwrap();
        let report =
            "> **Calendar** Keep UTC to avoid date shifts. Edited dates.rs. Check February next.";
        let mut events = vec![NormalizedEvent::AssistantText {
            text: report.into(),
        }];
        for i in 0..5 {
            events.push(NormalizedEvent::AssistantText {
                text: format!("Later evidence {i}"),
            });
        }
        events.extend([
            NormalizedEvent::ToolUse {
                name: "Command".into(),
                call_id: Some("check".into()),
                input: json!({"command": "npm test"}),
            },
            NormalizedEvent::ToolResult {
                call_id: Some("check".into()),
                ok: true,
                summary: "PRIVATE_OUTPUT".into(),
            },
            NormalizedEvent::UsageLimitReached {
                reset_at: Some(now() + chrono::Duration::hours(1)),
            },
        ]);
        pool.codex.next_run_fails_with(events);
        pool.send(&chat, Some("Check the calendar")).await.unwrap();
        let child = successor(&pool, &chat).await;
        let draft = pool.core.chat_context(&child.id).await.unwrap();
        pool.core.run_thread_queued_continuations().await.unwrap();
        pool.settled(&child, TaskStatus::Review).await;
        let runs = pool.claude.started();
        assert_eq!(runs.len(), 1);
        assert_eq!(pool.codex.started().len(), 1);
        assert!(!pool.codex.started()[0].prompt.contains("At milestones"));
        for text in [&draft, &runs[0].prompt] {
            assert_eq!(
                text.matches("Keep UTC to avoid date shifts").count(),
                1,
                "{text}"
            );
            assert!(text.contains("Later evidence 4") && text.contains("Check February next."));
            assert!(text.contains("npm test (succeeded)"));
            assert!(
                text.contains(r#""status":"succeeded""#) && text.contains(r#""tool":"Command""#)
            );
            for old in [
                "unrelated.txt",
                "npm test (failed)",
                "PRIVATE_OUTPUT",
                "Superseded update",
                "### Handoff",
            ] {
                assert!(!text.contains(old), "{text}");
            }
        }
    }

    #[tokio::test]
    async fn continuation_survives_long_turns_empty_retries_and_legacy_history() {
        let pool = Pool::new(&[
            ("First", AgentKind::Codex),
            ("Second", AgentKind::Codex),
            ("Third", AgentKind::ClaudeCode),
        ])
        .await;
        let unrelated = pool.chat().await;
        pool.send(&unrelated, Some("OTHER_CHAT")).await.unwrap();
        pool.settled(&unrelated, TaskStatus::Review).await;
        let task = pool.chat().await;
        pool.send(&task, Some("Сохрани все черновики"))
            .await
            .unwrap();
        let mut task = pool.settled(&task, TaskStatus::Review).await;
        task.progress = "Old checkpoint without user messages".into();
        task.rotate_accounts = Some(true);
        am_db::repos::agent_thread::save(&pool.core.db.pool, &task)
            .await
            .unwrap();

        let mut events = vec![
            NormalizedEvent::AssistantText {
                text: "Draft storage migrated".into(),
            },
            NormalizedEvent::FileChanged {
                path: "src/late.rs".into(),
                change: am_agents::ChangeKind::Modified,
            },
            NormalizedEvent::PlanUpdated {
                steps: vec![
                    am_agents::PlanStep {
                        step: "Update storage".into(),
                        status: "completed".into(),
                    },
                    am_agents::PlanStep {
                        step: "Restore tabs".into(),
                        status: "inProgress".into(),
                    },
                    am_agents::PlanStep {
                        step: "Test restart".into(),
                        status: "pending".into(),
                    },
                ],
            },
        ];
        events.extend((0..80).map(|_| NormalizedEvent::ToolResult {
            call_id: None,
            ok: true,
            summary: "PRIVATE_OUTPUT".into(),
        }));
        events.extend([
            NormalizedEvent::ToolUse {
                call_id: Some("last".into()),
                name: "Command".into(),
                input: json!({"command": "cargo test -- PRIVATE_FLAG"}),
            },
            NormalizedEvent::AssistantTextDelta {
                delta: format!("{}Последняя проверка", "я".repeat(12_000)),
            },
            NormalizedEvent::UsageLimitReached {
                reset_at: Some(now() + chrono::Duration::hours(1)),
            },
        ]);
        pool.codex.next_run_fails_with(events);
        let message = r#"Finish this<octoai-attachments>[{"name":"a.png","mime":"image/png","data":"aGVsbG8="}]</octoai-attachments>"#;
        pool.send(&task, Some(message)).await.unwrap();
        let second = successor(&pool, &task).await;
        pool.codex.next_run_fails_with(vec![refused(REVOKED)]);
        pool.core.run_thread_queued_continuations().await.unwrap();
        let third = successor(&pool, &second).await;
        assert_eq!(third.progress, second.progress);
        assert_eq!(third.next_actions, second.next_actions);
        assert!(!third.progress.contains("aGVsbG8="));
        pool.core.run_thread_queued_continuations().await.unwrap();
        pool.settled(&third, TaskStatus::Review).await;
        let runs = pool.claude.started();
        let prompt = &runs[0].prompt;
        for expected in [
            "Сохрани все черновики",
            "Draft storage migrated",
            "src/late.rs",
            "Update storage",
            "In progress: Restore tabs",
            "Pending: Test restart",
            "cargo test (outcome unknown)",
            "Последняя проверка",
            "Finish this",
        ] {
            assert_eq!(prompt.matches(expected).count(), 1, "{expected}");
        }
        assert!(!prompt.contains("PRIVATE_"));
        assert!(!prompt.contains("OTHER_CHAT"));
        assert_eq!(am_agents::attachments::unpack(prompt).unwrap().1.len(), 1);
        assert!(prompt.contains("**User**\n> Finish this"));
        assert!(!prompt.contains("Current user request:"));
        assert!(prompt.contains("## Automatic continuation"));
        assert!(prompt.contains("outcome is unknown"));
        assert!(prompt.contains(r#""status":"unknown""#));
        assert!(prompt.contains("interrupted_work"));
        assert_eq!(pool.codex.started().len(), 4);
        assert_eq!(runs.len(), 1);
        for chat in [&second, &third] {
            assert!(pool
                .core
                .list_queued_turns(&chat.id)
                .await
                .unwrap()
                .is_empty());
            assert!(!pool
                .core
                .list_thread_events(&chat.id)
                .await
                .unwrap()
                .iter()
                .any(|e| e.role == "user"));
        }
        assert!(pool
            .core
            .get_agent_thread(&third.id)
            .await
            .unwrap()
            .unwrap()
            .active_request_id
            .is_none());
    }

    #[tokio::test]
    async fn a_provider_notice_alone_retries_the_unstarted_request_verbatim() {
        let pool = Pool::new(&[("Only", AgentKind::Codex), ("Next", AgentKind::ClaudeCode)]).await;
        let mut task = pool.chat().await;
        task.rotate_accounts = Some(true);
        am_db::repos::agent_thread::save(&pool.core.db.pool, &task)
            .await
            .unwrap();
        let request = "Проверь второй файл";
        pool.codex.next_run_fails_with(vec![
            NormalizedEvent::AssistantText {
                text: "Usage limit reached".into(),
            },
            NormalizedEvent::UsageLimitReached {
                reset_at: Some(now() + chrono::Duration::hours(1)),
            },
        ]);
        pool.send(&task, Some(request)).await.unwrap();
        let child = successor(&pool, &task).await;
        assert_eq!(
            pool.core.list_queued_turns(&child.id).await.unwrap()[0].message,
            request
        );
        pool.core.run_thread_queued_continuations().await.unwrap();
        pool.settled(&child, TaskStatus::Review).await;
        let runs = pool.claude.started();
        assert!(runs[0]
            .prompt
            .contains(&format!("Current user request:\n{request}")));
        assert!(!runs[0].prompt.contains("Automatic continuation"));
        assert_eq!(runs[0].prompt.matches(request).count(), 1);
        let draft = pool.core.chat_context(&child.id).await.unwrap();
        assert_eq!(draft.matches(request).count(), 1);
    }

    #[tokio::test]
    async fn new_input_takes_priority_over_work_in_progress_across_a_switch() {
        let pool = Pool::new(&[("Only", AgentKind::Codex), ("Next", AgentKind::ClaudeCode)]).await;
        let mut task = pool.chat().await;
        task.rotate_accounts = Some(true);
        am_db::repos::agent_thread::save(&pool.core.db.pool, &task)
            .await
            .unwrap();
        let old = "Оформи отчёт";
        let new = "Остановись, покажи черновик";
        am_db::repos::queued_turn::enqueue(
            &pool.core.db.pool,
            &task.id,
            AgentKind::Codex,
            "read_only",
            new,
            None,
        )
        .await
        .unwrap();
        pool.codex.next_run_fails_with(vec![
            NormalizedEvent::FileChanged {
                path: "draft.md".into(),
                change: am_agents::ChangeKind::Created,
            },
            NormalizedEvent::UsageLimitReached {
                reset_at: Some(now() + chrono::Duration::hours(1)),
            },
        ]);
        pool.send(&task, Some(old)).await.unwrap();
        let child = successor(&pool, &task).await;
        let waiting = pool.core.list_queued_turns(&child.id).await.unwrap();
        assert_eq!(waiting.len(), 1);
        assert_eq!(waiting[0].message, new);
        pool.core.run_thread_queued_continuations().await.unwrap();
        pool.settled(&child, TaskStatus::Review).await;
        let runs = pool.claude.started();
        assert_eq!(runs.len(), 1);
        let (history, current) = runs[0]
            .prompt
            .split_once("Current user request:\n")
            .unwrap();
        assert!(history.contains(old) && history.contains("draft.md"));
        assert!(current.starts_with(new) && !current.contains(old));
        assert!(!runs[0].prompt.contains("Automatic continuation"));
    }

    #[tokio::test]
    async fn native_retry_after_work_uses_the_session_without_replaying_user_text() {
        let pool = Pool::new(&[("Only", AgentKind::Codex)]).await;
        let chat = pool.chat().await;
        pool.codex.next_run_fails_with(vec![
            NormalizedEvent::SessionStarted {
                session_id: "native-id".into(),
            },
            NormalizedEvent::ToolUse {
                name: "Command".into(),
                call_id: Some("last".into()),
                input: json!({"command": "npm test"}),
            },
            NormalizedEvent::Error {
                message: "provider crashed".into(),
                retryable: true,
            },
        ]);
        pool.send(&chat, Some("Test the changes once"))
            .await
            .unwrap();
        let waiting = pool.settled(&chat, TaskStatus::Queued).await;
        assert!(pool
            .core
            .list_queued_turns(&chat.id)
            .await
            .unwrap()
            .is_empty());
        assert!(waiting.active_request_id.is_some());
        pool.core.retries.end_pause(&chat.id);
        pool.core.run_thread_queued_continuations().await.unwrap();
        pool.settled(&chat, TaskStatus::Review).await;
        let runs = pool.codex.started();
        assert_eq!(runs.len(), 2);
        let prompt = &runs[1].prompt;
        assert!(prompt.contains("Automatic continuation") && prompt.contains("outcome is unknown"));
        assert!(!prompt.contains("Test the changes once"), "{prompt}");
    }

    #[tokio::test]
    async fn claude_plan_and_check_status_survive_a_long_tool_log() {
        let pool = Pool::new(&[
            ("First", AgentKind::ClaudeCode),
            ("Second", AgentKind::Codex),
        ])
        .await;
        let mut task = pool.chat().await;
        task.rotate_accounts = Some(true);
        task.active_agent = Some(AgentKind::ClaudeCode);
        task.preferred_agent = Some(AgentKind::ClaudeCode);
        am_db::repos::agent_thread::save(&pool.core.db.pool, &task)
            .await
            .unwrap();
        let mut events = vec![NormalizedEvent::ToolUse {
            call_id: Some("plan".into()),
            name: "TodoWrite".into(),
            input: json!({"todos": [
                {"content": "Check drafts", "status": "in_progress"},
                {"content": "Verify queue", "status": "pending"}
            ]}),
        }];
        events.extend((0..70).map(|_| NormalizedEvent::ToolResult {
            call_id: None,
            ok: true,
            summary: "PRIVATE_OUTPUT".into(),
        }));
        events.extend([
            NormalizedEvent::ToolUse {
                call_id: Some("test".into()),
                name: "Bash".into(),
                input: json!({"command": "npm test"}),
            },
            NormalizedEvent::ToolResult {
                call_id: Some("test".into()),
                ok: false,
                summary: "PRIVATE_OUTPUT".repeat(3000),
            },
            NormalizedEvent::UsageLimitReached {
                reset_at: Some(now() + chrono::Duration::hours(1)),
            },
        ]);
        pool.claude.next_run_fails_with(events);
        pool.send(&task, Some("Fix drafts")).await.unwrap();
        let next = successor(&pool, &task).await;
        assert_eq!(pool.claude.started().len(), 1);
        assert!(
            next.next_actions.contains("In progress: Check drafts"),
            "{}",
            next.next_actions
        );
        assert!(next.next_actions.contains("Pending: Verify queue"));
        assert!(next.progress.contains("npm test (failed)"));
        assert!(!next.progress.contains("PRIVATE_OUTPUT"));
    }

    #[test]
    fn rolling_checkpoint_keeps_whole_entries_and_stays_within_the_byte_limit() {
        let old = format!("### Handoff old\n{}", "я".repeat(10_000));
        let latest = format!("### Handoff new\n{}", "🦀".repeat(500));
        let saved = append_thread_progress(&old, &latest);
        assert!(saved.len() <= 20 * 1024);
        assert!(saved.ends_with(&latest));
        assert!(!saved.contains('я'));
    }

    #[tokio::test]
    async fn continuation_keeps_corrections_checks_and_the_latest_request_without_tool_output() {
        let pool = Pool::new(&[
            ("First", AgentKind::Codex),
            ("Second", AgentKind::ClaudeCode),
        ])
        .await;
        let mut original = pool.chat().await;
        original.rotate_accounts = Some(true);
        original.objective = "Improve the chat history".into();
        original.decisions = "Keep the local database".into();
        original.open_questions = "Does the narrow layout fit?".into();
        am_db::repos::agent_thread::save(&pool.core.db.pool, &original)
            .await
            .unwrap();
        pool.codex.next_run_reports(vec![
            NormalizedEvent::AssistantText {
                text: "The sidebar is complete".into(),
            },
            NormalizedEvent::ToolUse {
                call_id: Some("check".into()),
                name: "shell".into(),
                input: json!({"command": "npm test -- --sensitive-argument"}),
            },
            NormalizedEvent::ToolResult {
                call_id: Some("check".into()),
                ok: true,
                summary: "PRIVATE_TERMINAL_OUTPUT".into(),
            },
        ]);
        pool.send(&original, Some("Use editor tabs, keep the sidebar"))
            .await
            .unwrap();
        pool.settled(&original, TaskStatus::Review).await;
        pool.codex.next_run_fails_to_start("could not launch CLI");
        pool.send(&original, Some("Finish the narrow layout"))
            .await
            .unwrap();
        let second = successor(&pool, &original).await;
        pool.core.run_thread_queued_continuations().await.unwrap();
        pool.settled(&second, TaskStatus::Review).await;
        let runs = pool.claude.started();
        let prompt = &runs[0].prompt;
        for text in [
            "Improve the chat history",
            "Keep the local database",
            "Use editor tabs, keep the sidebar",
            "The sidebar is complete",
            "npm test (succeeded)",
            "Finish the narrow layout",
            "Does the narrow layout fit?",
        ] {
            assert!(prompt.contains(text), "{text} missing from {prompt}");
        }
        assert!(!prompt.contains("PRIVATE_TERMINAL_OUTPUT"));
        assert!(!prompt.contains("sensitive-argument"));
        assert!(!prompt.contains("could not launch CLI"));
    }

    #[tokio::test]
    async fn chat_rotation_waits_after_all_providers_fail_and_respects_stop() {
        let pool = Pool::new(&[
            ("First", AgentKind::Codex),
            ("Second", AgentKind::ClaudeCode),
        ])
        .await;
        let mut original = pool.chat().await;
        original.rotate_accounts = Some(true);
        am_db::repos::agent_thread::save(&pool.core.db.pool, &original)
            .await
            .unwrap();
        pool.codex.next_run_fails_with(vec![NormalizedEvent::Error {
            message: "provider crashed".into(),
            retryable: false,
        }]);
        pool.send(&original, Some("Continue the task"))
            .await
            .unwrap();
        let second = successor(&pool, &original).await;
        assert_eq!(second.active_agent, Some(AgentKind::ClaudeCode));
        pool.claude
            .next_run_fails_with(vec![NormalizedEvent::NetworkUnavailable {
                message: "offline".into(),
            }]);
        pool.core.run_thread_queued_continuations().await.unwrap();
        let waiting = pool.settled(&second, TaskStatus::WaitingForLimit).await;
        assert_eq!(waiting.handoff_state, "retrying_after_error");
        pool.core.run_thread_reset_continuations().await.unwrap();
        pool.core.stop_agent_thread(&second.id).await.unwrap();
        pool.core.run_thread_reset_continuations().await.unwrap();
        assert_eq!(pool.core.list_agent_threads(None).await.unwrap().len(), 2);
        assert_eq!(pool.claude.started().len(), 1);
        assert_eq!(pool.codex.started().len(), 1);
    }

    #[tokio::test]
    async fn a_pinned_chat_waits_for_its_account_after_a_revoked_sign_in() {
        let pool = Pool::new(&[("First", AgentKind::Codex), ("Second", AgentKind::Codex)]).await;
        let chat = pool.chat().await;
        let id = &pool.accounts[0].id;
        pool.core
            .update_agent_thread(
                &chat.id,
                AgentThreadUpdate {
                    rotate_accounts: Some(false),
                    account_route: None,
                    pinned_account_id: Some(id.clone()),
                    ..Default::default()
                },
            )
            .await
            .unwrap();
        pool.codex.next_run_fails_with(vec![refused(REVOKED)]);
        pool.send(&chat, Some("One")).await.unwrap();
        // WaitingForLimit is published before fallback finishes selecting a route.
        let reported = pool.activity(&chat, "provider_account.rejected").await;
        assert!(reported[0]["next"].is_null());
        let saved = pool.settled(&chat, TaskStatus::WaitingForLimit).await;
        assert_eq!(saved.handoff_state, "waiting_for_sign_in");
        assert_eq!(saved.pinned_account_id.as_ref(), Some(id));
        assert_eq!(pool.codex.started().len(), 1);
    }

    #[tokio::test]
    async fn a_revoked_sign_in_hands_the_message_to_the_next_account() {
        let pool = Pool::new(&[
            ("Work", AgentKind::Codex),
            ("Second", AgentKind::Codex),
            ("Claude", AgentKind::ClaudeCode),
        ])
        .await;
        let chat = pool.chat().await;
        pool.codex.next_run_fails_with(vec![refused(REVOKED)]);
        pool.send(&chat, Some("Fix the bug")).await.unwrap();
        let saved = pool.settled(&chat, TaskStatus::Review).await;

        // The second account got the same message and the model of the user.
        let runs = pool.codex.started();
        let used: Vec<_> = runs.iter().map(|run| run.account_id.clone()).collect();
        assert_eq!(
            used,
            [
                Some(pool.accounts[0].id.clone()),
                Some(pool.accounts[1].id.clone())
            ]
        );
        for run in &runs {
            assert!(run.prompt.contains("Fix the bug"));
            assert_eq!(run.model.as_deref(), Some("chosen-by-the-user"));
        }
        assert_eq!(
            saved.provider_account_id.as_ref(),
            Some(&pool.accounts[1].id)
        );
        assert_eq!(saved.original_agent, None);
        let messages =
            am_db::repos::agent_thread_message::list_for_thread(&pool.core.db.pool, &chat.id)
                .await
                .unwrap();
        let shown = messages.iter().filter(|event| event.role == "user").count();
        assert_eq!(shown, 1);

        let status = pool.status(0).await;
        assert!(!status.authenticated && !status.active);
        assert_eq!(status.problem.unwrap().kind, REVOKED);
        assert!(pool.status(1).await.active);
        let reported = pool.activity(&chat, "provider_account.rejected").await;
        assert_eq!(reported.len(), 1);
        assert_eq!(reported[0]["name"], "Work");
        assert_eq!(reported[0]["reason"], "sign_in");
        assert_eq!(reported[0]["notify"], true);
        assert_eq!(reported[0]["next"]["name"], "Second");
        let switched = pool.activity(&chat, "thread.account_switched").await;
        assert_eq!(switched[0]["from_name"], "Work");
        assert_eq!(switched[0]["to_name"], "Second");
        assert_eq!(switched[0]["reason"], "sign_in");

        // The second one is refused too. Only Claude is left, with its profile.
        pool.codex.next_run_fails_with(vec![refused(REVOKED)]);
        pool.send(&saved, Some("Now the tests")).await.unwrap();
        for _ in 0..500 {
            if !pool.claude.started().is_empty() {
                break;
            }
            tokio::time::sleep(std::time::Duration::from_millis(10)).await;
        }
        let saved = pool.settled(&chat, TaskStatus::Review).await;
        let run = &pool.claude.started()[0];
        assert!(run.prompt.contains("Now the tests"));
        assert_eq!(run.model.as_deref(), Some("claude-profile"));
        assert_eq!(saved.active_agent, Some(AgentKind::ClaudeCode));
        assert_eq!(saved.original_model.as_deref(), Some("chosen-by-the-user"));
    }

    #[tokio::test]
    async fn work_waits_for_a_new_sign_in_and_then_goes_on() {
        let pool = Pool::new(&[("Only one", AgentKind::Codex)]).await;
        let chat = pool.chat().await;
        pool.codex.next_run_fails_with(vec![refused(REVOKED)]);
        pool.send(&chat, Some("Fix the bug")).await.unwrap();
        // The report is the last thing a refused run does.
        let reported = pool.activity(&chat, "provider_account.rejected").await;
        assert!(reported[0]["next"].is_null() && reported[0]["notify"] == true);
        let saved = pool.settled(&chat, TaskStatus::WaitingForLimit).await;
        assert_eq!(saved.handoff_state, "waiting_for_sign_in");
        assert_eq!(saved.limit_reset_at, None);

        // Nothing can run yet, and the same refusal is no news.
        pool.core.run_thread_reset_continuations().await.unwrap();
        assert_eq!(pool.codex.started().len(), 1);
        let run = RunAccount {
            id: pool.accounts[0].id.clone(),
            sign_in: None,
        };
        let again = pool
            .core
            .record_account_refusal(&run, REVOKED, "revoked")
            .await;
        assert!(!again.is_news && !again.outdated);

        pool.sign_in(0, "signed in again");
        let status = pool.status(0).await;
        assert!(status.authenticated && status.active && status.problem.is_none());
        pool.core.run_thread_reset_continuations().await.unwrap();
        pool.settled(&chat, TaskStatus::Review).await;
        assert!(pool.codex.started()[1].prompt.contains("Fix the bug"));
    }

    #[tokio::test]
    async fn an_account_that_was_signed_in_again_during_the_run_goes_on_at_once() {
        let pool = Pool::new(&[("Only one", AgentKind::Codex)]).await;
        let run = RunAccount {
            id: pool.accounts[0].id.clone(),
            sign_in: Some("1:1".into()),
        };
        let refusal = pool
            .core
            .record_account_refusal(&run, REVOKED, "revoked")
            .await;
        assert!(refusal.outdated && !refusal.is_news);
        assert!(pool.status(0).await.authenticated);
        // Only once: a sign-in that keeps being refused is not usable.
        let refusal = pool
            .core
            .record_account_refusal(&run, REVOKED, "revoked")
            .await;
        assert!(!refusal.outdated && refusal.is_news);
        assert!(!pool.status(0).await.authenticated);
    }

    #[tokio::test]
    async fn work_that_nobody_watches_never_stops_because_of_a_sign_in() {
        let pool = Pool::new(&[
            ("Work", AgentKind::Codex),
            ("Claude", AgentKind::ClaudeCode),
        ])
        .await;
        let account = &pool.accounts[0];
        let home = pool.core.account_home(account).unwrap();
        let run = RunAccount {
            id: account.id.clone(),
            sign_in: crate::account_health::sign_in_stamp(account, home.as_deref()),
        };
        let refusal = pool
            .core
            .record_account_refusal(&run, REVOKED, "revoked")
            .await;
        assert!(refusal.is_news);

        // Another chat refused the account. This one finds out before it runs.
        let chat = pool.chat().await;
        pool.send(&chat, Some("Fix the bug")).await.unwrap();
        pool.settled(&chat, TaskStatus::Review).await;
        assert!(pool.codex.started().is_empty());
        assert!(pool.claude.started()[0].prompt.contains("Fix the bug"));

        // Claude is signed out as well. Work waits, a message is given back.
        pool.core.answer_account_probe(&pool.accounts[1], false);
        let chat = pool.chat().await;
        pool.send(&chat, None).await.unwrap();
        let saved = pool.settled(&chat, TaskStatus::WaitingForLimit).await;
        assert_eq!(saved.handoff_state, "waiting_for_sign_in");
        let error = pool.send(&chat, Some("Go on")).await.unwrap_err();
        assert!(error.to_string().contains("Sign in again"), "{error}");
        assert!(pool
            .core
            .list_queued_turns(&chat.id)
            .await
            .unwrap()
            .is_empty());
    }

    #[tokio::test]
    async fn a_blocked_organization_is_skipped_for_hours_and_can_be_retried_by_hand() {
        let pool = Pool::new(&[
            ("Blocked", AgentKind::Codex),
            ("Claude", AgentKind::ClaudeCode),
        ])
        .await;
        let chat = pool.chat().await;
        pool.codex
            .next_run_fails_with(vec![refused(am_proto::AccountProblemKind::Blocked)]);
        pool.send(&chat, Some("Fix the bug")).await.unwrap();
        pool.settled(&chat, TaskStatus::Review).await;
        assert_eq!(pool.claude.started().len(), 1);
        let status = pool.status(0).await;
        assert!(status.authenticated);
        assert_eq!(status.availability, AvailabilityState::Limited);
        assert!(status.reset_at.unwrap() > chrono::Utc::now() + chrono::Duration::hours(5));

        pool.core
            .activate_provider_account(&pool.accounts[0].id)
            .await
            .unwrap();
        let status = pool.status(0).await;
        assert!(status.active && status.problem.is_none());
    }

    #[test]
    fn a_chat_gets_its_own_model_back_when_it_returns_to_its_provider() {
        let mut thread = test_thread();
        thread.active_agent = Some(AgentKind::Codex);
        thread.model = Some("gpt-chosen".into());
        thread.reasoning = Some("high".into());
        let profile = |model: &str| (Some(model.to_string()), Some("max".to_string()));
        move_thread_to_agent(
            &mut thread,
            AgentKind::Codex,
            AgentKind::Codex,
            profile("x"),
        );
        assert_eq!(thread.model.as_deref(), Some("gpt-chosen"));
        assert_eq!(thread.fallback_agent, None);
        move_thread_to_agent(
            &mut thread,
            AgentKind::Codex,
            AgentKind::ClaudeCode,
            profile("claude-default"),
        );
        assert_eq!(thread.model.as_deref(), Some("claude-default"));
        assert_eq!(thread.reasoning.as_deref(), Some("max"));
        assert_eq!(thread.original_agent, Some(AgentKind::Codex));
        move_thread_to_agent(
            &mut thread,
            AgentKind::ClaudeCode,
            AgentKind::Codex,
            profile("gpt-default"),
        );
        assert_eq!(thread.model.as_deref(), Some("gpt-chosen"));
        assert_eq!(thread.reasoning.as_deref(), Some("high"));
        assert_eq!(thread.original_agent, None);
        assert_eq!(thread.fallback_agent, None);
    }

    #[tokio::test]
    async fn stream_bursts_are_coalesced_and_final_text_survives_channel_close() {
        let core = crate::test_core().await;
        let thread = core
            .create_agent_thread(NewAgentThread {
                title: "Streaming test".into(),
                ..Default::default()
            })
            .await
            .unwrap();
        let turn = am_db::repos::agent_turn::create(
            &core.db.pool,
            &thread.id,
            AgentKind::Codex,
            "read_only",
            ExecutionBackend::Host,
            None,
            None,
            None,
            None,
            None,
            ModelTargetKind::default(),
            None,
            None,
            None,
            None,
            None,
            None,
        )
        .await
        .unwrap();
        let (tx, rx) = tokio::sync::mpsc::channel(2048);
        for _ in 0..1000 {
            tx.send(NormalizedEvent::AssistantTextDelta { delta: "x".into() })
                .await
                .unwrap();
        }
        drop(tx);
        let since = core.events.latest_seq();
        let started = std::time::Instant::now();
        let permit = core.sessions.try_acquire(None).unwrap();
        core.consume_agent_thread_turn(
            turn.id.clone(),
            thread.id,
            AgentKind::Codex,
            rx,
            permit,
            None,
            None,
            None,
            None,
            None,
            None,
        )
        .await;
        let replay = core.events.replay_since(since);
        let snapshots: Vec<_> = replay
            .events
            .iter()
            .filter_map(|event| match &event.event {
                AppEvent::AgentThreadEvent(event) if event.role == "assistant" => Some(event),
                _ => None,
            })
            .collect();
        assert_eq!(snapshots.first().unwrap().text.as_deref(), Some("x"));
        assert_eq!(
            snapshots.last().unwrap().text.as_deref(),
            Some("x".repeat(1000).as_str())
        );
        assert_eq!(snapshots.last().unwrap().data["streaming"], false);
        assert!(
            snapshots.len() < 100,
            "burst should not emit one snapshot per token"
        );
        let saved = am_db::repos::agent_thread_message::list_for_turn(&core.db.pool, &turn.id)
            .await
            .unwrap();
        let saved_text = saved
            .iter()
            .find(|event| event.role == "assistant")
            .unwrap();
        assert_eq!(saved_text.text, snapshots.last().unwrap().text);
        assert_eq!(saved_text.data["streaming"], false);
        assert!(saved.iter().any(|event| event.kind == "error"));
        assert_eq!(
            am_db::repos::agent_turn::get(&core.db.pool, &turn.id)
                .await
                .unwrap()
                .unwrap()
                .state,
            SessionState::Failed
        );
        eprintln!(
            "1000 deltas: {} IPC snapshots, {:?}",
            snapshots.len(),
            started.elapsed()
        );
    }
    #[test]
    fn failed_provider_turn_does_not_become_a_new_user_task() {
        let error = map_thread_event(
            "thread",
            "turn",
            &NormalizedEvent::Error {
                message: "{\"error\":{\"message\":\"unsupported model\"}}".into(),
                retryable: false,
            },
        );
        let events = vec![error];
        let summary =
            build_thread_handoff_summary(AgentKind::Codex, SessionStatus::Failed, &events);
        assert!(!summary.contains("unsupported model"));
        assert!(!summary.contains("Last error:"));
        assert!(!summary.contains("Continue the user's request"));
        let actions = thread_next_actions(SessionStatus::Failed, &events);
        assert!(!actions.contains("Investigate the last failure"));
        assert!(actions.is_empty());
        let prompt = build_thread_resume_prompt(&test_thread(), true);
        assert!(!prompt.contains("Read TASK_CONTEXT.md"));
        assert!(prompt.contains("Do not narrate the handoff"));
        assert!(!prompt.contains("Current user request:"));
        let followup = build_thread_followup_prompt(&test_thread(), "Keep going");
        assert!(followup.starts_with("Keep going\n\n"));
        assert!(followup.contains("ongoing conversation"));
    }

    #[tokio::test]
    async fn account_switch_context_preserves_the_latest_user_request() {
        let core = crate::test_core().await;
        let thread = core
            .create_agent_thread(NewAgentThread {
                title: "Continuity test".into(),
                objective: Some("Original request".into()),
                ..Default::default()
            })
            .await
            .unwrap();
        let turn = am_db::repos::agent_turn::create(
            &core.db.pool,
            &thread.id,
            AgentKind::Codex,
            "read_only",
            ExecutionBackend::Host,
            None,
            None,
            None,
            None,
            None,
            ModelTargetKind::default(),
            None,
            None,
            None,
            None,
            None,
            None,
        )
        .await
        .unwrap();
        assert!(
            am_db::repos::agent_thread_message::latest_user_message(&core.db.pool, &thread.id)
                .await
                .unwrap()
                .is_none()
        );
        for text in ["Original request", "Continue fixing the search results"] {
            let event = user_thread_event(&thread.id, &turn.id, text, None);
            am_db::repos::agent_thread_message::insert(&core.db.pool, &event)
                .await
                .unwrap();
        }
        let error = map_thread_event(
            &thread.id,
            &turn.id,
            &NormalizedEvent::Error {
                message: "Unsupported model".into(),
                retryable: false,
            },
        );
        am_db::repos::agent_thread_message::insert(&core.db.pool, &error)
            .await
            .unwrap();
        let latest =
            am_db::repos::agent_thread_message::latest_user_message(&core.db.pool, &thread.id)
                .await
                .unwrap()
                .unwrap();
        assert_eq!(
            latest.text.as_deref(),
            Some("Continue fixing the search results")
        );
        assert!(am_db::repos::agent_thread_message::latest_user_message(
            &core.db.pool,
            "another-thread"
        )
        .await
        .unwrap()
        .is_none());
    }
    #[test]
    fn repeated_handoffs_preserve_repository_instructions_without_accumulating_context() {
        let original = "# Project rules\nRun the search tests before finishing.\n";
        let first = merge_instruction_context(original, "First request\n");
        let next = merge_instruction_context(&first, "Second request\n");
        assert!(next.ends_with(original));
        assert!(!next.contains("First request"));
        assert_eq!(
            next.matches("<!-- OctoAI-Infinite session context start -->")
                .count(),
            1
        );
        assert_eq!(merge_instruction_context(&next, "Second request\n"), next);
        let legacy = "# OctoAI-Infinite Session Context\n\nSession: Old generated task\n";
        assert!(!merge_instruction_context(legacy, "Current task").contains("Old generated task"));
        let prior = "<!-- Prior session context start -->\n# Prior Session Context\n\nInternal continuity for the existing task.\n<!-- Prior session context end -->\n";
        let migrated = merge_instruction_context(&format!("{prior}{original}"), "Current task");
        assert!(!migrated.contains("Prior"));
        assert!(migrated.ends_with(original));
    }
    #[tokio::test]
    async fn codex_steer_echoes_once_and_never_queues_rejected_or_unknown_input() {
        use am_agents::SteerResult::*;
        let core = crate::test_core().await;
        let thread = core
            .create_agent_thread(NewAgentThread {
                title: "Steering".into(),
                ..Default::default()
            })
            .await
            .unwrap();
        let turn = am_db::repos::agent_turn::create(
            &core.db.pool,
            &thread.id,
            AgentKind::Codex,
            "read_only",
            ExecutionBackend::Host,
            None,
            None,
            None,
            None,
            None,
            ModelTargetKind::default(),
            None,
            None,
            None,
            None,
            None,
            None,
        )
        .await
        .unwrap();
        let (cancel, _cancelled) = tokio::sync::oneshot::channel();
        let (tx, mut rx) = tokio::sync::mpsc::unbounded_channel();
        core.sessions
            .register(
                &thread.id,
                am_agents::SessionControl::with_codex_steer(cancel, tx),
            )
            .await;
        let send = |text: &'static str, target: Option<String>| {
            core.send_thread_message(
                &thread.id,
                AgentKind::Codex,
                PermissionPolicy::ReadOnly,
                text.into(),
                Some(format!("id-{text}")),
                target,
            )
        };
        let active = Some(turn.id.clone());
        for (text, result) in [
            ("now", Accepted),
            ("later", Rejected),
            ("unknown", Unconfirmed),
        ] {
            let (outcome, ()) = tokio::join!(send(text, active.clone()), async {
                let request = tokio::time::timeout(std::time::Duration::from_secs(2), rx.recv())
                    .await
                    .unwrap()
                    .unwrap();
                assert_eq!(request.instruction, text);
                request.reply.unwrap().send(result).unwrap();
            });
            match text {
                "now" => assert_eq!(outcome.unwrap(), active),
                _ => assert!(outcome.is_err()),
            }
        }
        assert!(send("explicit", None).await.is_err());
        assert!(send("stale", Some("old".into())).await.is_err());
        assert!(rx.try_recv().is_err());
        let events = core.list_thread_events(&thread.id).await.unwrap();
        assert_eq!(events.len(), 1);
        assert_eq!(events[0].turn_id, turn.id);
        assert_eq!(events[0].client_message_id.as_deref(), Some("id-now"));
        let accepted =
            am_db::repos::agent_thread_message::checkpoint_events(&core.db.pool, &turn.id)
                .await
                .unwrap();
        assert!(checkpoint::work_started(AgentKind::Codex, &accepted));
        assert!(core.list_queued_turns(&thread.id).await.unwrap().is_empty());
    }

    #[tokio::test]
    async fn racing_followup_waits_for_startup_then_returns_to_the_composer() {
        let core = crate::test_core().await;
        let thread = core
            .create_agent_thread(NewAgentThread {
                title: "Race test".into(),
                ..Default::default()
            })
            .await
            .unwrap();
        let launch = core.sessions.lock_start(&thread.id).await;
        let worker = {
            let core = core.clone();
            let id = thread.id.clone();
            tokio::spawn(async move {
                core.run_agent_thread_with_client_message(
                    &id,
                    AgentKind::Codex,
                    PermissionPolicy::ReadOnly,
                    Some("Then check the tests".into()),
                    None,
                    Some("followup-id".into()),
                )
                .await
            })
        };
        tokio::task::yield_now().await;
        assert!(!worker.is_finished());
        let (cancel, _cancel_rx) = tokio::sync::oneshot::channel();
        core.sessions
            .register(&thread.id, am_agents::SessionControl::new(cancel))
            .await;
        drop(launch);
        let result = tokio::time::timeout(std::time::Duration::from_secs(2), worker)
            .await
            .unwrap()
            .unwrap();
        assert!(matches!(result, Err(CoreError::NeedsUser(_))));
        assert!(core.list_queued_turns(&thread.id).await.unwrap().is_empty());
        core.sessions.remove(&thread.id).await;
    }

    #[tokio::test]
    async fn terminal_events_release_capacity_even_if_the_adapter_keeps_its_channel_open() {
        for (status, expected) in [
            (SessionStatus::Completed, TaskStatus::Review),
            (SessionStatus::Interrupted, TaskStatus::Paused),
        ] {
            let core = crate::test_core().await;
            let thread = core
                .create_agent_thread(NewAgentThread {
                    title: "New chat".into(),
                    auto_title: true,
                    ..Default::default()
                })
                .await
                .unwrap();
            let turn = am_db::repos::agent_turn::create(
                &core.db.pool,
                &thread.id,
                AgentKind::Codex,
                "read_only",
                ExecutionBackend::Host,
                None,
                None,
                None,
                None,
                None,
                ModelTargetKind::default(),
                None,
                None,
                None,
                None,
                None,
                None,
            )
            .await
            .unwrap();
            let (tx, rx) = tokio::sync::mpsc::channel(8);
            tx.send(NormalizedEvent::AssistantTextDelta {
                delta: "Partial text".into(),
            })
            .await
            .unwrap();
            tx.send(NormalizedEvent::AssistantTextDelta {
                delta: " that grows".into(),
            })
            .await
            .unwrap();
            if status == SessionStatus::Completed {
                tx.send(NormalizedEvent::AssistantText {
                    text: "Corrected final".into(),
                })
                .await
                .unwrap();
            }
            tx.send(NormalizedEvent::SessionEnded { status })
                .await
                .unwrap();
            let permit = core.sessions.try_acquire(None).unwrap();
            tokio::time::timeout(
                std::time::Duration::from_secs(2),
                core.consume_agent_thread_turn(
                    turn.id.clone(),
                    thread.id.clone(),
                    AgentKind::Codex,
                    rx,
                    permit,
                    None,
                    None,
                    None,
                    None,
                    None,
                    None,
                ),
            )
            .await
            .expect("completion cannot wait for sender drop");
            assert!(tx.is_closed());
            let saved = am_db::repos::agent_thread_message::list_for_turn(&core.db.pool, &turn.id)
                .await
                .unwrap();
            let text = saved
                .iter()
                .find(|event| event.role == "assistant")
                .unwrap();
            assert_eq!(text.data["streaming"], false);
            assert_eq!(
                text.text.as_deref(),
                Some(if status == SessionStatus::Completed {
                    "Corrected final"
                } else {
                    "Partial text that grows"
                })
            );
            let saved_thread = am_db::repos::agent_thread::get(&core.db.pool, &thread.id)
                .await
                .unwrap()
                .unwrap();
            assert_eq!(saved_thread.status, expected);
            assert_eq!(saved_thread.title, "New chat");
            assert!(core.sessions.try_acquire(None).is_ok());
        }
    }
}

#[cfg(test)]
#[path = "agent_thread_start_tests.rs"]
mod start_tests;

#[cfg(test)]
#[path = "agent_thread_edit_tests.rs"]
mod edit_tests;
