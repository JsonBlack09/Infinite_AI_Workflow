use super::*;
use crate::agents::testing::Pool;

#[tokio::test]
async fn switch_both_ways_on_one_turn_without_echoing_input_or_advancing_queue() {
    for agent in [AgentKind::Codex, AgentKind::ClaudeCode] {
        let pool = Pool::new(&[("work", agent)]).await;
        let cli = if agent == AgentKind::Codex {
            &pool.codex
        } else {
            &pool.claude
        };
        let core = &pool.core;
        let chat = pool.chat().await;
        let id = &chat.id;
        for _ in 0..3 {
            cli.next_run_waits("native");
        }
        let turn = core
            .run_agent_thread(
                id,
                agent,
                PermissionPolicy::WorkspaceWrite,
                Some("Write a test".into()),
            )
            .await
            .unwrap();
        assert!(core
            .change_turn_permission(id, "stale", PermissionPolicy::Autonomous)
            .await
            .is_err());
        assert!(core
            .change_turn_permission("different", &turn, PermissionPolicy::Autonomous)
            .await
            .is_err());
        core.change_chat_queue(
            id,
            None,
            queue::QueueAction::Submit {
                delivery: queue::Delivery::AfterTask,
                agent,
                permission: PermissionPolicy::ReadOnly,
                message: "Later".into(),
                client_message_id: "queued".into(),
                turn: None,
            },
        )
        .await
        .unwrap();
        for policy in [PermissionPolicy::Autonomous, PermissionPolicy::ReadOnly] {
            tokio::time::timeout(
                std::time::Duration::from_secs(8),
                core.change_turn_permission(id, &turn, policy),
            )
            .await
            .unwrap()
            .unwrap();
            core.change_turn_permission(id, &turn, policy)
                .await
                .unwrap();
            let running = core.get_agent_thread(id).await.unwrap().unwrap();
            assert_eq!(running.permission, permission_to_string(policy));
            assert_eq!(running.status, TaskStatus::Running);
            let turns = core.list_thread_turns(id).await.unwrap();
            assert_eq!(turns.len(), 1);
            assert_eq!(turns[0].id, turn);
            assert_eq!(turns[0].permission, running.permission);
            assert_eq!(turns[0].agent_session_id.as_deref(), Some("native"));
            assert_eq!(core.chat_queue(id).await.unwrap().items.len(), 1);
            let runs = cli.started();
            let last = runs.last().unwrap();
            assert_eq!(last.permission, policy);
            assert_eq!(last.account_id, runs[0].account_id);
            assert!(!last.prompt.contains("Write a test"));
        }
        core.stop_agent_thread(id).await.unwrap();
        pool.settled(&chat, TaskStatus::Paused).await;
        assert_eq!(cli.started().len(), 3);
        assert!(core
            .change_turn_permission(id, &turn, PermissionPolicy::Autonomous)
            .await
            .is_err());
        let messages = core.list_thread_events(id).await.unwrap();
        assert_eq!(
            messages.iter().filter(|e| e.kind == "user_message").count(),
            1
        );
    }
}

#[tokio::test]
async fn failed_permission_switch_pauses_and_keeps_the_last_confirmed_policy() {
    let pool = Pool::new(&[("work", AgentKind::Codex)]).await;
    let chat = pool.chat().await;
    pool.codex.next_run_waits("native");
    let turn = pool
        .core
        .run_agent_thread(
            &chat.id,
            AgentKind::Codex,
            PermissionPolicy::ReadOnly,
            Some("Look".into()),
        )
        .await
        .unwrap();
    pool.codex.next_run_fails_to_start("resume failed");
    let result = pool
        .core
        .change_turn_permission(&chat.id, &turn, PermissionPolicy::Autonomous)
        .await;
    assert!(result.is_err());
    let saved = pool.settled(&chat, TaskStatus::Paused).await;
    assert_eq!(saved.permission, "read_only");
    assert_eq!(pool.codex.started().len(), 1);
}
