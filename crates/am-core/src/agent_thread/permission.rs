//! A host provider fixes its permission policy at launch. Replace only that
//! process, retaining the live turn, budget counters, queue and account.
use super::*;
#[cfg(test)]
mod tests;

const STALE: &str = "The running task changed. Permissions were not applied.";
const UNCONFIRMED: &str =
    "The provider did not confirm the permission change. Check the chat status.";

impl AppCore {
    pub async fn change_turn_permission(
        &self,
        id: &str,
        turn_id: &str,
        permission: PermissionPolicy,
    ) -> Result<(), CoreError> {
        let stale = || CoreError::NeedsUser(STALE.into());
        // At startup wait for the provider's session ID. Interrupting before
        // acceptance could discard the original request or its attachments.
        let deadline = tokio::time::Instant::now() + CANCEL_SETTLE;
        let confirmed = loop {
            let start = self.sessions.lock_start(id).await;
            let turn = am_db::repos::agent_turn::get(&self.db.pool, turn_id)
                .await?
                .ok_or_else(stale)?;
            if turn.thread_id != id
                || turn.state != SessionState::Running
                || turn.ended_at.is_some()
                || turn.execution_backend != ExecutionBackend::Host
                || !matches!(turn.agent_kind, AgentKind::Codex | AgentKind::ClaudeCode)
                || !self.sessions.is_active(id).await
            {
                return Err(stale());
            }
            if turn.permission == permission_to_string(permission) {
                return Ok(());
            }
            if turn.agent_session_id.is_some() {
                break self
                    .sessions
                    .change_permission(id, permission)
                    .await
                    .ok_or_else(stale)?;
            }
            drop(start);
            if tokio::time::Instant::now() >= deadline {
                return Err(CoreError::NeedsUser(
                    "The model is still starting. Try changing permissions again shortly.".into(),
                ));
            }
            tokio::time::sleep(std::time::Duration::from_millis(100)).await;
        };
        confirmed
            .await
            .map_err(|_| CoreError::NeedsUser(UNCONFIRMED.into()))
    }

    pub(super) async fn resume_with_permission(
        &self,
        thread: &AgentThread,
        turn_id: &str,
        agent: AgentKind,
        spec: &mut SessionSpec,
        permission: PermissionPolicy,
    ) -> Result<Receiver<NormalizedEvent>, CoreError> {
        let id = &thread.id;
        let _start = self.sessions.lock_start(id).await;
        let turn = am_db::repos::agent_turn::get(&self.db.pool, turn_id)
            .await?
            .ok_or(CoreError::NotFound)?;
        let prior = SessionRef {
            agent_session_id: turn.agent_session_id.ok_or(CoreError::NotFound)?,
            require_resume: true,
            fallback_context: None,
        };
        self.cancel_session_approvals(turn_id).await;
        self.dismiss_message_questions(id);
        spec.permission = permission;
        spec.approver = self.approver_for(
            permission,
            agent,
            ApprovalScope {
                project_id: thread.project_id.clone(),
                thread_id: Some(id.clone()),
                session_id: Some(turn_id.to_owned()),
                ..Default::default()
            },
        );
        if self
            .autopilot(id)
            .await?
            .is_some_and(|p| p.config.active() && p.config.skip_questions)
        {
            spec.approver = spec.approver.take().map(|a| a.skip_question_guidance(true));
        }
        let adapter = self.agents.get(agent).ok_or(CoreError::NotFound)?;
        if self.sessions.pending_permission(id).await != Some(permission) {
            return Err(CoreError::Other(STALE.into()));
        }
        let handle = adapter
            .resume(prior, spec.clone())
            .await
            .map_err(|e| CoreError::Other(e.to_string()))?;
        self.sessions.replace_control(id, handle.control).await;
        Ok(handle.events)
    }

    pub(super) async fn confirm_turn_permission(
        &self,
        id: &str,
        turn_id: &str,
        provider: &str,
        permission: PermissionPolicy,
    ) -> Result<(), CoreError> {
        let _start = self.sessions.lock_start(id).await;
        if self.sessions.pending_permission(id).await != Some(permission) {
            return Err(CoreError::Other(STALE.into()));
        }
        let value = permission_to_string(permission);
        am_db::repos::agent_turn::change_permission(&self.db.pool, id, turn_id, provider, &value)
            .await?;
        self.sessions.confirm_permission(id).await;
        if let Some(thread) = self.get_agent_thread(id).await? {
            self.events.publish(AppEvent::AgentThreadUpdated(thread));
        }
        Ok(())
    }
}
