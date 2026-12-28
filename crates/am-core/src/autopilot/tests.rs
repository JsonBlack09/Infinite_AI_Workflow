use super::*;
use crate::{agents::testing::Pool, AutopilotStrategy};
use am_agents::{AgentKind, NormalizedEvent};

fn config() -> AutopilotConfig {
    AutopilotConfig {
        enabled: true,
        skip_questions: true,
        approval_mode: ApprovalMode::Ask,
        follow_up: true,
        strategy: AutopilotStrategy::UntilDone,
        on_blocked: HelpAction::Continue,
        help_prompt: Some("finish the independent steps".into()),
        skip_prompt: "choose independently".into(),
        continue_prompt: "work on the original goal".into(),
        change_prompt: "try another method".into(),
        delay_secs: 0,
        max_runs: None,
        until: None,
        guard: true,
        change_after: 2,
        stop_after: 3,
        keep_awake: false,
        profile: "autonomous".into(),
    }
}
fn text(body: &str) -> NormalizedEvent {
    NormalizedEvent::AssistantText { text: body.into() }
}
#[tokio::test]
async fn future_request_waits_for_done_even_across_account_rotation() {
    use crate::agent_thread::queue::{Delivery, QueueAction};
    let pool = Pool::new(&[("First", AgentKind::Codex), ("Next", AgentKind::Codex)]).await;
    let t = pool.chat().await;
    let chat = pool
        .core
        .update_agent_thread(
            &t.id,
            am_proto::AgentThreadUpdate {
                rotate_accounts: Some(true),
                account_route: None,
                pinned_account_id: Some(pool.accounts[0].id.clone()),
                ..Default::default()
            },
        )
        .await
        .unwrap();
    pool.core
        .set_autopilot(
            &chat.id,
            AutopilotConfig {
                strategy: Strategy::Always,
                ..config()
            },
            false,
        )
        .await
        .unwrap();
    pool.codex
        .next_run_reports(vec![text("First step\n[[OCTOAI:CONTINUE]]")]);
    pool.send(&chat, Some("make report")).await.unwrap();
    pool.settled(&chat, TaskStatus::Review).await;
    pool.core
        .change_chat_queue(&chat.id, Some(0), QueueAction::Mode { enabled: true })
        .await
        .unwrap();
    pool.core
        .change_chat_queue(
            &chat.id,
            None,
            QueueAction::Submit {
                delivery: Delivery::AfterTask,
                agent: AgentKind::Codex,
                permission: am_agents::PermissionPolicy::ReadOnly,
                message: "review files".into(),
                client_message_id: "future".into(),
                turn: None,
            },
        )
        .await
        .unwrap();
    pool.codex
        .next_run_fails_with(vec![NormalizedEvent::UsageLimitReached {
            reset_at: Some(now() + chrono::Duration::hours(2)),
        }]);
    pool.core.run_autopilots().await.unwrap();
    pool.settled(&chat, TaskStatus::Paused).await;
    let next = pool
        .core
        .list_agent_threads(None)
        .await
        .unwrap()
        .into_iter()
        .find(|t| t.continued_from.as_ref() == Some(&chat.id))
        .unwrap();
    assert!(pool
        .core
        .chat_queue(&chat.id)
        .await
        .unwrap()
        .items
        .is_empty());
    let q = pool.core.chat_queue(&next.id).await.unwrap();
    assert!(q.enabled && !q.ready);
    assert_eq!(q.items[0].client_message_id, "future");
    pool.codex
        .next_run_reports(vec![text("Complete\n[[OCTOAI:DONE]]")]);
    pool.core.run_thread_queued_continuations().await.unwrap();
    pool.settled(&next, TaskStatus::Review).await;
    assert!(!pool.codex.started()[2].prompt.contains("review files"));
    assert!(pool
        .core
        .autopilot(&next.id)
        .await
        .unwrap()
        .unwrap()
        .due_at
        .is_none());
    pool.core.run_chat_queues().await.unwrap();
    pool.settled(&next, TaskStatus::Review).await;
    assert!(pool.codex.started()[3].prompt.contains("review files"));
    assert!(pool
        .core
        .chat_queue(&next.id)
        .await
        .unwrap()
        .items
        .is_empty());
}
fn form() -> NormalizedEvent {
    NormalizedEvent::AsyncQuestions {
        item_id: "test".into(),
        questions: serde_json::from_value(json!([{"id":"q","question":"Which?"}])).unwrap(),
    }
}
async fn setup(cfg: AutopilotConfig) -> (Pool, AgentThread) {
    let pool = Pool::new(&[("test", AgentKind::Codex)]).await;
    let chat = pool.chat().await;
    pool.core.set_autopilot(&chat.id, cfg, false).await.unwrap();
    (pool, chat)
}

#[tokio::test]
async fn permission_only_mode_rechecks_pending_and_future_requests() {
    use crate::approvals::ApprovalScope;
    use am_agents::{ApprovalAsk, ApprovalDecision, ApprovalKind};
    let (pool, chat) = setup(config()).await;
    let start_request = || {
        let core = pool.core.clone();
        let scope = ApprovalScope {
            thread_id: Some(chat.id.clone()),
            session_id: Some("example-turn".into()),
            ..Default::default()
        };
        let ask = ApprovalAsk {
            kind: ApprovalKind::Command,
            tool_name: "command".into(),
            command: Some(vec!["example".into()]),
            cwd: None,
            input: json!({}),
            reason: None,
        };
        tokio::spawn(async move { core.request_approval(scope, AgentKind::Codex, ask).await })
    };
    tokio::time::timeout(std::time::Duration::from_secs(5), async {
        let pending = start_request();
        while pool.core.list_pending_approvals().await.is_empty() {
            tokio::task::yield_now().await;
        }
        let mut cfg = config();
        cfg.skip_questions = false;
        cfg.follow_up = false;
        cfg.approval_mode = ApprovalMode::ReadEdit;
        pool.core
            .set_autopilot(&chat.id, cfg.clone(), false)
            .await
            .unwrap();
        assert_eq!(pool.core.list_pending_approvals().await.len(), 1);
        cfg.approval_mode = ApprovalMode::Deny;
        pool.core.set_autopilot(&chat.id, cfg, false).await.unwrap();
        assert_eq!(pending.await.unwrap(), ApprovalDecision::Deny);
        assert_eq!(start_request().await.unwrap(), ApprovalDecision::Deny);
        assert!(pool.core.list_pending_approvals().await.is_empty());
    })
    .await
    .unwrap();
}

#[test]
fn older_chats_retry_help_requests_in_every_strategy_and_respect_limits() {
    let mut old = json!(config());
    old.as_object_mut().unwrap().remove("on_blocked");
    old.as_object_mut().unwrap().remove("help_prompt");
    let legacy: AutopilotConfig = serde_json::from_value(old).unwrap();
    assert_eq!(legacy.on_blocked, HelpAction::Continue);
    for strategy in [Strategy::Always, Strategy::Smart, Strategy::UntilDone] {
        let mut p = Autopilot::new(AutopilotConfig {
            strategy,
            max_runs: Some(1),
            skip_questions: false,
            ..legacy.clone()
        });
        p.decide(&[], Some("BLOCKED"), false);
        assert!(p.config.enabled && p.due());
        assert_eq!(p.begin(false).unwrap().1, DEFAULT_HELP_PROMPT);
        p.decide(&[], Some("BLOCKED"), false);
        assert_eq!(p.phase, "limit");
        assert!(!p.config.enabled);
    }
    let mut p = Autopilot::new(AutopilotConfig {
        follow_up: false,
        ..config()
    });
    p.decide(&[], Some("BLOCKED"), false);
    assert!(p.config.enabled && p.due_at.is_none());
    let mut invalid = config();
    invalid.help_prompt = Some("  ".into());
    assert!(invalid.validate().is_err());
}

#[tokio::test]
async fn repeated_help_requests_use_their_own_prompt_and_wait_without_disabling() {
    let (pool, chat) = setup(config()).await;
    for question in [
        "Need input",
        "Please clarify",
        "Still waiting",
        "Can you help?",
    ] {
        pool.codex
            .next_run_reports(vec![text(&format!("{question}\n[[OCTOAI:BLOCKED]]"))]);
    }
    pool.send(&chat, Some("build report")).await.unwrap();
    for _ in 0..3 {
        pool.settled(&chat, TaskStatus::Review).await;
        pool.core.run_autopilots().await.unwrap();
    }
    let pending = pool.settled(&chat, TaskStatus::Review).await;
    assert!(pending.active_request_id.is_some());
    pool.core.run_autopilots().await.unwrap();
    let runs = pool.codex.started();
    assert_eq!(runs.len(), 4);
    assert!(runs[1].prompt.contains("finish the independent steps"));
    assert!(runs[3].prompt.contains("try another method"));
    let state = pool.core.autopilot(&chat.id).await.unwrap().unwrap();
    assert_eq!((state.runs, state.stalls), (3, 3));
    assert!(state.waiting_for_help() && state.config.enabled && state.due_at.is_none());
    let events = pool.core.list_thread_events(&chat.id).await.unwrap();
    assert_eq!(events.iter().filter(|e| e.role == "user").count(), 1);
    assert!(!format!("{events:?}").contains("[[OCTOAI:"));
    pool.codex
        .next_run_reports(vec![text("Next step\n[[OCTOAI:CONTINUE]]")]);
    pool.send(&chat, Some("Use the sample file")).await.unwrap();
    pool.settled(&chat, TaskStatus::Review).await;
    let resumed = pool.core.autopilot(&chat.id).await.unwrap().unwrap();
    assert_eq!(resumed.stalls, 0);
    assert!(resumed.due());
}

#[tokio::test]
async fn changing_help_action_replaces_the_pending_timer_and_preserves_the_queue() {
    use crate::agent_thread::queue::{Delivery, QueueAction};
    let (pool, chat) = setup(config()).await;
    let id = &chat.id;
    pool.codex
        .next_run_reports(vec![text("Missing file\n[[OCTOAI:BLOCKED]]")]);
    pool.send(&chat, Some("first")).await.unwrap();
    pool.settled(&chat, TaskStatus::Review).await;
    let wait = AutopilotConfig {
        on_blocked: HelpAction::Wait,
        ..config()
    };
    pool.core
        .set_autopilot(id, wait.clone(), false)
        .await
        .unwrap();
    let p = pool.core.autopilot(id).await.unwrap().unwrap();
    assert!(p.config.enabled && p.waiting_for_help() && p.due_at.is_none());
    pool.core
        .change_chat_queue(
            id,
            None,
            QueueAction::Submit {
                delivery: Delivery::AfterTask,
                message: "next task".into(),
                client_message_id: "queued".into(),
                turn: None,
                agent: AgentKind::Codex,
                permission: am_agents::PermissionPolicy::ReadOnly,
            },
        )
        .await
        .unwrap();
    pool.core.run_autopilots().await.unwrap();
    pool.core.run_chat_queues().await.unwrap();
    assert_eq!(pool.codex.started().len(), 1);
    let queue = pool.core.chat_queue(id).await.unwrap();
    assert!(!queue.paused && !queue.ready);
    pool.core.set_autopilot(id, config(), false).await.unwrap();
    pool.codex
        .next_run_reports(vec![text("Finished\n[[OCTOAI:DONE]]")]);
    pool.core.run_autopilots().await.unwrap();
    pool.settled(&chat, TaskStatus::Review).await;
    assert!(pool.codex.started()[1]
        .prompt
        .contains("finish the independent steps"));
    pool.core.run_chat_queues().await.unwrap();
    pool.settled(&chat, TaskStatus::Review).await;
    assert!(pool.codex.started()[2].prompt.contains("next task"));
}

#[tokio::test]
async fn wait_for_help_sends_nothing_until_continue_now() {
    let cfg = AutopilotConfig {
        on_blocked: HelpAction::Wait,
        ..config()
    };
    let (pool, chat) = setup(cfg.clone()).await;
    pool.codex
        .next_run_reports(vec![text("Missing file\n[[OCTOAI:BLOCKED]]")]);
    pool.send(&chat, Some("first")).await.unwrap();
    let pending = pool.settled(&chat, TaskStatus::Review).await;
    assert!(pending.active_request_id.is_some());
    pool.core.run_autopilots().await.unwrap();
    let state = pool.core.autopilot(&chat.id).await.unwrap().unwrap();
    assert_eq!(state.runs, 0);
    assert!(state.config.enabled && state.waiting_for_help());
    assert_eq!(pool.codex.started().len(), 1);
    pool.core.set_autopilot(&chat.id, cfg, true).await.unwrap();
    pool.codex
        .next_run_reports(vec![text("Finished\n[[OCTOAI:DONE]]")]);
    pool.core.run_autopilots().await.unwrap();
    pool.settled(&chat, TaskStatus::Review).await;
    assert_eq!(pool.codex.started().len(), 2);
    assert!(pool.codex.started()[1]
        .prompt
        .contains("work on the original goal"));
}
#[tokio::test]
async fn cancelling_a_countdown_holds_the_following_task_for_review() {
    use crate::agent_thread::queue::{Delivery, QueueAction};
    let (pool, chat) = setup(config()).await;
    pool.codex
        .next_run_reports(vec![text("Started\n[[OCTOAI:CONTINUE]]")]);
    pool.send(&chat, Some("first")).await.unwrap();
    pool.settled(&chat, TaskStatus::Review).await;
    pool.core
        .change_chat_queue(
            &chat.id,
            None,
            QueueAction::Submit {
                delivery: Delivery::AfterTask,
                message: "next".into(),
                client_message_id: "later".into(),
                turn: None,
                agent: AgentKind::Codex,
                permission: am_agents::PermissionPolicy::ReadOnly,
            },
        )
        .await
        .unwrap();
    pool.core
        .set_autopilot(
            &chat.id,
            AutopilotConfig {
                enabled: false,
                ..config()
            },
            false,
        )
        .await
        .unwrap();
    pool.core.run_autopilots().await.unwrap();
    pool.core.run_chat_queues().await.unwrap();
    let queue = pool.core.chat_queue(&chat.id).await.unwrap();
    assert!(queue.paused && !queue.ready);
    assert_eq!(queue.items.len(), 1);
    assert_eq!(pool.codex.started().len(), 1);
}
#[tokio::test]
async fn continues_once_and_finishes_without_synthetic_user_input() {
    let (pool, chat) = setup(config()).await;
    pool.codex
        .next_run_reports(vec![text("First step\n[[OCTOAI:CONTINUE]]")]);
    pool.codex
        .next_run_reports(vec![text("Finished\n[[OCTOAI:DONE]]")]);
    pool.send(&chat, Some("build report")).await.unwrap();
    let first = pool.settled(&chat, TaskStatus::Review).await;
    assert!(first.active_request_id.is_some());
    let (a, b) = tokio::join!(pool.core.run_autopilots(), pool.core.run_autopilots());
    a.unwrap();
    b.unwrap();
    let last = pool.settled(&chat, TaskStatus::Review).await;
    assert!(last.active_request_id.is_none());
    pool.core.run_autopilots().await.unwrap();
    let runs = pool.codex.started();
    assert_eq!(runs.len(), 2);
    assert!(runs[1].prompt.contains("work on the original goal"));
    assert!(runs[1].prompt.contains("build report"));
    let events = pool.core.list_thread_events(&chat.id).await.unwrap();
    assert_eq!(events.iter().filter(|e| e.role == "user").count(), 1);
    assert!(!format!("{events:?}").contains("[[OCTOAI:"));
    let p = pool.core.autopilot(&chat.id).await.unwrap().unwrap();
    assert_eq!((p.phase.as_str(), p.runs), ("completed", 1));
}
#[tokio::test]
async fn skip_only_handles_live_and_terminal_forms_without_double_launch() {
    let (pool, chat) = setup(AutopilotConfig {
        follow_up: false,
        ..config()
    })
    .await;
    pool.codex
        .next_run_reports(vec![form(), form(), text("More work")]);
    pool.send(&chat, Some("report")).await.unwrap();
    pool.settled(&chat, TaskStatus::Review).await;
    pool.core.run_autopilots().await.unwrap();
    assert!(pool.core.pending_questions().is_empty());
    assert_eq!(pool.codex.started().len(), 1);
    let turn = pool
        .core
        .list_thread_turns(&chat.id)
        .await
        .unwrap()
        .remove(0);
    let reply = pool
        .core
        .clone()
        .request_questions(
            chat.id.clone(),
            turn.id.clone(),
            serde_json::from_value(json!([{"id":"q","question":"format?"}])).unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(reply["q"], vec!["choose independently"]);
    let events = pool.core.list_thread_events(&chat.id).await.unwrap();
    assert_eq!(events.iter().filter(|e| e.kind == "autopilot").count(), 2);
    assert!(!events.iter().any(|e| e.kind == "question_answered"));
    pool.codex.next_run_reports(vec![form(), form()]);
    pool.send(&chat, Some("another report")).await.unwrap();
    pool.settled(&chat, TaskStatus::Review).await;
    pool.core.run_autopilots().await.unwrap();
    pool.settled(&chat, TaskStatus::Review).await;
    pool.core.run_autopilots().await.unwrap();
    let runs = pool.codex.started();
    assert_eq!(runs.len(), 3);
    assert!(runs[2].prompt.contains("choose independently"));
}
#[tokio::test]
async fn editing_suspends_a_timer_and_cannot_rearm_stop() {
    let (pool, chat) = setup(config()).await;
    pool.send(&chat, Some("finish this")).await.unwrap();
    pool.settled(&chat, TaskStatus::Review).await;
    pool.core.edit_autopilot(&chat.id, true).await.unwrap();
    pool.core.run_autopilots().await.unwrap();
    assert_eq!(pool.codex.started().len(), 1);
    pool.core.edit_autopilot(&chat.id, false).await.unwrap();
    assert!(pool.core.autopilot(&chat.id).await.unwrap().unwrap().due());
    pool.core.edit_autopilot(&chat.id, true).await.unwrap();
    pool.core.stop_agent_thread(&chat.id).await.unwrap();
    pool.core.edit_autopilot(&chat.id, false).await.unwrap();
    pool.core.run_autopilots().await.unwrap();
    assert_eq!(pool.codex.started().len(), 1);
}

#[tokio::test]
async fn retry_on_next_account_preserves_the_prompt_and_counts_once() {
    let pool = Pool::new(&[("First", AgentKind::Codex), ("Next", AgentKind::Codex)]).await;
    let chat = pool.chat().await;
    let saved = pool
        .core
        .update_agent_thread(
            &chat.id,
            am_proto::AgentThreadUpdate {
                rotate_accounts: Some(true),
                account_route: None,
                pinned_account_id: Some(pool.accounts[0].id.clone()),
                ..Default::default()
            },
        )
        .await
        .unwrap();
    let mut cfg = config();
    cfg.max_runs = Some(1);
    cfg.until = Some(now() + chrono::Duration::hours(1));
    pool.core
        .set_autopilot(&saved.id, cfg.clone(), false)
        .await
        .unwrap();
    pool.codex
        .next_run_reports(vec![text("First step\n[[OCTOAI:CONTINUE]]")]);
    pool.send(&saved, Some("build report")).await.unwrap();
    pool.settled(&saved, TaskStatus::Review).await;
    pool.codex
        .next_run_fails_with(vec![NormalizedEvent::UsageLimitReached {
            reset_at: Some(now() + chrono::Duration::hours(2)),
        }]);
    pool.core.run_autopilots().await.unwrap();
    pool.settled(&saved, TaskStatus::Paused).await;
    let next = pool
        .core
        .list_agent_threads(None)
        .await
        .unwrap()
        .into_iter()
        .find(|t| t.continued_from.as_deref() == Some(&saved.id))
        .unwrap();
    assert!(pool.core.autopilot(&saved.id).await.unwrap().is_none());
    pool.codex
        .next_run_reports(vec![text("Done\n[[OCTOAI:DONE]]")]);
    pool.core.run_thread_queued_continuations().await.unwrap();
    pool.settled(&next, TaskStatus::Review).await;
    let state = pool.core.autopilot(&next.id).await.unwrap().unwrap();
    assert_eq!(state.phase, "completed");
    assert_eq!(state.runs, 1);
    assert_eq!(state.config.until, cfg.until);
    let runs = pool.codex.started();
    assert_eq!(runs.len(), 3);
    assert!(runs[2].prompt.contains(&cfg.continue_prompt));
}

#[tokio::test]
async fn stop_manual_input_and_deadlines_win() {
    let (pool, chat) = setup(config()).await;
    pool.send(&chat, Some("first")).await.unwrap();
    pool.settled(&chat, TaskStatus::Review).await;
    pool.send(&chat, Some("manual")).await.unwrap();
    pool.settled(&chat, TaskStatus::Review).await;
    assert!(!pool.codex.started()[1]
        .prompt
        .contains("work on the original goal"));
    pool.core.stop_agent_thread(&chat.id).await.unwrap();
    pool.core.run_autopilots().await.unwrap();
    let mut p = Autopilot::new(config());
    p.config.until = Some(now() - chrono::Duration::seconds(1));
    p.schedule("continue");
    pool.core.save_pilot(&chat.id, &p).await.unwrap();
    pool.core.run_autopilots().await.unwrap();
    assert_eq!(pool.codex.started().len(), 2);
    assert_eq!(
        pool.core.autopilot(&chat.id).await.unwrap().unwrap().phase,
        "expired"
    );
}
#[test]
fn strategies_and_limits_are_independent() {
    let mut p = Autopilot::new(config());
    p.config.strategy = Strategy::Smart;
    p.decide(&[], None, false);
    assert_eq!(p.phase, "review");
    p = Autopilot::new(config());
    p.config.strategy = Strategy::Always;
    p.config.guard = false;
    for _ in 0..18 {
        p.decide(&[], Some("DONE"), false);
        assert!(p.begin(false).is_some());
    }
    assert_eq!(p.runs, 18);
    p.config.max_runs = Some(18);
    p.decide(&[], None, false);
    assert_eq!(p.phase, "limit");
    p = Autopilot::new(config());
    p.decide(&[], None, false);
    for reason in ["continue", "change", "stalled"] {
        p.begin(false);
        p.decide(&[], None, false);
        assert_eq!(p.phase, reason);
    }
    assert!(p.due_at.is_none());
    assert!(strip_status(&mut "example [[OCTOAI:DONE]]".into()).is_none());
    assert!(strip_status(&mut "~~~\n[[OCTOAI:DONE]]".into()).is_none());
}
#[tokio::test]
async fn enabling_while_waiting_releases_a_live_question() {
    let (pool, chat) = setup(AutopilotConfig {
        enabled: false,
        ..config()
    })
    .await;
    pool.send(&chat, Some("first")).await.unwrap();
    pool.settled(&chat, TaskStatus::Review).await;
    let turn = pool
        .core
        .list_thread_turns(&chat.id)
        .await
        .unwrap()
        .remove(0);
    let handle = tokio::spawn(pool.core.clone().request_questions(
        chat.id.clone(),
        turn.id,
        serde_json::from_value(json!([{"id":"q","question":"format?"}])).unwrap(),
    ));
    tokio::time::timeout(std::time::Duration::from_secs(3), async {
        while pool.core.pending_questions().is_empty() {
            tokio::task::yield_now().await
        }
    })
    .await
    .unwrap();
    pool.core
        .set_autopilot(&chat.id, config(), false)
        .await
        .unwrap();
    assert_eq!(
        handle.await.unwrap().unwrap()["q"],
        vec!["choose independently"]
    );
    assert!(pool.core.pending_questions().is_empty());
}
