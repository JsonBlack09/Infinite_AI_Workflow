//! What happens to a chat and its messages when a run cannot start or breaks
//! off halfway.

use am_agents::{AgentKind, NormalizedEvent};
use am_proto::{AgentThread, TaskStatus};

use crate::agents::testing::Pool;

const LOCKED: &str = "The process cannot access the file";

async fn queue(pool: &Pool, chat: &AgentThread, message: &str) {
    am_db::repos::queued_turn::enqueue_with_echo(
        &pool.core.db.pool,
        &chat.id,
        AgentKind::Codex,
        "read_only",
        message,
        None,
        true,
        None,
    )
    .await
    .unwrap();
}

async fn waiting(pool: &Pool, chat: &AgentThread) -> Vec<String> {
    let queued = pool.core.list_queued_turns(&chat.id).await.unwrap();
    queued.into_iter().map(|turn| turn.message).collect()
}

/// The texts of one role in the transcript.
async fn said(pool: &Pool, chat: &AgentThread, role: &str, kind: &str) -> Vec<String> {
    let events = pool.core.list_thread_events(&chat.id).await.unwrap();
    events
        .into_iter()
        .filter(|event| event.role == role && event.kind == kind)
        .filter_map(|event| event.text)
        .collect()
}

async fn status(pool: &Pool, chat: &AgentThread) -> TaskStatus {
    let thread = pool.core.get_agent_thread(&chat.id).await.unwrap();
    thread.unwrap().status
}

#[tokio::test]
async fn a_message_from_the_queue_survives_a_failed_start() {
    let pool = Pool::new(&[("Work", AgentKind::Codex)]).await;
    let chat = pool.chat().await;
    queue(&pool, &chat, "First").await;
    queue(&pool, &chat, "Second").await;
    pool.codex.next_run_fails_to_start(LOCKED);
    assert!(pool.send(&chat, None).await.is_err());

    // Nothing is lost, the order is the same, and the chat is not busy.
    assert_eq!(waiting(&pool, &chat).await, ["First", "Second"]);
    assert_eq!(status(&pool, &chat).await, TaskStatus::Queued);
    let turns = pool.core.list_thread_turns(&chat.id).await.unwrap();
    assert_eq!(turns.len(), 1);
    assert_eq!(turns[0].state, am_proto::SessionState::Failed);
    let errors = said(&pool, &chat, "system", "error").await;
    assert!(errors[0].contains(LOCKED));

    // The scheduler takes it up again. The user sees every message once.
    pool.core.run_scheduler_tick().await;
    pool.settled(&chat, TaskStatus::Review).await;
    for _ in 0..200 {
        if pool.codex.started().len() == 2 {
            break;
        }
        tokio::time::sleep(std::time::Duration::from_millis(10)).await;
    }
    let runs = pool.codex.started();
    assert!(runs[0].prompt.contains("First"));
    assert!(runs[1].prompt.contains("Second"));
    assert_eq!(
        said(&pool, &chat, "user", "user_message").await,
        ["First", "Second"]
    );
    assert!(waiting(&pool, &chat).await.is_empty());
}

#[tokio::test]
async fn a_message_the_user_has_just_sent_goes_back_to_them() {
    let pool = Pool::new(&[("Work", AgentKind::Codex)]).await;
    let chat = pool.chat().await;
    pool.codex.next_run_fails_to_start(LOCKED);
    let error = pool.send(&chat, Some("Fix the bug")).await.unwrap_err();
    assert!(error.to_string().contains(LOCKED));
    assert_eq!(status(&pool, &chat).await, TaskStatus::Failed);
    assert!(waiting(&pool, &chat).await.is_empty());

    // It is up to them to try again.
    pool.core.run_scheduler_tick().await;
    assert!(pool.codex.started().is_empty());
    pool.send(&chat, Some("Fix the bug")).await.unwrap();
    pool.settled(&chat, TaskStatus::Review).await;
}

#[tokio::test]
async fn a_chat_that_cannot_start_is_tried_again_and_then_paused() {
    let pool = Pool::new(&[("Work", AgentKind::Codex)]).await;
    let mut chat = pool.chat().await;
    chat.objective = "Build the thing".into();
    let chat = am_db::repos::agent_thread::save(&pool.core.db.pool, &chat)
        .await
        .unwrap();
    for _ in 0..6 {
        pool.codex.next_run_fails_to_start(LOCKED);
    }
    assert!(pool.send(&chat, None).await.is_err());
    assert_eq!(status(&pool, &chat).await, TaskStatus::Queued);
    for _ in 0..5 {
        pool.core.run_scheduler_tick().await;
        // The pause has not passed yet, so nothing happens.
        pool.core.run_scheduler_tick().await;
        assert_eq!(status(&pool, &chat).await, TaskStatus::Queued);
        pool.core.retries.end_pause(&chat.id);
    }
    let failures = pool.activity(&chat, "scheduler.thread_start_failed").await;
    assert_eq!(failures.len(), 5);
    let pauses: Vec<_> = failures
        .iter()
        .map(|f| f["retry_in_secs"].as_u64())
        .collect();
    assert_eq!(pauses, [30, 60, 120, 300, 600].map(Some));

    pool.codex.next_run_fails_to_start(LOCKED);
    pool.core.run_scheduler_tick().await;
    assert_eq!(status(&pool, &chat).await, TaskStatus::Paused);
    let errors = said(&pool, &chat, "system", "error").await;
    assert!(errors.last().unwrap().contains("is paused"), "{errors:?}");
    // The objective of the chat was shown once, not with every try.
    assert_eq!(
        said(&pool, &chat, "user", "user_message").await,
        ["Build the thing"]
    );

    // The next message starts it as usual, and the count begins anew.
    pool.send(&chat, Some("Go on")).await.unwrap();
    pool.settled(&chat, TaskStatus::Review).await;
}

#[tokio::test]
async fn what_only_the_user_can_clear_is_not_tried_again() {
    let pool = Pool::new(&[("Work", AgentKind::Codex)]).await;
    let mut chat = pool.chat().await;
    chat.status = TaskStatus::Queued;
    chat.task_budget = am_proto::TaskBudget::Tokens {
        limit_tokens: am_proto::TaskBudget::MIN_TOKENS,
    };
    let chat = am_db::repos::agent_thread::save(&pool.core.db.pool, &chat)
        .await
        .unwrap();
    pool.core
        .record_token_usage(
            None,
            Some(chat.id.clone()),
            None,
            AgentKind::Codex,
            None,
            None,
            am_proto::TaskBudget::MIN_TOKENS,
            0,
        )
        .await
        .unwrap();
    queue(&pool, &chat, "One more thing").await;
    pool.core.run_scheduler_tick().await;
    assert_eq!(status(&pool, &chat).await, TaskStatus::Paused);
    assert_eq!(waiting(&pool, &chat).await, ["One more thing"]);
    let failures = pool.activity(&chat, "scheduler.thread_start_failed").await;
    assert_eq!(failures[0]["retryable"], false);
}

#[tokio::test]
async fn a_run_that_breaks_inside_octoai_infinite_does_not_block_the_chat() {
    let pool = Pool::new(&[("Work", AgentKind::Codex)]).await;
    let chat = pool.chat().await;
    pool.send(&chat, Some("Fix the bug")).await.unwrap();
    pool.settled(&chat, TaskStatus::Review).await;
    let turn = pool
        .core
        .list_thread_turns(&chat.id)
        .await
        .unwrap()
        .remove(0);

    let (cancel, _) = tokio::sync::oneshot::channel();
    let control = am_agents::SessionControl::new(cancel);
    pool.core.sessions.register(&chat.id, control).await;
    pool.core
        .watch_turn(&chat.id, &turn.id, async { panic!("a bug") })
        .await;
    assert!(!pool.core.sessions.is_active(&chat.id).await);
    assert_eq!(status(&pool, &chat).await, TaskStatus::Queued);
    let errors = said(&pool, &chat, "system", "error").await;
    assert!(errors[0].contains("goes on by itself"), "{errors:?}");

    pool.core.retries.end_pause(&chat.id);
    pool.core.run_scheduler_tick().await;
    pool.settled(&chat, TaskStatus::Review).await;
    assert_eq!(pool.codex.started().len(), 2);
}

const BUSY: &str = "We're currently experiencing high demand, which may cause temporary errors.";

fn error(message: &str, retryable: bool) -> NormalizedEvent {
    NormalizedEvent::Error {
        message: message.into(),
        retryable,
    }
}

async fn runs(pool: &Pool, count: usize) {
    for _ in 0..200 {
        if pool.codex.started().len() == count {
            return;
        }
        tokio::time::sleep(std::time::Duration::from_millis(10)).await;
    }
    panic!("{} runs instead of {count}", pool.codex.started().len());
}

#[tokio::test]
async fn a_run_that_the_provider_broke_off_goes_on_after_a_pause() {
    let pool = Pool::new(&[("Work", AgentKind::Codex)]).await;
    let chat = pool.chat().await;
    pool.codex.next_run_fails_with(vec![error(BUSY, true)]);
    pool.codex.next_run_fails_with(vec![error(BUSY, true)]);
    pool.send(&chat, Some("Fix the bug")).await.unwrap();
    pool.settled(&chat, TaskStatus::Queued).await;
    queue(&pool, &chat, "And the next one").await;
    let expected = ["Fix the bug", "And the next one"];
    assert_eq!(waiting(&pool, &chat).await, expected);

    // Not at once, and later after a longer pause.
    pool.core.run_scheduler_tick().await;
    assert_eq!(pool.codex.started().len(), 1);
    pool.core.retries.end_pause(&chat.id);
    pool.core.run_scheduler_tick().await;
    runs(&pool, 2).await;
    pool.settled(&chat, TaskStatus::Queued).await;
    assert_eq!(waiting(&pool, &chat).await, expected);
    let retries = pool.activity(&chat, "thread.retry_scheduled").await;
    let pause = |index: usize| {
        let at = retries[index]["retry_at"].as_str().unwrap();
        let at: chrono::DateTime<chrono::Utc> = at.parse().unwrap();
        (at - am_proto::now()).num_seconds()
    };
    assert_eq!(retries[0]["error"], BUSY);
    let (first, second) = (pause(0), pause(1));
    assert!((20..=30).contains(&first.min(second)), "{first} {second}");
    assert!((50..=60).contains(&first.max(second)), "{first} {second}");

    pool.core.retries.end_pause(&chat.id);
    pool.core.run_scheduler_tick().await;
    runs(&pool, 4).await;
    pool.settled(&chat, TaskStatus::Review).await;
    let started = pool.codex.started();
    assert!(started[2].prompt.contains("Fix the bug"));
    assert!(started[3].prompt.contains("And the next one"));
    assert_eq!(
        said(&pool, &chat, "user", "user_message").await,
        ["Fix the bug", "And the next one"]
    );
}

#[tokio::test]
async fn after_many_tries_the_chat_waits_for_the_user_and_says_so() {
    let pool = Pool::new(&[("Work", AgentKind::Codex)]).await;
    let chat = pool.chat().await;
    let retries = &pool.core.retries;
    for _ in 0..crate::scheduler::PROVIDER_TRIES {
        assert!(retries.run_failed(&chat.id, false, false).is_some());
    }
    queue(&pool, &chat, "Later").await;
    pool.codex.next_run_fails_with(vec![error(BUSY, true)]);
    pool.send(&chat, Some("Fix the bug")).await.unwrap();
    pool.settled(&chat, TaskStatus::Failed).await;
    let failures = pool.activity(&chat, "thread.run_failed").await;
    let told = failures[0]["error"].as_str().unwrap();
    assert!(told.contains(BUSY) && told.contains("waits for you"));
    assert!(said(&pool, &chat, "system", "error")
        .await
        .contains(&told.to_string()));
    // The queue is left alone, and the count begins anew.
    assert_eq!(pool.codex.started().len(), 1);
    assert_eq!(waiting(&pool, &chat).await, ["Later"]);
    assert_eq!(
        retries
            .run_failed(&chat.id, false, false)
            .unwrap()
            .as_secs(),
        30
    );
}

#[test]
fn work_that_got_done_ends_a_row_of_failures() {
    let retries = crate::scheduler::Retries::default();
    let pause = |network, progress| {
        let pause = retries.run_failed("chat", network, progress);
        pause.unwrap().as_secs()
    };
    let provider: Vec<_> = (0..7).map(|_| pause(false, false)).collect();
    assert_eq!(provider, [30, 60, 120, 300, 600, 900, 900]);
    assert_eq!(pause(false, true), 30);
    // The first loss of the network is looked into at once, and there is no
    // number of them after which a chat gives up.
    assert_eq!(pause(true, true), 0);
    assert!(!retries.waits("chat"));
    assert_eq!(pause(true, false), 30);
    assert!(retries.waits("chat"));
    let later: Vec<_> = (0..100).map(|_| pause(true, false)).collect();
    assert_eq!(later[..3], [60, 120, 300]);
    assert_eq!(later[99], 300);
}

#[tokio::test]
async fn a_failure_that_does_not_pass_stops_the_chat_and_tells_why() {
    let pool = Pool::new(&[("Work", AgentKind::Codex)]).await;
    let chat = pool.chat().await;
    pool.codex
        .next_run_fails_with(vec![error("The model does not exist", false)]);
    pool.send(&chat, Some("Fix the bug")).await.unwrap();
    pool.settled(&chat, TaskStatus::Failed).await;
    pool.codex.next_run_fails_with(Vec::new());
    pool.send(&chat, Some("Fix it")).await.unwrap();
    runs(&pool, 2).await;
    pool.settled(&chat, TaskStatus::Failed).await;
    assert_eq!(
        said(&pool, &chat, "system", "error").await,
        [
            "The model does not exist",
            "Codex ended without telling why."
        ]
    );
    let failures = pool.activity(&chat, "thread.run_failed").await;
    assert_eq!(failures.len(), 2);
    pool.core.run_scheduler_tick().await;
    assert_eq!(pool.codex.started().len(), 2);
}

#[tokio::test]
async fn a_chat_that_waits_can_be_stopped() {
    let pool = Pool::new(&[("Work", AgentKind::Codex)]).await;
    let chat = pool.chat().await;
    pool.codex.next_run_fails_with(vec![error(BUSY, true)]);
    pool.send(&chat, Some("Fix the bug")).await.unwrap();
    pool.settled(&chat, TaskStatus::Queued).await;
    pool.core.stop_agent_thread(&chat.id).await.unwrap();
    assert_eq!(status(&pool, &chat).await, TaskStatus::Paused);
    pool.core.run_scheduler_tick().await;
    assert_eq!(pool.codex.started().len(), 1);
    // The message is still there for the time when the user goes on.
    assert_eq!(waiting(&pool, &chat).await, ["Fix the bug"]);
    assert!(pool.core.stop_agent_thread(&chat.id).await.is_err());
}
