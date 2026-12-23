use super::*;
use crate::agents::testing::Pool;

fn message(id: &str, text: &str) -> QueueAction {
    QueueAction::Submit {
        delivery: Delivery::AfterTask,
        agent: AgentKind::Codex,
        permission: PermissionPolicy::ReadOnly,
        message: text.into(),
        client_message_id: id.into(),
        turn: None,
    }
}

async fn change(core: &AppCore, id: &str, action: QueueAction) -> ChatQueue {
    let revision = core.chat_queue(id).await.unwrap().revision;
    core.change_chat_queue(id, Some(revision), action)
        .await
        .unwrap();
    core.chat_queue(id).await.unwrap()
}

async fn queued(pool: &Pool, entries: &[&str]) -> AgentThread {
    let chat = pool.chat().await;
    let (cancel, _receiver) = tokio::sync::oneshot::channel();
    pool.core
        .sessions
        .register(&chat.id, am_agents::SessionControl::new(cancel))
        .await;
    for (index, entry) in entries.iter().enumerate() {
        change(
            &pool.core,
            &chat.id,
            message(&format!("queued-{index}"), entry),
        )
        .await;
    }
    pool.core.sessions.remove(&chat.id).await;
    chat
}
fn reply(text: &str) -> NormalizedEvent {
    NormalizedEvent::AssistantText { text: text.into() }
}

#[tokio::test]
async fn explicit_fifo_consumes_one_completion_once() {
    let pool = Pool::new(&[("work", AgentKind::Codex)]).await;
    let chat = queued(&pool, &["do second", "do third"]).await;
    let id = &chat.id;
    let q = change(&pool.core, id, message("queued-0", "do second")).await;
    assert_eq!(q.items.len(), 2);
    assert!(!q.enabled);
    assert!(pool.core.list_queued_turns(id).await.unwrap().is_empty());
    assert!(pool.core.list_thread_events(id).await.unwrap().is_empty());
    pool.codex
        .next_run_reports(vec![reply("Finished the first task.")]);
    pool.codex
        .next_run_reports(vec![reply("Finished the second task.\n[[OCTOAI:DONE]]")]);
    pool.codex.next_run_reports(vec![reply("All done")]);
    pool.send(&chat, Some("do first")).await.unwrap();
    pool.settled(&chat, TaskStatus::Review).await;
    assert!(pool.core.chat_queue(id).await.unwrap().ready);
    assert!(!pool.codex.started()[0].prompt.contains("do second"));
    for expected in [1, 0] {
        let (a, b) = tokio::join!(pool.core.run_chat_queues(), pool.core.run_chat_queues());
        a.unwrap();
        b.unwrap();
        pool.settled(&chat, TaskStatus::Review).await;
        assert_eq!(
            pool.core.chat_queue(id).await.unwrap().items.len(),
            expected
        );
    }
    let users: Vec<_> = pool
        .core
        .list_thread_events(id)
        .await
        .unwrap()
        .into_iter()
        .filter(|e| e.kind == "user_message")
        .map(|e| e.text.unwrap())
        .collect();
    assert_eq!(users, ["do first", "do second", "do third"]);
    let duplicate = change(&pool.core, id, message("queued-0", "do second")).await;
    assert!(duplicate.items.is_empty());
    assert_eq!(pool.codex.started().len(), 3);
}

#[tokio::test]
async fn editing_holds_dispatch_and_stale_mutations_cannot_change_order() {
    let pool = Pool::new(&[("work", AgentKind::Codex)]).await;
    let file = r#"hello

<octoai-attachments>[{"name":"log.txt","mime":"text/plain","data":"aGVsbG8="}]</octoai-attachments>"#;
    let chat = queued(&pool, &["later", file]).await;
    let id = &chat.id;
    let q = pool.core.chat_queue(id).await.unwrap();
    let item = q.items[1].id.clone();
    assert_eq!(q.items[1].files, "log.txt");
    assert!(!serde_json::to_string(&q).unwrap().contains("aGVsbG8="));
    change(
        &pool.core,
        id,
        QueueAction::Move {
            id: item.clone(),
            up: true,
        },
    )
    .await;
    assert!(pool
        .core
        .change_chat_queue(
            id,
            Some(q.revision),
            QueueAction::Delete { id: item.clone() }
        )
        .await
        .is_err());
    change(&pool.core, id, QueueAction::Edit { id: item.clone() }).await;
    pool.codex.next_run_reports(vec![reply("Finished")]);
    pool.send(&chat, Some("first")).await.unwrap();
    pool.settled(&chat, TaskStatus::Review).await;
    pool.core.run_chat_queues().await.unwrap();
    assert_eq!(pool.codex.started().len(), 1);
    let revised = change(
        &pool.core,
        id,
        QueueAction::FinishEdit {
            id: item.clone(),
            body: Some("revised".into()),
        },
    )
    .await;
    assert_eq!(revised.items[0].files, "log.txt");
    change(&pool.core, id, QueueAction::Delete { id: item.clone() }).await;
    let undone = change(&pool.core, id, QueueAction::Undo { id: item }).await;
    assert!(undone.paused);
    assert_eq!(undone.items[0].body, "revised");
    change(&pool.core, id, QueueAction::Pause { paused: false }).await;
    pool.codex.next_run_reports(vec![reply("Finished again")]);
    pool.core.run_chat_queues().await.unwrap();
    pool.settled(&chat, TaskStatus::Review).await;
    assert!(pool.codex.started()[1].prompt.contains("revised"));
    assert_eq!(pool.core.chat_queue(id).await.unwrap().items.len(), 1);
}

#[tokio::test]
async fn no_silent_queue_and_no_dispatch_after_stop_or_uncertain_completion() {
    let pool = Pool::new(&[("work", AgentKind::Codex)]).await;
    let chat = queued(&pool, &["later"]).await;
    let id = &chat.id;
    let (cancel, _receiver) = tokio::sync::oneshot::channel();
    pool.core
        .sessions
        .register(id, am_agents::SessionControl::new(cancel))
        .await;
    let mut now = message("immediate", "send now");
    if let QueueAction::Submit { delivery, .. } = &mut now {
        *delivery = Delivery::Now
    }
    assert!(pool.core.change_chat_queue(id, None, now).await.is_err());
    pool.core.sessions.remove(id).await;
    assert!(pool.core.list_queued_turns(id).await.unwrap().is_empty());
    pool.codex
        .next_run_reports(vec![reply("Steps remain\n[[OCTOAI:CONTINUE]]")]);
    pool.send(&chat, Some("first")).await.unwrap();
    let saved = pool.settled(&chat, TaskStatus::Review).await;
    assert!(saved.active_request_id.is_some());
    let q = pool.core.chat_queue(id).await.unwrap();
    assert!(q.paused);
    assert_eq!(q.items.len(), 1);
    change(&pool.core, id, QueueAction::Pause { paused: false }).await;
    pool.core.stop_agent_thread(id).await.unwrap();
    pool.core.run_chat_queues().await.unwrap();
    assert_eq!(pool.codex.started().len(), 1);
    assert!(pool.core.chat_queue(id).await.unwrap().paused);
}

#[tokio::test]
async fn failed_launch_keeps_visible_request_without_duplicate_echo() {
    let pool = Pool::new(&[("work", AgentKind::Codex)]).await;
    let chat = queued(&pool, &["second"]).await;
    let id = &chat.id;
    pool.codex.next_run_reports(vec![reply("Finished")]);
    pool.send(&chat, Some("first")).await.unwrap();
    pool.settled(&chat, TaskStatus::Review).await;
    pool.codex.next_run_fails_to_start("could not start");
    pool.core.run_chat_queues().await.unwrap();
    let q = pool.core.chat_queue(id).await.unwrap();
    assert!(q.paused);
    assert_eq!(q.items[0].state, "pending");
    change(&pool.core, id, QueueAction::Pause { paused: false }).await;
    pool.core.run_chat_queues().await.unwrap();
    pool.settled(&chat, TaskStatus::Review).await;
    assert_eq!(
        pool.core
            .list_thread_events(id)
            .await
            .unwrap()
            .iter()
            .filter(|e| e.role == "user")
            .count(),
        2
    );
    assert!(pool.core.chat_queue(id).await.unwrap().items.is_empty());
}

#[tokio::test]
async fn restart_preserves_pending_and_requires_review_for_unknown_delivery() {
    let pool = Pool::new(&[("work", AgentKind::Codex)]).await;
    let chat = queued(&pool, &["first", "later"]).await;
    let id = &chat.id;
    change(&pool.core, id, QueueAction::Mode { enabled: true }).await;
    sqlx::query("UPDATE agent_threads SET status='running' WHERE id=?")
        .bind(id)
        .execute(&pool.core.db.pool)
        .await
        .unwrap();
    am_db::repos::agent_thread::pause_orphaned_running(&pool.core.db.pool)
        .await
        .unwrap();
    sqlx::query("UPDATE chat_queue_items SET state='sending' WHERE thread_id=? AND position=1")
        .bind(id)
        .execute(&pool.core.db.pool)
        .await
        .unwrap();
    pool.core.recover_chat_queues().await.unwrap();
    let q = pool.core.chat_queue(id).await.unwrap();
    assert!(q.enabled && q.paused);
    assert_eq!(q.items[0].state, "uncertain");
    assert_eq!(q.items[1].state, "pending");
    let item = q.items[0].id.clone();
    change(&pool.core, id, QueueAction::Delete { id: item.clone() }).await;
    let restored = change(&pool.core, id, QueueAction::Undo { id: item }).await;
    assert_eq!(restored.items[0].state, "uncertain");
    assert!(restored.paused);
    pool.core.run_thread_queued_continuations().await.unwrap();
    pool.core.run_chat_queues().await.unwrap();
    assert!(pool.codex.started().is_empty());
}

#[tokio::test]
async fn answering_a_background_form_resumes_the_task_before_the_next_request() {
    let pool = Pool::new(&[("work", AgentKind::Codex)]).await;
    let chat = queued(&pool, &["next request"]).await;
    let id = &chat.id;
    pool.codex.next_run_reports(vec![
        NormalizedEvent::AsyncQuestions {
            item_id: "format".into(),
            questions: serde_json::from_value(json!([{"id":"q","question":"Which format?"}]))
                .unwrap(),
        },
        reply("Waiting for your preference"),
    ]);
    pool.send(&chat, Some("prepare a report")).await.unwrap();
    pool.settled(&chat, TaskStatus::Review).await;
    pool.core.run_chat_queues().await.unwrap();
    assert_eq!(pool.codex.started().len(), 1);
    let question = pool.core.pending_questions().remove(0);
    pool.codex
        .next_run_reports(vec![reply("Here is the report.\n[[OCTOAI:DONE]]")]);
    pool.core
        .answer_questions(id, &question.id, [("q".into(), vec!["PDF".into()])].into())
        .await
        .unwrap();
    pool.settled(&chat, TaskStatus::Review).await;
    assert!(pool.codex.started()[1].prompt.contains("PDF"));
    pool.core.run_chat_queues().await.unwrap();
    pool.settled(&chat, TaskStatus::Review).await;
    assert!(pool.codex.started()[2].prompt.contains("next request"));
}
