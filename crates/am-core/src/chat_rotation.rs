//! Interactive chat account selection. A successor has a fresh provider session, while
//! managed files and queued work always have exactly one owner.
use crate::{
    account_health::NextAccount, agent_thread::move_thread_to_agent, provider_accounts::is_ready,
    AppCore, CoreError,
};
use am_proto::{
    new_id, now, AgentKind, AgentThread, AppEvent, ProviderAccountStatus, ProviderUsageWindow,
    RotationStrategy, TaskStatus,
};
use serde_json::json;
use std::time::Duration;

const LIMIT_CACHE_AGE: Duration = Duration::from_secs(300);

/// A secondary window can be monthly, and a primary window can be weekly.
/// Only compare the same time span. Missing data ranks last.
fn weekly_remaining(status: &ProviderAccountStatus) -> Option<f64> {
    let usage = status.usage.as_ref()?;
    let week = usage
        .weekly
        .as_ref()
        .filter(|w| w.minutes.is_none_or(|m| m == 7 * 24 * 60))
        .or_else(|| {
            usage
                .five_hour
                .as_ref()
                .filter(|w| w.minutes == Some(7 * 24 * 60))
        })?;
    (0.0..=100.0)
        .contains(&week.used_percent)
        .then_some(100.0 - week.used_percent)
}

/// A shorter window can be exhausted even with a full week left.
pub(crate) fn exhausted_window(status: &ProviderAccountStatus) -> Option<&ProviderUsageWindow> {
    if status.account.use_credits {
        return None;
    }
    let usage = status.usage.as_ref()?;
    let at = now();
    [&usage.five_hour, &usage.weekly]
        .into_iter()
        .flatten()
        .filter(|window| {
            window.used_percent >= 100.0
                && match window.reset_at {
                    Some(reset) => reset > at,
                    // An undated sample must not block an account forever.
                    None => usage.checked_at.is_none_or(|checked| {
                        (at - checked)
                            .to_std()
                            .is_ok_and(|age| age < LIMIT_CACHE_AGE)
                    }),
                }
        })
        .max_by_key(|window| window.reset_at)
}

/// A text request may use any profile. Once work has begun, automatic
/// continuations must retain the tools already used on this request.
pub(crate) fn supports_tools(candidate: &ProviderAccountStatus, tools: &[String]) -> bool {
    if candidate.account.agent != AgentKind::ModelApi {
        return true;
    }
    let access = candidate.api_access.as_ref();
    tools.iter().all(|tool| match tool.as_str() {
        "command" | "bash" | "powershell" | "run_command" | "exec_command" | "shell" => {
            access.is_some_and(|a| a.commands)
        }
        "read" | "write" | "edit" | "multiedit" | "glob" | "grep" | "apply_patch" | "read_file"
        | "edit_file" | "list_directory" | "list_files" | "search_files" => {
            access.is_some_and(|a| a.files)
        }
        _ => true,
    })
}

/// Start at the top for Auto, or just after the current account for a handoff.
pub(crate) fn pick_account<'a>(
    choices: &'a [ProviderAccountStatus],
    current: Option<&str>,
    strategy: RotationStrategy,
    cooling_down: impl Fn(&str) -> bool,
) -> Option<&'a ProviderAccountStatus> {
    let start = choices
        .iter()
        .position(|s| Some(s.account.id.as_str()) == current)
        .map_or(0, |i| i + 1);
    let mut best = None;
    for candidate in choices[start..].iter().chain(&choices[..start]) {
        let id = candidate.account.id.as_str();
        if Some(id) == current
            || !candidate.in_rotation()
            || !is_ready(candidate)
            || candidate.problem.is_some()
            || cooling_down(id)
            || exhausted_window(candidate).is_some()
        {
            continue;
        }
        if strategy == RotationStrategy::InOrder {
            return Some(candidate);
        }
        // Strict comparison keeps circular order for ties, including unknowns.
        if best.is_none_or(|previous| weekly_remaining(candidate) > weekly_remaining(previous)) {
            best = Some(candidate);
        }
    }
    best
}

impl AppCore {
    /// Share the probe cache and time bound between Auto and later switches.
    pub(crate) async fn refresh_for_balance(
        &self,
        agent: Option<AgentKind>,
        current: Option<&str>,
    ) {
        let refresh = self.refresh_idle_accounts(LIMIT_CACHE_AGE, current, agent);
        if !matches!(
            tokio::time::timeout(Duration::from_secs(5), refresh).await,
            Ok(Ok(()))
        ) {
            tracing::debug!("using last known account limits for rotation");
        }
    }

    /// Failure of a provider process, distinct from a user stop or a budget pause.
    pub(crate) async fn rotate_after_error(
        &self,
        thread: &AgentThread,
        agent: AgentKind,
        account: Option<&str>,
        reason: &str,
    ) -> Result<(), CoreError> {
        if self
            .continue_on_next_account(thread, agent, account, reason)
            .await?
            .is_some()
        {
            return Ok(());
        }
        let mut waiting = thread.clone();
        let retry = now() + chrono::Duration::minutes(1);
        waiting.limit_reset_at = Some(retry);
        waiting.status = TaskStatus::WaitingForLimit;
        waiting.handoff_state = "retrying_after_error".into();
        let saved = am_db::repos::agent_thread::save(&self.db.pool, &waiting).await?;
        self.events.publish(AppEvent::AgentThreadUpdated(saved));
        self.note_limit_reset_deadline(retry);
        Ok(())
    }

    /// Start after the account that failed, wrapping around at most once.
    /// The order of the shared pool never changes as a side effect of a run.
    pub(crate) async fn continue_on_next_account(
        &self,
        thread: &AgentThread,
        current: AgentKind,
        current_id: Option<&str>,
        reason: &str,
    ) -> Result<Option<(NextAccount, AgentThread)>, CoreError> {
        let policy = self.get_limit_policy().await?;
        let mut effective = thread.clone();
        crate::account_groups::apply_strategy(&mut effective, &policy);
        let thread = &effective;
        if thread.rotate_accounts != Some(true)
            || thread.handoff_state == "continued"
            || matches!(thread.status, TaskStatus::Cancelled | TaskStatus::Done)
            || crate::budget::is_percentage_budget(&thread.task_budget)
        {
            return Ok(None);
        }
        let failed = matches!(reason, "error" | "network")
            .then_some(current_id)
            .flatten();
        let cooldowns = am_db::repos::agent_thread::account_cooldowns(
            &self.db.pool,
            thread.workspace_id(),
            failed,
        )
        .await?;
        if thread.rotation_strategy == RotationStrategy::WeeklyBalance {
            self.refresh_for_balance(None, current_id).await;
        }
        let mut choices = self.provider_account_statuses().await?;
        if thread.active_request_id.is_some()
            && choices
                .iter()
                .any(|s| s.account.agent == AgentKind::ModelApi && s.in_rotation())
        {
            let tools =
                am_db::repos::agent_thread_message::request_tools(&self.db.pool, &thread.id)
                    .await?;
            // Keep the current position even if its grants changed during the run.
            choices
                .retain(|s| Some(s.account.id.as_str()) == current_id || supports_tools(s, &tools));
        }
        let priority = self.owner_queue(thread, &policy, &choices).await?;
        let load = self.claims.load(thread, &choices, &policy, &priority);
        let blocked = |id: &str| load.full(id) || cooldowns.iter().any(|(a, _)| a == id);
        crate::account_groups::scoped(
            &mut choices,
            thread,
            &policy,
            if reason == "limit" { current_id } else { None },
            current_id,
            &load,
            blocked,
        )?;
        let Some(next) = load.pick(&choices, current_id, thread.rotation_strategy, blocked) else {
            return Ok(None);
        };
        let remaining = weekly_remaining(next);
        let next = self.account_runtime(next)?;
        let mut child = thread.clone();
        let profile = self.agent_target_profile(next.agent).await;
        move_thread_to_agent(&mut child, current, next.agent, profile);
        child.id = new_id();
        // Keep materialized paths. The source message retains its attachments
        // and is referenced by active_request_id across successive switches.
        child.objective = am_agents::attachments::display_text(&thread.objective);
        child.workspace_thread_id = Some(thread.workspace_id().to_owned());
        child.continued_from = Some(thread.id.clone());
        child.preferred_agent = Some(next.agent);
        child.pinned_account_id = Some(next.id.clone());
        child.provider_account_id = None;
        child.status = TaskStatus::Queued;
        child.switch_back = false;
        child.switch_back_pending = false;
        child.created_at = now();
        child.updated_at = child.created_at;
        child.limit_reset_at = None;
        child.handoff_state = "account_fallback_active".into();
        let from = match current_id {
            Some(id) => self.provider_account_name(id).await,
            None => None,
        };
        if !am_db::repos::agent_thread::continue_chat(&self.db.pool, thread, &mut child).await? {
            return Ok(None);
        }
        self.retries.forget(&thread.id);
        self.events
            .publish(AppEvent::AgentThreadCreated(child.clone()));
        if let Ok(Some(previous)) = self.get_agent_thread(&thread.id).await {
            self.events.publish(AppEvent::AgentThreadUpdated(previous));
        }
        let _ = self.activity(child.project_id.clone(), None, "thread.account_switched", json!({
            "thread_id": child.id, "previous_thread_id": thread.id,
            "from_agent": current.as_str(), "to_agent": next.agent.as_str(),
            "account_id": next.id, "from_name": from, "to_name": next.name, "reason": reason,
            "rotation_strategy": child.rotation_strategy, "weekly_remaining": remaining,
        })).await;
        self.wake_scheduler();
        Ok(Some((
            NextAccount {
                account_id: next.id,
                name: next.name,
                agent: next.agent,
            },
            child,
        )))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::agents::testing::Pool;
    use am_proto::{AgentThreadUpdate, ProviderUsage, RotationStrategy::*};

    #[tokio::test]
    async fn rotation_checks_commands_and_files_independently() {
        let pool = Pool::new(&[("API", AgentKind::ModelApi)]).await;
        let mut candidate = pool.status(0).await;
        for files in [false, true] {
            for commands in [false, true] {
                candidate.api_access = Some(am_proto::ApiAccess {
                    rotation: true,
                    files,
                    commands,
                });
                assert!(supports_tools(&candidate, &[]));
                assert_eq!(
                    supports_tools(&candidate, &["list_directory".into()]),
                    files
                );
                assert_eq!(supports_tools(&candidate, &["bash".into()]), commands);
                assert_eq!(
                    supports_tools(&candidate, &["edit_file".into(), "run_command".into()]),
                    files && commands
                );
            }
        }
    }

    fn window(used_percent: f64, minutes: u32) -> Option<ProviderUsageWindow> {
        Some(ProviderUsageWindow {
            percent_per_hour: None,
            forecasts: vec![],
            used_percent,
            reset_at: Some(now() + chrono::Duration::hours(2)),
            minutes: Some(minutes),
        })
    }

    #[tokio::test]
    async fn global_auto_claims_free_accounts_across_providers_and_releases_on_drop() {
        use crate::account_groups::Selection;
        let pool = Pool::new(&[("A", AgentKind::Codex), ("B", AgentKind::ClaudeCode)]).await;
        for (i, used) in [(0, 60.0), (1, 10.0)] {
            let a = &pool.accounts[i];
            pool.core
                .report_usage(
                    a.agent,
                    Some(&a.id),
                    &ProviderUsage {
                        weekly: window(used, 10080),
                        ..Default::default()
                    },
                )
                .await;
        }
        let mut chat = pool.chat().await;
        chat.account_route = Some("auto".into());
        chat.rotate_accounts = Some(true);
        chat.rotation_strategy = WeeklyBalance;
        let claim = || pool.core.claim_chat(&chat, AgentKind::Codex);
        let Selection::Ready(_, AgentKind::ClaudeCode, first) = claim().await.unwrap() else {
            panic!("expected B")
        };
        let Selection::Ready(_, AgentKind::Codex, _second) = claim().await.unwrap() else {
            panic!("expected A")
        };
        assert!(matches!(
            claim().await.unwrap(),
            Selection::Wait("waiting_for_slot", None)
        ));
        drop(first);
        assert!(matches!(
            claim().await.unwrap(),
            Selection::Ready(_, AgentKind::ClaudeCode, _)
        ));
        chat.account_route = Some("auto@codex".into());
        assert!(matches!(
            pool.core.claim_chat(&chat, AgentKind::Codex).await.unwrap(),
            Selection::Wait(..)
        ));
    }

    #[tokio::test]
    async fn parallel_group_uses_idle_accounts_then_shares_and_counts_each_lease() {
        use crate::account_groups::Selection;
        let pool = Pool::new(&[("A", AgentKind::Codex), ("B", AgentKind::Codex)]).await;
        let mut policy = pool.core.get_limit_policy().await.unwrap();
        policy.account_groups = vec![serde_json::from_value(json!({
            "id": "test-team", "name": "Team", "accounts": [pool.accounts[0].id, pool.accounts[1].id],
            "allow_parallel": true, "strategy": "in_order"
        })).unwrap()];
        pool.core.set_limit_policy(policy.clone()).await.unwrap();
        let mut chat = pool.chat().await;
        chat.account_route = Some("test-team".into());
        chat.rotate_accounts = Some(true);
        chat.rotation_strategy = InOrder;
        let claim = || pool.core.claim_chat(&chat, AgentKind::Codex);
        let mut leases = Vec::new();
        for index in [0, 1, 0, 1] {
            let Selection::Ready(id, _, lease) = claim().await.unwrap() else {
                panic!("expected account")
            };
            assert_eq!(id, pool.accounts[index].id);
            leases.push(lease);
        }
        policy.account_groups[0].allow_parallel = Some(false);
        pool.core.set_limit_policy(policy).await.unwrap();
        leases.pop();
        assert!(matches!(
            claim().await.unwrap(),
            Selection::Wait("waiting_for_slot", None)
        ));
        leases.remove(1);
        assert!(
            matches!(claim().await.unwrap(), Selection::Ready(id, _, _) if id == pool.accounts[1].id)
        );
    }

    #[tokio::test]
    async fn advanced_group_can_queue_on_a_specific_account_and_restore_ordinary_rules() {
        use crate::account_groups::Selection;
        let pool = Pool::new(&[("A", AgentKind::Codex)]).await;
        let mut policy = pool.core.get_limit_policy().await.unwrap();
        let id = &pool.accounts[0].id;
        policy.account_groups = vec![serde_json::from_value(json!({
            "id": "test-team", "name": "Team", "accounts": [id], "advanced": true,
            "allow_multiple": true, "allow_parallel": false, "lend": false, "own_first": true
        }))
        .unwrap()];
        pool.core.set_limit_policy(policy.clone()).await.unwrap();
        let mut chat = pool.chat().await;
        chat.account_route = Some("test-team".into());
        chat.rotate_accounts = Some(true);
        chat.rotation_strategy = InOrder;
        let claim = || pool.core.claim_chat(&chat, AgentKind::Codex);
        let Selection::Ready(_, _, first) = claim().await.unwrap() else {
            panic!("expected A")
        };
        assert!(
            matches!(claim().await.unwrap(), Selection::Wait("waiting_for_account_queue", Some(a)) if &a == id)
        );
        policy.account_groups[0].allow_multiple = Some(false);
        policy.account_groups[0].allow_parallel = Some(true);
        pool.core.set_limit_policy(policy.clone()).await.unwrap();
        assert!(matches!(
            claim().await.unwrap(),
            Selection::Wait("waiting_for_slot", None)
        ));
        policy.account_groups[0].advanced = Some(false);
        pool.core.set_limit_policy(policy).await.unwrap();
        let group = &pool.core.get_limit_policy().await.unwrap().account_groups[0];
        assert!(group.shares_accounts() && !group.prioritizes_owner() && group.runs_parallel());
        assert!(!group.lend && group.allow_multiple == Some(false));
        assert!(matches!(claim().await.unwrap(), Selection::Ready(..)));
        drop(first);
    }

    #[tokio::test]
    async fn group_reserve_requires_limits_and_explicit_lending() {
        use am_proto::{AccountGroup, AvailabilityState};
        let pool = Pool::new(&[
            ("A", AgentKind::Codex),
            ("B", AgentKind::Codex),
            ("C", AgentKind::ClaudeCode),
        ])
        .await;
        let mut chat = pool.chat().await;
        chat.account_route = Some("primary1".into());
        chat.rotate_accounts = Some(true);
        let mut p = pool.core.get_limit_policy().await.unwrap();
        p.account_groups = ["primary1", "another2"]
            .iter()
            .enumerate()
            .map(|(i, id)| AccountGroup {
                id: id.to_string(),
                name: id.to_string(),
                accounts: vec![pool.accounts[i].id.clone()],
                reserve: "shared".into(),
                lend: false,
                advanced: None,
                allow_multiple: None,
                allow_parallel: None,
                own_first: None,
                strategy: None,
                reserve_account_id: None,
                reserve_group_id: None,
            })
            .collect();
        let statuses = vec![
            pool.status(0).await,
            pool.status(1).await,
            pool.status(2).await,
        ];
        let ids = |p: &am_proto::LimitPolicy, limited: bool, auth: bool| {
            let mut list = statuses.clone();
            if limited {
                list[0].availability = AvailabilityState::Limited;
            }
            list[0].authenticated = auth;
            crate::account_groups::scoped(
                &mut list,
                &chat,
                p,
                None,
                None,
                &Default::default(),
                |_| false,
            )
            .unwrap();
            list.into_iter().map(|s| s.account.id).collect::<Vec<_>>()
        };
        let (a, b, c) = (
            pool.accounts[0].id.clone(),
            pool.accounts[1].id.clone(),
            pool.accounts[2].id.clone(),
        );
        assert_eq!(ids(&p, false, true), vec![a.clone()]);
        assert_eq!(ids(&p, true, false), vec![a.clone()]);
        assert_eq!(ids(&p, true, true), vec![c.clone()]);
        let mut no_spare = statuses[..2].to_vec();
        no_spare[0].availability = AvailabilityState::Limited;
        crate::account_groups::scoped(
            &mut no_spare,
            &chat,
            &p,
            None,
            None,
            &Default::default(),
            |_| false,
        )
        .unwrap();
        assert_eq!(no_spare[0].account.id, a);
        p.account_groups[1].lend = true;
        assert_eq!(ids(&p, true, true), vec![c.clone(), b.clone()]);
        p.account_groups[0].reserve = "other".into();
        p.account_groups[0].reserve_group_id = Some("another2".into());
        assert_eq!(ids(&p, true, true), vec![b]);
        p.account_groups[1].lend = false;
        assert_eq!(ids(&p, true, true), vec![a.clone()]);
        p.account_groups[0].reserve = "free".into();
        p.account_groups[0].reserve_account_id = Some(c.clone());
        p.ungrouped_strategy = Some(am_proto::GroupStrategy::Off);
        assert_eq!(ids(&p, true, true), vec![c]);
        p.account_groups[0].reserve_account_id = Some("missing".into());
        assert_eq!(ids(&p, true, true), vec![a.clone()]);
        p.account_groups[0].reserve = "none".into();
        assert_eq!(ids(&p, true, true), vec![a]);
    }

    #[tokio::test]
    async fn auto_balances_the_chosen_provider_by_default_then_keeps_the_result() {
        let pool = Pool::new(&[
            ("Other provider", AgentKind::ClaudeCode),
            ("A", AgentKind::Codex),
            ("B", AgentKind::Codex),
            ("C", AgentKind::Codex),
        ])
        .await;
        // The other provider has more quota but is not a starting candidate.
        pool.core
            .report_usage(
                AgentKind::ClaudeCode,
                Some(&pool.accounts[0].id),
                &ProviderUsage {
                    weekly: window(0.0, 10080),
                    ..Default::default()
                },
            )
            .await;
        for (index, used) in [(1, 90.0), (2, 55.0), (3, 10.0)] {
            pool.codex.answers_limits(
                &pool.accounts[index].id,
                Ok(am_agents::AccountLimits {
                    usage: ProviderUsage {
                        weekly: window(used, 10080),
                        ..Default::default()
                    },
                    usable: Some(true),
                }),
            );
        }
        let chat = pool.chat().await;
        pool.core
            .update_agent_thread(
                &chat.id,
                AgentThreadUpdate {
                    rotate_accounts: Some(true),
                    ..Default::default()
                },
            )
            .await
            .unwrap();
        pool.send(&chat, Some("Start")).await.unwrap();
        let first = pool.settled(&chat, TaskStatus::Review).await;
        let chosen = &pool.accounts[3].id;
        assert_eq!(first.provider_account_id.as_ref(), Some(chosen));
        assert_eq!(first.pinned_account_id.as_ref(), Some(chosen));
        assert_eq!(pool.codex.questions().len(), 3);
        assert!(pool.claude.questions().is_empty());

        pool.core
            .report_usage(
                AgentKind::Codex,
                Some(chosen),
                &ProviderUsage {
                    weekly: window(95.0, 10080),
                    ..Default::default()
                },
            )
            .await;
        for strategy in [WeeklyBalance, InOrder] {
            pool.core
                .update_agent_thread(
                    &chat.id,
                    AgentThreadUpdate {
                        rotation_strategy: Some(strategy),
                        ..Default::default()
                    },
                )
                .await
                .unwrap();
            pool.send(&chat, Some("Follow up")).await.unwrap();
            let saved = pool.settled(&chat, TaskStatus::Review).await;
            assert_eq!(saved.provider_account_id.as_ref(), Some(chosen));
        }
        assert!(pool.codex.questions().is_empty());
        assert_eq!(pool.codex.started().len(), 3);

        // Explicitly choosing Auto again uses the updated quotas on the next send.
        pool.core
            .update_agent_thread(
                &chat.id,
                AgentThreadUpdate {
                    account_route: None,
                    pinned_account_id: Some(String::new()),
                    rotation_strategy: Some(WeeklyBalance),
                    ..Default::default()
                },
            )
            .await
            .unwrap();
        pool.send(&chat, Some("Choose again")).await.unwrap();
        let switched = pool.settled(&chat, TaskStatus::Review).await;
        assert_eq!(
            switched.provider_account_id.as_ref(),
            Some(&pool.accounts[2].id)
        );
        assert_eq!(switched.pinned_account_id, switched.provider_account_id);
    }

    #[tokio::test]
    async fn follow_up_after_final_quota_sample_starts_once_on_next_account() {
        let pool = Pool::new(&[("First", AgentKind::Codex), ("Next", AgentKind::Codex)]).await;
        let chat = pool.chat().await;
        pool.core
            .update_agent_thread(
                &chat.id,
                AgentThreadUpdate {
                    rotate_accounts: Some(true),
                    rotation_strategy: Some(InOrder),
                    account_route: None,
                    pinned_account_id: Some(pool.accounts[0].id.clone()),
                    ..Default::default()
                },
            )
            .await
            .unwrap();
        pool.send(&chat, Some("Build the calendar")).await.unwrap();
        let done = pool.settled(&chat, TaskStatus::Review).await;
        assert!(done.active_request_id.is_none());
        pool.core
            .report_usage(
                AgentKind::Codex,
                Some(&pool.accounts[0].id),
                &ProviderUsage {
                    five_hour: window(100.0, 300),
                    ..Default::default()
                },
            )
            .await;
        pool.send(&done, Some("Add timezone support"))
            .await
            .unwrap();
        let next = pool
            .core
            .list_agent_threads(None)
            .await
            .unwrap()
            .into_iter()
            .find(|t| t.continued_from.as_deref() == Some(&chat.id))
            .expect("follow-up should create a continuation");
        pool.core.run_thread_queued_continuations().await.unwrap();
        let end = pool.settled(&next, TaskStatus::Review).await;
        assert_eq!(end.provider_account_id.as_ref(), Some(&pool.accounts[1].id));
        let runs = pool.codex.started();
        assert_eq!(runs.len(), 2);
        assert!(runs[1].prompt.contains("Build the calendar"));
        assert!(runs[1].prompt.contains("Add timezone support"));
    }

    #[tokio::test]
    async fn auto_respects_list_order_when_disabled_and_skips_exhausted_windows() {
        let pool = Pool::new(&[
            ("Exhausted", AgentKind::Codex),
            ("Unknown", AgentKind::Codex),
            ("B", AgentKind::Codex),
            ("C", AgentKind::Codex),
        ])
        .await;
        for index in [0, 2, 3] {
            pool.core
                .report_usage(
                    AgentKind::Codex,
                    Some(&pool.accounts[index].id),
                    &ProviderUsage {
                        weekly: window(if index == 0 { 0.0 } else { 20.0 }, 10080),
                        five_hour: (index == 0).then(|| window(100.0, 300)).flatten(),
                        ..Default::default()
                    },
                )
                .await;
        }
        for (rotate, strategy, expected) in [
            (false, WeeklyBalance, 1),
            (true, InOrder, 1),
            (true, WeeklyBalance, 2),
        ] {
            let chat = pool.chat().await;
            pool.core
                .update_agent_thread(
                    &chat.id,
                    AgentThreadUpdate {
                        rotate_accounts: Some(rotate),
                        rotation_strategy: Some(strategy),
                        ..Default::default()
                    },
                )
                .await
                .unwrap();
            pool.send(&chat, Some("Start")).await.unwrap();
            let saved = pool.settled(&chat, TaskStatus::Review).await;
            assert_eq!(
                saved.provider_account_id.as_ref(),
                Some(&pool.accounts[expected].id)
            );
            if expected == 1 {
                assert!(pool.codex.questions().is_empty());
            }
        }
    }

    #[tokio::test]
    async fn weekly_balance_skips_unavailable_accounts_and_breaks_ties_in_circular_order() {
        let pool = Pool::new(&[
            ("First", AgentKind::Codex),
            ("Current", AgentKind::Codex),
            ("Unknown", AgentKind::ClaudeCode),
            ("Next", AgentKind::Codex),
        ])
        .await;
        let mut choices = pool.core.provider_account_statuses().await.unwrap();
        let select = |choices: &[ProviderAccountStatus], strategy, blocked: Option<usize>| {
            pick_account(choices, Some(&pool.accounts[1].id), strategy, |id| {
                blocked.is_some_and(|i| pool.accounts[i].id == id)
            })
            .map(|s| s.account.label.clone())
        };
        assert_eq!(
            select(&choices, WeeklyBalance, None).as_deref(),
            Some("Unknown")
        );
        for (index, used) in [(0, 15.0), (1, 0.0), (3, 15.0)] {
            choices[index].usage = Some(ProviderUsage {
                weekly: window(used, 10080),
                ..Default::default()
            });
        }
        assert_eq!(select(&choices, InOrder, None).as_deref(), Some("Unknown"));
        assert_eq!(
            select(&choices, WeeklyBalance, None).as_deref(),
            Some("Next")
        );
        assert_eq!(
            select(&choices, WeeklyBalance, Some(3)).as_deref(),
            Some("First")
        );
        choices[3].usage.as_mut().unwrap().five_hour = window(100.0, 300);
        assert_eq!(
            select(&choices, WeeklyBalance, None).as_deref(),
            Some("First")
        );
        choices[0].usage.as_mut().unwrap().weekly = window(0.0, 43200);
        assert_eq!(
            select(&choices, WeeklyBalance, None).as_deref(),
            Some("Unknown")
        );
        choices[0].usage.as_mut().unwrap().five_hour = window(23.0, 10080);
        assert_eq!(weekly_remaining(&choices[0]), Some(77.0));
        choices[0].account.enabled = false;
        choices[2].authenticated = false;
        assert!(select(&choices, WeeklyBalance, None).is_none());
    }

    #[tokio::test]
    async fn weekly_balance_refreshes_before_switching_and_the_successor_keeps_the_strategy() {
        let pool = Pool::new(&[
            ("First", AgentKind::Codex),
            ("Pinned", AgentKind::Codex),
            ("Next", AgentKind::Codex),
            ("Limited", AgentKind::Codex),
        ])
        .await;
        let thread = pool.chat().await;
        assert_eq!(thread.rotation_strategy, WeeklyBalance);
        let updated = pool
            .core
            .update_agent_thread(
                &thread.id,
                am_proto::AgentThreadUpdate {
                    rotate_accounts: Some(true),
                    account_route: None,
                    pinned_account_id: Some(pool.accounts[1].id.clone()),
                    ..Default::default()
                },
            )
            .await
            .unwrap();
        // A status update carrying stale preferences cannot revert the new strategy.
        let mut stale = updated.clone();
        stale.rotation_strategy = InOrder;
        let saved = am_db::repos::agent_thread::save(&pool.core.db.pool, &stale)
            .await
            .unwrap();
        assert_eq!(saved.rotation_strategy, WeeklyBalance);
        for (index, used) in [(0, 18.5), (2, 70.0), (3, 1.0)] {
            pool.codex.answers_limits(
                &pool.accounts[index].id,
                Ok(am_agents::AccountLimits {
                    usage: ProviderUsage {
                        weekly: window(used, 10080),
                        ..Default::default()
                    },
                    usable: Some(index != 3),
                }),
            );
        }
        pool.codex
            .next_run_fails_with(vec![am_agents::NormalizedEvent::UsageLimitReached {
                reset_at: Some(now() + chrono::Duration::hours(1)),
            }]);
        pool.send(&saved, Some("Continue the task")).await.unwrap();
        pool.settled(&saved, TaskStatus::Paused).await;
        assert_eq!(
            pool.codex.started()[0].account_id.as_ref(),
            Some(&pool.accounts[1].id)
        );
        let next = pool
            .core
            .list_agent_threads(None)
            .await
            .unwrap()
            .into_iter()
            .find(|t| t.continued_from.as_deref() == Some(&saved.id))
            .unwrap();
        assert_eq!(next.rotation_strategy, WeeklyBalance);
        assert_eq!(next.pinned_account_id.as_ref(), Some(&pool.accounts[0].id));
        assert_eq!(pool.codex.questions().len(), 3);
        pool.core.run_thread_queued_continuations().await.unwrap();
        let end = pool.settled(&next, TaskStatus::Review).await;
        assert_eq!(end.provider_account_id.as_ref(), Some(&pool.accounts[0].id));
        let activity = pool.activity(&next, "thread.account_switched").await;
        assert_eq!(activity[0]["weekly_remaining"], 81.5);
        assert_eq!(activity[0]["rotation_strategy"], "weekly_balance");
    }
}
