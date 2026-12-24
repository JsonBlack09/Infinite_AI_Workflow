//! A chat's future requests. The retry queue belongs to the current request.
//! All mutations, including completion and account rotation, hold lock_start.
use super::*;
use serde::{Deserialize, Serialize};
use sqlx::SqlitePool;
#[cfg(test)]
mod tests;

type Lock = tokio::sync::OwnedMutexGuard<()>;

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct ChatQueue {
    pub enabled: bool,
    pub paused: bool,
    pub editing: Option<String>,
    pub reason: Option<String>,
    pub revision: i64,
    pub ready: bool,
    pub items: Vec<QueueItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct QueueItem {
    pub id: String,
    pub client_message_id: String,
    pub body: String,
    pub files: String,
    pub state: String,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum Delivery {
    Now,
    AfterTask,
    Interrupt,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum QueueAction {
    Mode {
        enabled: bool,
    },
    Pause {
        paused: bool,
    },
    Edit {
        id: String,
    },
    FinishEdit {
        id: String,
        body: Option<String>,
    },
    Delete {
        id: String,
    },
    Undo {
        id: String,
    },
    Move {
        id: String,
        up: bool,
    },
    Continue,
    Send {
        id: String,
        turn: Option<String>,
        interrupt: bool,
    },
    Submit {
        delivery: Delivery,
        message: String,
        client_message_id: String,
        agent: AgentKind,
        permission: PermissionPolicy,
        turn: Option<String>,
    },
}

fn changed() -> CoreError {
    CoreError::NeedsUser("The queue changed. Check the latest list and try again.".into())
}
fn db(error: sqlx::Error) -> CoreError {
    am_db::DbError::from(error).into()
}

fn validate(message: &str) -> Result<String, CoreError> {
    let (body, files) =
        am_agents::attachments::unpack(message).map_err(|e| CoreError::NeedsUser(e.to_string()))?;
    if body.trim().is_empty() && files.is_empty() {
        return Err(CoreError::NeedsUser(
            "Enter a message or attach a file.".into(),
        ));
    }
    Ok(files
        .into_iter()
        .map(|f| f.name)
        .collect::<Vec<_>>()
        .join(", "))
}

async fn read_queue(pool: &SqlitePool, thread: &str) -> Result<ChatQueue, CoreError> {
    let mut tx = pool.begin().await.map_err(db)?;
    let Some((enabled, paused, editing, reason, revision, ready)) = sqlx::query_as(
        "SELECT enabled,paused,editing,reason,revision,ready FROM chat_queues WHERE thread_id=?",
    )
    .bind(thread)
    .fetch_optional(&mut *tx)
    .await
    .map_err(db)?
    else {
        return Ok(ChatQueue::default());
    };
    // Never ship image bytes in every webview refresh.
    let items = sqlx::query_as::<_, QueueItem>(
        "SELECT id,client_message_id,body,state,files
         FROM chat_queue_items WHERE thread_id=? AND state!='deleted' ORDER BY position,id",
    )
    .bind(thread)
    .fetch_all(&mut *tx)
    .await
    .map_err(db)?;
    tx.commit().await.map_err(db)?;
    Ok(ChatQueue {
        enabled,
        paused,
        editing,
        reason,
        revision,
        ready,
        items,
    })
}

impl AppCore {
    pub(crate) async fn recover_chat_queues(&self) -> Result<(), CoreError> {
        let mut tx = self.db.pool.begin().await.map_err(db)?;
        // Technical retries have taken ownership. Other in-flight requests
        // need a human decision because the provider may have received them.
        sqlx::query("DELETE FROM chat_queue_items AS i WHERE state='sending' AND EXISTS
            (SELECT 1 FROM queued_turns q WHERE q.thread_id=i.thread_id AND q.client_message_id=i.client_message_id)")
            .execute(&mut *tx).await.map_err(db)?;
        // The orphan recovery pass normally resumes a running turn. When the
        // process died during dispatch we cannot know which request it saw.
        sqlx::query(
            "UPDATE agent_threads SET status='paused'
            WHERE handoff_state='process_restarted' AND status='queued'
              AND id IN (SELECT thread_id FROM chat_queue_items WHERE state='sending')",
        )
        .execute(&mut *tx)
        .await
        .map_err(db)?;
        sqlx::query("UPDATE chat_queues SET paused=1,editing=NULL,reason='Review interrupted delivery or edit',revision=revision+1
            WHERE editing IS NOT NULL OR thread_id IN (SELECT thread_id FROM chat_queue_items WHERE state='sending')")
            .execute(&mut *tx).await.map_err(db)?;
        sqlx::query("UPDATE chat_queue_items SET state='uncertain' WHERE state='sending'")
            .execute(&mut *tx)
            .await
            .map_err(db)?;
        sqlx::query("DELETE FROM chat_queue_items WHERE state='deleted'")
            .execute(&mut *tx)
            .await
            .map_err(db)?;
        tx.commit().await.map_err(db)?;
        Ok(())
    }
    pub(super) async fn queue_final(
        &self,
        id: &str,
        turn: &str,
        marker: Option<&str>,
        pilot_was_active: bool,
    ) -> Result<bool, CoreError> {
        if self.queue_blocked(id).await || matches!(marker, Some("CONTINUE" | "BLOCKED")) {
            return Ok(false);
        }
        if pilot_was_active
            && self.autopilot(id).await?.is_some_and(|p| {
                p.due_at.is_some()
                    || matches!(
                        p.phase.as_str(),
                        "blocked" | "expired" | "limit" | "stalled" | "answer"
                    )
            })
        {
            return Ok(false);
        }

        let events =
            am_db::repos::agent_thread_message::checkpoint_events(&self.db.pool, turn).await?;
        let last = events.iter().rev().find(|e| {
            matches!(
                e.kind.as_str(),
                "assistant_text"
                    | "tool_result"
                    | "tool_use"
                    | "file_changed"
                    | "user_message"
                    | "error"
                    | "autopilot"
            )
        });
        Ok(last.is_some_and(|e| {
            e.kind == "assistant_text"
                && e.data["incomplete"] != true
                && (marker == Some("DONE")
                    || e.text
                        .as_deref()
                        .is_some_and(|text| !text.trim().is_empty()))
        }) && (marker == Some("DONE")
            || !checkpoint::public_plan(&events)
                .iter()
                .any(|s| s.status != "completed")))
    }

    pub(super) async fn queue_guidance(&self, id: &str) -> Result<bool, CoreError> {
        sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM chat_queues WHERE thread_id=? AND (enabled=1 OR EXISTS(SELECT 1 FROM chat_queue_items WHERE thread_id=? AND state='pending')))")
            .bind(id).bind(id).fetch_one(&self.db.pool).await.map_err(db)
    }
    pub async fn chat_queue(&self, thread: &str) -> Result<ChatQueue, CoreError> {
        read_queue(&self.db.pool, thread).await
    }

    pub(crate) async fn queue_waiting(&self, thread: &str) -> Result<bool, CoreError> {
        sqlx::query_scalar(
            "SELECT EXISTS(SELECT 1 FROM chat_queue_items WHERE thread_id=? AND state='pending')",
        )
        .bind(thread)
        .fetch_one(&self.db.pool)
        .await
        .map_err(db)
    }

    pub(crate) async fn hold_queue(&self, thread: &str, reason: &str) -> Result<bool, CoreError> {
        let n = sqlx::query("UPDATE chat_queues SET paused=1,ready=0,reason=?,revision=revision+1
            WHERE thread_id=? AND EXISTS (SELECT 1 FROM chat_queue_items WHERE thread_id=? AND state!='deleted')")
            .bind(reason).bind(thread).bind(thread).execute(&self.db.pool).await.map_err(db)?;
        Ok(n.rows_affected() > 0)
    }

    pub(crate) async fn queue_completed(&self, thread: &str, turn: &str) -> Result<(), CoreError> {
        // A terminal event only arms the scheduler once. Pausing or editing
        // leaves this signal intact until the user releases the queue.
        let result = sqlx::query(
            "UPDATE chat_queues SET ready=1,last_turn=?
            WHERE thread_id=? AND last_turn IS NOT ?
            AND EXISTS (SELECT 1 FROM chat_queue_items WHERE thread_id=? AND state='pending')",
        )
        .bind(turn)
        .bind(thread)
        .bind(turn)
        .bind(thread)
        .execute(&self.db.pool)
        .await
        .map_err(db)?;
        if result.rows_affected() > 0 {
            self.wake_scheduler();
        }
        Ok(())
    }

    pub(crate) async fn queue_started(&self, thread: &str) -> Result<(), CoreError> {
        sqlx::query("UPDATE chat_queues SET ready=0 WHERE thread_id=? AND ready=1")
            .bind(thread)
            .execute(&self.db.pool)
            .await
            .map_err(db)?;
        Ok(())
    }

    async fn queue_blocked(&self, thread: &str) -> bool {
        self.pending_questions()
            .iter()
            .any(|q| q.thread_id == thread)
            || self
                .list_pending_approvals()
                .await
                .iter()
                .any(|a| a.thread_id.as_deref() == Some(thread))
    }

    async fn queue_thread(&self, thread: &str) -> Result<AgentThread, CoreError> {
        let t = self
            .get_agent_thread(thread)
            .await?
            .ok_or(CoreError::NotFound)?;
        if t.handoff_state == "continued"
            || t.execution_backend != ExecutionBackend::Host
            || self.has_active_collaboration_assignment(thread).await?
            || am_db::repos::cloud_run::active_for_thread(&self.db.pool, thread)
                .await?
                .is_some()
        {
            return Err(CoreError::NeedsUser(
                "Use the current local chat to manage its queue.".into(),
            ));
        }
        Ok(t)
    }

    pub async fn change_chat_queue(
        &self,
        thread: &str,
        revision: Option<i64>,
        action: QueueAction,
    ) -> Result<(), CoreError> {
        let launch = self.sessions.lock_start(thread).await;
        let t = self.queue_thread(thread).await?;
        let q = self.chat_queue(thread).await?;
        if !matches!(action, QueueAction::Submit { .. }) && revision != Some(q.revision) {
            return Err(changed());
        }
        let active = self.sessions.is_active(thread).await;
        let waiting = matches!(
            t.status,
            TaskStatus::Queued
                | TaskStatus::WaitingForLimit
                | TaskStatus::WaitingForNetwork
                | TaskStatus::AwaitingApproval
        ) || self
            .autopilot(thread)
            .await?
            .is_some_and(|p| p.due_at.is_some() || p.waiting_for_help());
        let blocked = self.queue_blocked(thread).await;
        let agent = t
            .active_agent
            .or(t.preferred_agent)
            .unwrap_or(AgentKind::Codex);
        match action {
            QueueAction::Submit {
                delivery,
                message,
                client_message_id,
                agent,
                permission,
                turn,
            } => {
                let files = validate(&message)?;
                if client_message_id.trim().is_empty() {
                    return Err(changed());
                }
                // Acknowledgements can arrive after an account switch. The
                // message may be in an earlier part of this same conversation.
                let seen: bool = sqlx::query_scalar(
                    "SELECT EXISTS(SELECT 1 FROM chat_queue_items WHERE thread_id=?1 AND client_message_id=?2)
                     OR EXISTS(SELECT 1 FROM queued_turns WHERE thread_id=?1 AND client_message_id=?2)
                     OR EXISTS(SELECT 1 FROM agent_thread_messages m JOIN agent_threads t ON t.id=m.thread_id
                        WHERE coalesce(t.workspace_thread_id,t.id)=?3 AND m.type='user_message'
                          AND json_valid(m.content_json) AND json_extract(m.content_json,'$.client_message_id')=?2)",
                )
                .bind(thread)
                .bind(&client_message_id)
                .bind(t.workspace_id())
                .fetch_one(&self.db.pool)
                .await
                .map_err(db)?;
                if seen {
                    return Ok(());
                }
                if delivery == Delivery::AfterTask
                    && (active
                        || waiting
                        || blocked
                        || !q.items.is_empty()
                        || t.active_request_id.is_some())
                {
                    let mut tx = self.db.pool.begin().await.map_err(db)?;
                    let (body, attachments) = message.split_at(
                        message
                            .find("<octoai-attachments>")
                            .unwrap_or(message.len()),
                    );
                    let stopped = !active
                        && !waiting
                        && !blocked
                        && q.items.is_empty()
                        && t.active_request_id.is_some();
                    sqlx::query("INSERT INTO chat_queues(thread_id,revision,paused,reason) VALUES(?,1,?,?)
                        ON CONFLICT(thread_id) DO UPDATE SET revision=revision+1,
                          paused=max(paused,excluded.paused),reason=coalesce(excluded.reason,reason)")
                        .bind(thread).bind(stopped).bind(stopped.then_some("Task paused"))
                        .execute(&mut *tx).await.map_err(db)?;
                    sqlx::query("INSERT INTO chat_queue_items(id,thread_id,client_message_id,position,permission,body,attachments,files,created_at)
                        VALUES(?,?,?,(SELECT coalesce(max(position),0)+1 FROM chat_queue_items WHERE thread_id=?),?,?,?,?,?)")
                        .bind(new_id()).bind(thread).bind(client_message_id).bind(thread)
                        .bind(permission_to_string(permission)).bind(body.trim_end()).bind(attachments).bind(files).bind(now())
                        .execute(&mut *tx).await.map_err(db)?;
                    tx.commit().await.map_err(db)?;
                } else {
                    if !active
                        && (blocked
                            || matches!(
                                t.status,
                                TaskStatus::Queued
                                    | TaskStatus::WaitingForLimit
                                    | TaskStatus::WaitingForNetwork
                                    | TaskStatus::AwaitingApproval
                            ))
                    {
                        return Err(CoreError::NeedsUser(
                            "Resolve the current wait or choose Queue.".into(),
                        ));
                    }
                    return self
                        .deliver_chat_input(
                            &t,
                            agent,
                            permission,
                            message,
                            client_message_id,
                            turn,
                            delivery == Delivery::Interrupt,
                            false,
                            launch,
                        )
                        .await;
                }
            }
            QueueAction::Send {
                id,
                turn,
                interrupt,
            } => {
                if q.editing.is_some()
                    || !q.items.iter().any(|i| i.id == id && i.state == "pending")
                {
                    return Err(changed());
                }
                if blocked
                    || (!active
                        && matches!(
                            t.status,
                            TaskStatus::Queued
                                | TaskStatus::WaitingForLimit
                                | TaskStatus::WaitingForNetwork
                        ))
                {
                    return Err(CoreError::NeedsUser(
                        "Resolve the current wait before sending.".into(),
                    ));
                }
                return self
                    .deliver_queue_item(&t, &id, turn, interrupt, launch)
                    .await;
            }
            QueueAction::Continue => {
                if active
                    || waiting
                    || blocked
                    || !matches!(
                        t.status,
                        TaskStatus::Review | TaskStatus::Paused | TaskStatus::Failed
                    )
                {
                    return Err(changed());
                }
                let permission = parse_permission(&t.permission);
                return self
                    .run_agent_thread_inner_locked(thread, agent, permission, None, None, launch)
                    .await
                    .map(|_| ());
            }
            other => {
                self.modify_queue(thread, &q, other, !active && !waiting && !blocked)
                    .await?;
            }
        }
        self.events.publish(AppEvent::AgentThreadUpdated(t));
        self.wake_scheduler();
        Ok(())
    }

    async fn modify_queue(
        &self,
        thread: &str,
        q: &ChatQueue,
        action: QueueAction,
        idle: bool,
    ) -> Result<(), CoreError> {
        let mut tx = self.db.pool.begin().await.map_err(db)?;
        sqlx::query("INSERT OR IGNORE INTO chat_queues(thread_id) VALUES(?)")
            .bind(thread)
            .execute(&mut *tx)
            .await
            .map_err(db)?;
        let mut paused = q.paused;
        let mut reason = q.reason.clone();
        let mut enabled = q.enabled;
        let mut ready = q.ready;
        let mut editing = q.editing.clone();
        let index = |id: &str| q.items.iter().position(|i| i.id == id).ok_or_else(changed);
        let mut deleted = None;
        match action {
            QueueAction::Mode { enabled: value } => enabled = value,
            QueueAction::Pause { paused: value } => {
                paused = value;
                reason = None;
                if !paused {
                    if editing.is_some() || q.items.iter().any(|item| item.state != "pending") {
                        return Err(changed());
                    }
                    if idle {
                        ready = true
                    }
                }
            }
            QueueAction::Edit { id } => {
                let item = &q.items[index(&id)?];
                if editing.is_some() || item.state != "pending" {
                    return Err(changed());
                }
                editing = Some(id);
            }
            QueueAction::FinishEdit { id, body } => {
                if editing.as_deref() != Some(&id) {
                    return Err(changed());
                }
                if let Some(body) = body {
                    let item = &q.items[index(&id)?];
                    if (body.trim().is_empty() && item.files.is_empty())
                        || body.contains("<octoai-attachments>")
                    {
                        return Err(CoreError::NeedsUser("Enter a valid message.".into()));
                    }
                    sqlx::query("UPDATE chat_queue_items SET body=? WHERE thread_id=? AND id=? AND state='pending'")
                        .bind(body.trim()).bind(thread).bind(id).execute(&mut *tx).await.map_err(db)?;
                }
                editing = None;
            }
            QueueAction::Delete { id } => {
                if q.items[index(&id)?].state == "sending" {
                    return Err(changed());
                }
                // Retain at most one undo record, including its original attachments.
                sqlx::query("DELETE FROM chat_queue_items WHERE thread_id=? AND state='deleted'")
                    .bind(thread)
                    .execute(&mut *tx)
                    .await
                    .map_err(db)?;
                let deleted_at = now();
                let result = sqlx::query(
                    "UPDATE chat_queue_items SET undo_state=state,state='deleted',deleted_at=?
                     WHERE thread_id=? AND id=? AND state IN ('uncertain','pending')",
                )
                .bind(deleted_at)
                .bind(thread)
                .bind(&id)
                .execute(&mut *tx)
                .await
                .map_err(db)?;
                if result.rows_affected() != 1 {
                    return Err(changed());
                }
                if editing.as_deref() == Some(&id) {
                    editing = None
                }
                deleted = Some((id, deleted_at));
                if q.items.len() == 1 {
                    paused = false;
                    ready = false;
                    reason = None
                }
            }
            QueueAction::Undo { id } => {
                let restored: String = sqlx::query_scalar(
                    "UPDATE chat_queue_items SET state=undo_state,undo_state=NULL,deleted_at=NULL
                     WHERE thread_id=? AND id=? AND state='deleted' RETURNING state",
                )
                .bind(thread)
                .bind(id)
                .fetch_optional(&mut *tx)
                .await
                .map_err(db)?
                .ok_or_else(changed)?;
                if idle || restored == "uncertain" {
                    paused = true
                }
            }
            QueueAction::Move { id, up } => {
                let from = index(&id)?;
                let to = if up {
                    from.checked_sub(1).ok_or_else(changed)?
                } else {
                    from + 1
                };
                let next = &q.items.get(to).ok_or_else(changed)?.id;
                let (a,b):(i64,i64)=sqlx::query_as("SELECT a.position,b.position FROM chat_queue_items a,chat_queue_items b WHERE a.id=? AND b.id=?")
                    .bind(&id).bind(next).fetch_one(&mut *tx).await.map_err(db)?;
                sqlx::query("UPDATE chat_queue_items SET position=CASE WHEN id=? THEN ? ELSE ? END WHERE thread_id=? AND id IN (?,?)")
                    .bind(&id).bind(b).bind(a).bind(thread).bind(&id).bind(next).execute(&mut *tx).await.map_err(db)?;
            }
            _ => return Err(changed()),
        }
        let n=sqlx::query("UPDATE chat_queues SET enabled=?,paused=?,reason=?,editing=?,ready=?,revision=revision+1 WHERE thread_id=? AND revision=?")
            .bind(enabled).bind(paused).bind(reason).bind(editing).bind(ready).bind(thread).bind(q.revision)
            .execute(&mut *tx).await.map_err(db)?;
        if n.rows_affected() != 1 {
            return Err(changed());
        }
        tx.commit().await.map_err(db)?;
        if let Some((id, deleted_at)) = deleted {
            // Let the ten-second undo affordance expire before discarding
            // attachments. Restart recovery also removes abandoned records.
            let pool = self.db.pool.clone();
            tokio::spawn(async move {
                tokio::time::sleep(std::time::Duration::from_secs(15)).await;
                let _ = sqlx::query(
                    "DELETE FROM chat_queue_items WHERE id=? AND state='deleted' AND deleted_at=?",
                )
                .bind(id)
                .bind(deleted_at)
                .execute(&pool)
                .await;
            });
        }
        Ok(())
    }

    #[allow(clippy::too_many_arguments)]
    async fn deliver_chat_input(
        &self,
        t: &AgentThread,
        agent: AgentKind,
        permission: PermissionPolicy,
        message: String,
        client_id: String,
        turn: Option<String>,
        interrupt: bool,
        defer_echo: bool,
        mut launch: Lock,
    ) -> Result<(), CoreError> {
        let id = &t.id;
        let active = self.sessions.is_active(id).await;
        if active {
            let Some(turn) = turn else {
                return Err(CoreError::NeedsUser(
                    "A turn is already running. Choose Queue or retry when the chat updates."
                        .into(),
                ));
            };
            let current = am_db::repos::agent_turn::get(&self.db.pool, &turn).await?;
            if !current.is_some_and(|c| c.thread_id == *id && c.state == SessionState::Running) {
                return Err(CoreError::NeedsUser(
                    "The active turn changed. Check the chat before resending.".into(),
                ));
            }
            if !interrupt {
                if self
                    .try_steer_message(
                        id,
                        agent,
                        permission,
                        &message,
                        Some(&client_id),
                        Some(&turn),
                    )
                    .await?
                    .is_some()
                {
                    return Ok(());
                }
                return Err(CoreError::NeedsUser(
                    "Live input unavailable. Choose Queue or Stop and send.".into(),
                ));
            }
            if !self.sessions.cancel(id).await {
                return Err(changed());
            }
            drop(launch);
            if !self.sessions.wait_until_inactive(id, CANCEL_SETTLE).await {
                return Err(CoreError::NeedsUser(
                    "The current task has not stopped yet. Your message was not sent.".into(),
                ));
            }
            launch = self.sessions.lock_start(id).await;
            let latest = self.queue_thread(id).await?;
            let last:Option<String>=sqlx::query_scalar("SELECT id FROM agent_turns WHERE thread_id=? ORDER BY started_at DESC,rowid DESC LIMIT 1")
                .bind(id).fetch_optional(&self.db.pool).await.map_err(db)?;
            if latest.status != TaskStatus::Paused
                || self.sessions.is_active(id).await
                || last.as_ref() != Some(&turn)
            {
                return Err(changed());
            }
        } else if turn.is_some() || interrupt {
            return Err(CoreError::NeedsUser(
                "The current task already ended. Check your message before sending.".into(),
            ));
        }
        let mut pending = PendingThreadMessage::public(message, Some(client_id));
        pending.defer_echo = defer_echo;
        self.run_agent_thread_inner_locked(id, agent, permission, Some(pending), None, launch)
            .await
            .map(|_| ())
    }

    async fn deliver_queue_item(
        &self,
        t: &AgentThread,
        item: &str,
        turn: Option<String>,
        interrupt: bool,
        launch: Lock,
    ) -> Result<(), CoreError> {
        let thread = &t.id;
        let (body,attachments,permission,client):(String,String,String,String)=sqlx::query_as(
            "SELECT body,attachments,permission,client_message_id FROM chat_queue_items WHERE id=? AND thread_id=? AND state='pending'")
            .bind(item).bind(thread).fetch_optional(&self.db.pool).await.map_err(db)?.ok_or_else(changed)?;
        let text = if attachments.is_empty() {
            body
        } else {
            format!("{body}\n\n{attachments}")
        };
        validate(&text)?;
        let agent = t.active_agent.or(t.preferred_agent).ok_or_else(changed)?;
        // Never widen either the submitted permission or the current chat's permission.
        let permission = match (
            parse_permission(&permission),
            parse_permission(&t.permission),
        ) {
            (PermissionPolicy::ReadOnly, _) | (_, PermissionPolicy::ReadOnly) => {
                PermissionPolicy::ReadOnly
            }
            (a, b) if a == b || b == PermissionPolicy::Autonomous => a,
            (PermissionPolicy::Autonomous, b) => b,
            _ => PermissionPolicy::ReadOnly,
        };
        let mut tx = self.db.pool.begin().await.map_err(db)?;
        let n=sqlx::query("UPDATE chat_queue_items SET state='sending' WHERE thread_id=? AND id=? AND state='pending'")
            .bind(thread).bind(item).execute(&mut *tx).await.map_err(db)?;
        if n.rows_affected() != 1 {
            return Err(changed());
        }
        sqlx::query("UPDATE chat_queues SET ready=0,revision=revision+1 WHERE thread_id=?")
            .bind(thread)
            .execute(&mut *tx)
            .await
            .map_err(db)?;
        tx.commit().await.map_err(db)?;
        self.events.publish(AppEvent::AgentThreadUpdated(t.clone()));
        let result = self
            .deliver_chat_input(
                t, agent, permission, text, client, turn, interrupt, true, launch,
            )
            .await;
        // A preflight fallback can move both the request and its queue to
        // another chat part. Resolve the owner again using the stable item id.
        let owner: Option<String> =
            sqlx::query_scalar("SELECT thread_id FROM chat_queue_items WHERE id=?")
                .bind(item)
                .fetch_optional(&self.db.pool)
                .await
                .map_err(db)?;
        if let Some(id) = owner {
            let _guard = self.sessions.lock_start(&id).await;
            if let Err(error) = &result {
                let uncertain = error.to_string().contains("did not confirm delivery");
                sqlx::query("UPDATE chat_queue_items SET state=? WHERE id=? AND state='sending'")
                    .bind(if uncertain { "uncertain" } else { "pending" })
                    .bind(item)
                    .execute(&self.db.pool)
                    .await
                    .map_err(db)?;
                self.hold_queue(&id, &error.to_string()).await?;
            } else {
                sqlx::query("DELETE FROM chat_queue_items WHERE id=?")
                    .bind(item)
                    .execute(&self.db.pool)
                    .await
                    .map_err(db)?;
                sqlx::query("UPDATE chat_queues SET revision=revision+1,paused=CASE WHEN NOT EXISTS(SELECT 1 FROM chat_queue_items WHERE thread_id=? AND state!='deleted') THEN 0 ELSE paused END WHERE thread_id=?")
                    .bind(&id).bind(&id).execute(&self.db.pool).await.map_err(db)?;
            }
            if let Some(current) = self.get_agent_thread(&id).await? {
                self.events.publish(AppEvent::AgentThreadUpdated(current))
            }
        }
        self.wake_scheduler();
        result
    }

    pub(crate) async fn run_chat_queues(&self) -> Result<(), CoreError> {
        let ids: Vec<String> = sqlx::query_scalar(
            "SELECT thread_id FROM chat_queues WHERE ready=1 AND paused=0 AND editing IS NULL",
        )
        .fetch_all(&self.db.pool)
        .await
        .map_err(db)?;
        for id in ids {
            if !self.scheduler_has_capacity().await {
                break;
            }
            if let Err(error) = self.start_chat_queue(&id).await {
                tracing::warn!(%error,%id,"could not start next message");
                let _guard = self.sessions.lock_start(&id).await;
                self.hold_queue(&id, &error.to_string()).await?;
                if let Some(t) = self.get_agent_thread(&id).await? {
                    self.events.publish(AppEvent::AgentThreadUpdated(t))
                }
            }
        }
        Ok(())
    }

    async fn start_chat_queue(&self, id: &str) -> Result<(), CoreError> {
        let launch = self.sessions.lock_start(id).await;
        let q = self.chat_queue(id).await?;
        if !q.ready
            || q.paused
            || q.editing.is_some()
            || q.items.iter().any(|i| i.state != "pending")
        {
            return Ok(());
        }
        let Some(item) = q.items.first() else {
            return self.queue_started(id).await;
        };
        let t = self.queue_thread(id).await?;
        if self.sessions.is_active(id).await
            || self.queue_blocked(id).await
            || !matches!(
                t.status,
                TaskStatus::Review
                    | TaskStatus::Paused
                    | TaskStatus::Failed
                    | TaskStatus::Done
                    | TaskStatus::Cancelled
            )
        {
            return Ok(());
        }
        if !self.list_queued_turns(id).await?.is_empty() {
            return Err(CoreError::NeedsUser(
                "Continue the interrupted request before starting the next task.".into(),
            ));
        }
        if let Some(p) = self.autopilot(id).await? {
            if p.config.enabled && !p.config.active() {
                return Err(CoreError::NeedsUser("Autopilot deadline reached.".into()));
            }
            if p.due_at.is_some() || p.waiting_for_help() {
                return Ok(());
            }
        }
        self.deliver_queue_item(&t, &item.id, None, false, launch)
            .await
    }
}
