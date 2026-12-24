//! How much of its limits each account of the pool has used.
//!
//! A run reports the limits of its own account with every answer. Apart from
//! that they only change by a reset, whose time is known, and by work outside
//! of Infinite AI Workflow. So an idle account is asked rarely, and only while somebody
//! looks. The last report outlives the daemon as a row of the settings table.

use std::collections::{HashMap, HashSet};
use std::sync::Mutex;
use std::time::{Duration, Instant};

use am_agents::{AccountLimits, NormalizedEvent};
use am_proto::{
    now, AgentKind, AppEvent, AvailabilityState, ProviderUsage, ProviderUsageWindow, TaskStatus,
};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

use crate::account_health::{sign_in_stamp, RunAccount};
use crate::provider_accounts::AccountRuntime;
use crate::usage_forecast::{Activity, History};
use crate::{AppCore, CoreError};

const USAGE_KEY: &str = "provider_account_usage:";
/// A run repeats the same numbers every few seconds. They are stored this often.
const REPEAT_AFTER_SECS: i64 = 60;
/// An account that gave no answer is asked again after this time.
const RETRY_AFTER: Duration = Duration::from_secs(5 * 60);
/// The last report before a limit often says 99 percent.
const EXHAUSTED_PERCENT: f64 = 99.0;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub(crate) struct StoredUsage {
    #[serde(flatten)]
    pub usage: ProviderUsage,
    /// Stamp of the sign-in at that time. A new one can be another account.
    sign_in: Option<String>,
    #[serde(default)]
    owner: Option<String>,
    #[serde(default)]
    short_history: History,
    #[serde(default)]
    long_history: History,
}

impl StoredUsage {
    fn with_rates(mut self, at: DateTime<Utc>) -> Self {
        for (window, history) in [
            (&mut self.usage.five_hour, &self.short_history),
            (&mut self.usage.weekly, &self.long_history),
        ] {
            if let Some(window) = window {
                history.attach(window);
            }
        }
        self.usage = self.usage.at(at);
        self
    }
}

#[derive(Default)]
pub(crate) struct AccountUsage {
    pub(crate) activity: std::sync::Arc<Activity>,
    /// Runs in parallel report the same account.
    store: tokio::sync::Mutex<()>,
    /// One round of questions at a time.
    round: tokio::sync::Mutex<()>,
    asked: Mutex<HashMap<String, Instant>>,
}

impl AccountUsage {
    fn is_due(
        &self,
        account: &AccountRuntime,
        last: Option<&StoredUsage>,
        max_age: Duration,
    ) -> bool {
        let known = last.is_some_and(|last| {
            last.sign_in == account.sign_in
                && last.usage.checked_at.is_some_and(|checked_at| {
                    (now() - checked_at).to_std().is_ok_and(|age| age < max_age)
                })
        });
        let asked = self.asked.lock().is_ok_and(|asked| {
            asked
                .get(&account.id)
                .is_some_and(|at| at.elapsed() < max_age.min(RETRY_AFTER))
        });
        !known && !asked
    }

    fn note_question(&self, id: &str) {
        if let Ok(mut asked) = self.asked.lock() {
            asked.insert(id.to_string(), Instant::now());
        }
    }
}

/// When the account works again, judged by the windows that ran out.
fn exhausted_until(usage: &ProviderUsage) -> Option<DateTime<Utc>> {
    [&usage.five_hour, &usage.weekly]
        .into_iter()
        .flatten()
        .filter(|window| window.used_percent >= EXHAUSTED_PERCENT)
        .filter_map(|window| window.reset_at)
        .max()
}

impl AppCore {
    /// The last report about each account.
    pub(crate) async fn account_usages(&self) -> Result<HashMap<String, StoredUsage>, CoreError> {
        let _guard = self.account_usage.store.lock().await;
        let at = now();
        let rows = am_db::repos::settings::list_prefixed(&self.db.pool, USAGE_KEY).await?;
        let mut usages = HashMap::new();
        for (id, value) in rows {
            let Ok(mut stored) = serde_json::from_str::<StoredUsage>(&value) else {
                continue;
            };
            // Idle accounts may not receive another report for weeks. Remove
            // expired blocks from SQLite even if only the sidebar is opened.
            let short = stored.short_history.prune(at.timestamp());
            let long = stored.long_history.prune(at.timestamp());
            if short || long {
                let value = serde_json::to_string(&stored)
                    .map_err(|err| CoreError::Other(err.to_string()))?;
                am_db::repos::settings::set(&self.db.pool, &format!("{USAGE_KEY}{id}"), &value)
                    .await?;
            }
            usages.insert(id, stored.with_rates(at));
        }
        Ok(usages)
    }

    pub(crate) async fn forget_account_usage(&self, id: &str) -> Result<(), CoreError> {
        let _guard = self.account_usage.store.lock().await;
        self.account_usage.activity.forget(id);
        Ok(am_db::repos::settings::delete(&self.db.pool, &format!("{USAGE_KEY}{id}")).await?)
    }

    /// Takes over what a run says about the limits of its account.
    pub(crate) async fn report_usage(
        &self,
        agent: AgentKind,
        account_id: Option<&str>,
        report: &ProviderUsage,
    ) {
        let mut usage = self.update_provider_usage(agent, report);
        if let Some(id) = account_id {
            match self.store_usage(id, report, false).await {
                Ok(Some(stored)) => usage = stored,
                _ => return,
            }
        }
        self.events.publish(AppEvent::ProviderUsageUpdated {
            agent,
            usage,
            account_id: account_id.map(str::to_string),
        });
    }

    /// When an account at its limit works again, if its last report tells.
    pub(crate) async fn limit_end(&self, account_id: &str) -> Option<DateTime<Utc>> {
        exhausted_until(&self.account_usages().await.ok()?.get(account_id)?.usage)
    }

    /// Stores a report and returns the resulting usage, or `None` when it only
    /// repeats the last one. An incomplete report leaves out what the provider
    /// did not mention.
    async fn store_usage(
        &self,
        id: &str,
        report: &ProviderUsage,
        complete: bool,
    ) -> Result<Option<ProviderUsage>, CoreError> {
        let account = self.account_by_id(id).await?;
        let home = self.account_home(&account)?;
        let key = format!("{USAGE_KEY}{id}");
        let _guard = self.account_usage.store.lock().await;
        let sign_in = sign_in_stamp(&account, home.as_deref());
        let owner = self
            .account_probes
            .usage_owner(&account, sign_in.as_deref());
        let previous = am_db::repos::settings::get(&self.db.pool, &key)
            .await?
            .and_then(|value| serde_json::from_str::<StoredUsage>(&value).ok())
            .filter(|stored| match (&stored.owner, &owner) {
                (Some(old), Some(current)) => old == current,
                _ => stored.sign_in == sign_in,
            });
        let owner = owner.or_else(|| previous.as_ref()?.owner.clone());
        let (last, mut short_history, mut long_history) = previous
            .map(|stored| (stored.usage, stored.short_history, stored.long_history))
            .unwrap_or_default();
        let at = now();
        let merge = |new: &Option<ProviderUsageWindow>, old: &Option<ProviderUsageWindow>| {
            new.clone().or_else(|| old.clone().filter(|_| !complete))
        };
        let usage = ProviderUsage {
            five_hour: merge(&report.five_hour, &last.five_hour),
            weekly: merge(&report.weekly, &last.weekly),
            checked_at: Some(at),
        };
        let repeated = usage.five_hour == last.five_hour && usage.weekly == last.weekly;
        let recent = last
            .checked_at
            .is_some_and(|checked_at| (at - checked_at).num_seconds() < REPEAT_AFTER_SECS);
        if repeated && recent && !complete {
            return Ok(None);
        }
        for (index, (history, old, new)) in [
            (&mut short_history, &last.five_hour, &report.five_hour),
            (&mut long_history, &last.weekly, &report.weekly),
        ]
        .into_iter()
        .enumerate()
        {
            history.prune(at.timestamp());
            if let Some(window) = new {
                let span = self.account_usage.activity.sample(id, index);
                if !complete {
                    history.observe(at.timestamp(), span, old.as_ref(), window);
                }
            }
        }
        let stored = StoredUsage {
            usage,
            sign_in,
            owner,
            short_history,
            long_history,
        };
        let value =
            serde_json::to_string(&stored).map_err(|err| CoreError::Other(err.to_string()))?;
        am_db::repos::settings::set(&self.db.pool, &key, &value).await?;
        Ok(Some(stored.with_rates(at).usage))
    }

    /// Asks the providers about every account whose last report is older than
    /// `max_age`. Returns at once, the answers arrive as events.
    pub fn refresh_account_usage(&self, max_age: Duration) {
        let core = self.clone();
        tokio::spawn(async move {
            if let Err(error) = core.ask_about_usage(max_age).await {
                tracing::debug!(%error, "account limits were not refreshed");
            }
        });
    }

    async fn ask_about_usage(&self, max_age: Duration) -> Result<(), CoreError> {
        self.refresh_idle_accounts(max_age, None, None).await
    }

    pub(crate) async fn refresh_idle_accounts(
        &self,
        max_age: Duration,
        exclude: Option<&str>,
        agent: Option<AgentKind>,
    ) -> Result<(), CoreError> {
        // Whoever comes second waits here and then finds fresh answers.
        let _round = self.account_usage.round.lock().await;
        let usages = self.account_usages().await?;
        let in_use = self.accounts_in_use().await?;
        let mut due = Vec::new();
        for status in self.provider_account_statuses_for(agent).await? {
            if !status.installed
                || !status.account.enabled
                || !status.authenticated
                || Some(status.account.id.as_str()) == exclude
                || in_use.contains(&status.account.id)
            {
                continue;
            }
            let account = self.account_runtime(&status)?;
            let last = usages.get(&account.id);
            if self.account_usage.is_due(&account, last, max_age) {
                due.push((account, status.account.use_credits));
            }
        }
        // Two at a time: a pool is done in seconds and the computer stays free.
        for pair in due.chunks(2) {
            let second = async {
                if let Some((account, use_credits)) = pair.get(1) {
                    self.ask_account(account, *use_credits).await;
                }
            };
            tokio::join!(self.ask_account(&pair[0].0, pair[0].1), second);
        }
        Ok(())
    }

    /// Accounts that a run works with. It reports their limits itself, and a
    /// second server could refresh the same sign-in at the same moment. A
    /// refresh token works only once, so that would sign the account out.
    async fn accounts_in_use(&self) -> Result<HashSet<String>, CoreError> {
        let mut ids = HashSet::new();
        for status in [TaskStatus::Running, TaskStatus::AwaitingApproval] {
            let threads =
                am_db::repos::agent_thread::list_for_status(&self.db.pool, status, 1_000).await?;
            ids.extend(
                threads
                    .into_iter()
                    .filter_map(|thread| thread.provider_account_id),
            );
        }
        Ok(ids)
    }

    async fn ask_account(&self, account: &AccountRuntime, use_credits: bool) {
        self.account_usage.note_question(&account.id);
        let Some(adapter) = self.agents.get(account.agent) else {
            return;
        };
        let asked_at = now();
        match adapter.account_limits(&account.env).await {
            None => {}
            Some(Ok(limits)) => {
                if let Err(error) = self
                    .take_over_limits(account, &limits, asked_at, use_credits)
                    .await
                {
                    tracing::debug!(%error, "account limits were not stored");
                }
            }
            Some(Err(NormalizedEvent::AccountRejected { reason, message })) => {
                let run = RunAccount {
                    id: account.id.clone(),
                    sign_in: account.sign_in.clone(),
                };
                let refusal = self.record_account_refusal(&run, reason, &message).await;
                self.report_account_refusal(None, None, &account.id, &refusal, None)
                    .await;
            }
            Some(Err(event)) => tracing::debug!(?event, "account limits are not available"),
        }
    }

    async fn take_over_limits(
        &self,
        account: &AccountRuntime,
        limits: &AccountLimits,
        asked_at: DateTime<Utc>,
        use_credits: bool,
    ) -> Result<(), CoreError> {
        if let Some(usage) = self.store_usage(&account.id, &limits.usage, true).await? {
            self.events.publish(AppEvent::ProviderUsageUpdated {
                agent: account.agent,
                usage,
                account_id: Some(account.id.clone()),
            });
        }
        let state = am_db::repos::provider_account::get(&self.db.pool, &account.id).await?;
        let limited = state
            .filter(|state| state.availability == AvailabilityState::Limited)
            .filter(|state| state.reset_at.is_none_or(|reset_at| reset_at > now()));
        match (limits.usable, limited) {
            // The provider lifted the limit early. A limit that a run reached
            // after the question was asked still counts.
            (Some(true), Some(state))
                if state.last_checked.is_some_and(|checked| checked < asked_at) =>
            {
                am_db::repos::provider_account::mark_available(&self.db.pool, &account.id).await?;
                self.wake_scheduler();
            }
            // Used up elsewhere. A run on it could only fail, except that it
            // would use an earned reset where the user allows that.
            (Some(false), None) if !use_credits => {
                self.mark_provider_account_limited(&account.id, exhausted_until(&limits.usage))
                    .await?;
            }
            _ => return Ok(()),
        }
        self.events.publish(AppEvent::ProviderAccountsChanged);
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::agents::testing::Pool;
    use am_proto::{AccountProblemKind, ProviderAccountStatus};

    fn window(used_percent: f64, resets_in_minutes: i64) -> Option<ProviderUsageWindow> {
        Some(ProviderUsageWindow {
            percent_per_hour: None,
            forecasts: vec![],
            used_percent,
            reset_at: Some(now() + chrono::Duration::minutes(resets_in_minutes)),
            minutes: None,
        })
    }

    fn usage(
        five_hour: Option<ProviderUsageWindow>,
        weekly: Option<ProviderUsageWindow>,
    ) -> ProviderUsage {
        ProviderUsage {
            five_hour,
            weekly,
            checked_at: None,
        }
    }

    fn report(usage: ProviderUsage) -> NormalizedEvent {
        NormalizedEvent::QuotaReport {
            usage: Box::new(usage),
            final_sample: false,
        }
    }

    fn answer(
        usage: ProviderUsage,
        usable: Option<bool>,
    ) -> Result<AccountLimits, NormalizedEvent> {
        Ok(AccountLimits { usage, usable })
    }

    /// The used percentages of an account, five hours first.
    fn used(status: &ProviderAccountStatus) -> Option<(Option<f64>, Option<f64>)> {
        let usage = status.usage.as_ref()?;
        let percent =
            |window: &Option<ProviderUsageWindow>| window.as_ref().map(|w| w.used_percent);
        Some((percent(&usage.five_hour), percent(&usage.weekly)))
    }

    #[tokio::test]
    async fn stored_reports_upgrade_without_converting_wall_time_and_prune_idle_history() {
        let pool = Pool::new(&[("Only one", AgentKind::Codex)]).await;
        let id = &pool.accounts[0].id;
        let key = format!("{USAGE_KEY}{id}");
        let db = &pool.core.db.pool;
        let at = now().timestamp();
        let mut row = serde_json::json!({
            "five_hour": {"used_percent": 31.0, "reset_at": null},
            "weekly": null, "sign_in": null,
            "short_rate": {"points": [[at-500, 20.0]], "measured": [at, 71.0]}
        });
        am_db::repos::settings::set(db, &key, &row.to_string())
            .await
            .unwrap();
        let initial = pool.status(0).await.usage.unwrap().five_hour.unwrap();
        assert_eq!(initial.used_percent, 31.0);
        assert!(initial.forecasts.is_empty() && initial.percent_per_hour.is_none());

        row["short_history"] = serde_json::json!({"profiles":[{
            "profile": {"model":"example","reasoning":"low","mixed":false},
            "blocks":[
                {"start":1,"end":601,"active":600.0,"work":600.0,"used":40.0},
                {"start":at-600,"end":at,"active":600.0,"work":600.0,"used":5.0}
            ],"check":null,"scores":[]
        }]});
        am_db::repos::settings::set(db, &key, &row.to_string())
            .await
            .unwrap();
        let current = pool.status(0).await.usage.unwrap().five_hour.unwrap();
        assert!((current.percent_per_hour.unwrap() - 30.0).abs() < 1e-8);
        assert_eq!(current.forecasts[0].active_seconds, 600);
        let saved = am_db::repos::settings::get(db, &key)
            .await
            .unwrap()
            .unwrap();
        let data: serde_json::Value = serde_json::from_str(&saved).unwrap();
        assert_eq!(
            data["short_history"]["profiles"][0]["blocks"]
                .as_array()
                .unwrap()
                .len(),
            1
        );
        assert!(data["five_hour"].get("forecasts").is_none());
    }

    #[tokio::test]
    async fn a_run_reports_the_limits_of_its_own_account() {
        let pool = Pool::new(&[("First", AgentKind::Codex), ("Second", AgentKind::Codex)]).await;
        let mut events = pool.core.events.subscribe();
        pool.codex.next_run_reports(vec![
            report(usage(window(28.0, 90), window(98.0, 9_000))),
            // The next notification only mentions one of the windows.
            report(usage(None, window(99.0, 9_000))),
        ]);
        let thread = pool.chat().await;
        pool.send(&thread, Some("Go on")).await.unwrap();
        pool.settled(&thread, TaskStatus::Review).await;

        assert_eq!(used(&pool.status(0).await), Some((Some(28.0), Some(99.0))));
        assert_eq!(pool.status(1).await.usage, None);
        let mut live = Vec::new();
        while let Ok(event) = events.try_recv() {
            if let AppEvent::ProviderUsageUpdated {
                account_id, usage, ..
            } = event.event
            {
                assert_eq!(account_id.as_deref(), Some(pool.accounts[0].id.as_str()));
                live.push(usage);
            }
        }
        assert_eq!(live.len(), 2);
        assert_eq!(live[1].five_hour, live[0].five_hour);
    }

    #[tokio::test]
    async fn idle_accounts_are_asked_rarely() {
        let pool = Pool::new(&[
            ("First", AgentKind::Codex),
            ("Second", AgentKind::Codex),
            ("Third", AgentKind::Codex),
        ])
        .await;
        let ids: Vec<_> = pool.accounts.iter().map(|a| a.id.clone()).collect();
        for id in &ids {
            let limits = usage(window(40.0, 60), window(10.0, 9_000));
            pool.codex.answers_limits(id, answer(limits, Some(true)));
        }
        let hour = Duration::from_secs(3_600);
        pool.core.ask_about_usage(hour).await.unwrap();
        assert_eq!(pool.codex.questions(), ids);
        assert_eq!(used(&pool.status(2).await), Some((Some(40.0), Some(10.0))));
        pool.core.ask_about_usage(hour).await.unwrap();
        assert!(pool.codex.questions().is_empty(), "the answers are fresh");

        // A new sign-in can belong to another account of the provider.
        pool.sign_in(1, "somebody else");
        pool.core.account_usage.asked.lock().unwrap().clear();
        pool.core.ask_about_usage(hour).await.unwrap();
        assert_eq!(pool.codex.questions(), [ids[1].clone()]);

        // A provider that gives no answer is left alone for a while as well.
        let offline = NormalizedEvent::Error {
            message: "error sending request".into(),
            retryable: true,
        };
        pool.codex.answers_limits(&ids[1], Err(offline));
        pool.core.account_usage.asked.lock().unwrap().clear();
        pool.sign_in(1, "somebody else again");
        pool.core.ask_about_usage(hour).await.unwrap();
        pool.core.ask_about_usage(hour).await.unwrap();
        assert_eq!(pool.codex.questions(), [ids[1].clone()]);
        assert_eq!(
            used(&pool.status(1).await),
            Some((Some(40.0), Some(10.0))),
            "the last report stays"
        );

        // The user presses "Refresh" while a chat works with the third account.
        let mut thread = pool.chat().await;
        thread.status = TaskStatus::Running;
        thread.provider_account_id = Some(ids[2].clone());
        am_db::repos::agent_thread::save(&pool.core.db.pool, &thread)
            .await
            .unwrap();
        pool.core.ask_about_usage(Duration::ZERO).await.unwrap();
        assert_eq!(pool.codex.questions(), ids[..2]);
    }

    #[tokio::test]
    async fn a_window_that_was_reset_is_empty_without_a_question() {
        let pool = Pool::new(&[("Only one", AgentKind::Codex)]).await;
        let id = &pool.accounts[0].id;
        let report = usage(window(100.0, -1), window(55.0, 9_000));
        pool.core.store_usage(id, &report, true).await.unwrap();
        let status = pool.status(0).await;
        assert_eq!(used(&status), Some((Some(0.0), Some(55.0))));
        assert_eq!(status.usage.unwrap().five_hour.unwrap().reset_at, None);
        assert_eq!(pool.core.limit_end(id).await, None);

        pool.core.delete_provider_account(id).await.unwrap();
        assert!(pool.core.account_usages().await.unwrap().is_empty());
    }

    #[tokio::test]
    async fn an_answer_can_lift_a_limit_or_find_one() {
        let pool = Pool::new(&[
            ("Lifted", AgentKind::Codex),
            ("Used elsewhere", AgentKind::Codex),
            ("Has earned resets", AgentKind::Codex),
        ])
        .await;
        let ids: Vec<_> = pool.accounts.iter().map(|a| a.id.clone()).collect();
        let mut policy = pool.core.get_limit_policy().await.unwrap();
        policy.accounts[2].use_credits = true;
        pool.core.set_limit_policy(policy).await.unwrap();
        let hour = now() + chrono::Duration::hours(1);
        pool.core
            .mark_provider_account_limited(&ids[0], Some(hour))
            .await
            .unwrap();
        let used_up = usage(window(100.0, 120), window(40.0, 9_000));
        let until = used_up.five_hour.as_ref().unwrap().reset_at;
        let free = usage(window(0.0, 300), window(40.0, 9_000));
        pool.codex
            .answers_limits(&ids[0], answer(free.clone(), Some(true)));
        pool.codex
            .answers_limits(&ids[1], answer(used_up.clone(), Some(false)));
        pool.codex
            .answers_limits(&ids[2], answer(used_up, Some(false)));
        let mut events = pool.core.events.subscribe();
        pool.core.ask_about_usage(Duration::ZERO).await.unwrap();

        assert_eq!(
            pool.status(0).await.availability,
            AvailabilityState::Available
        );
        let found = pool.status(1).await;
        assert_eq!(found.availability, AvailabilityState::Limited);
        assert_eq!(found.reset_at, until);
        assert_eq!(
            pool.status(2).await.availability,
            AvailabilityState::Available
        );
        let changes = std::iter::from_fn(|| events.try_recv().ok())
            .filter(|event| matches!(event.event, AppEvent::ProviderAccountsChanged))
            .count();
        assert_eq!(changes, 2);

        // A run reached the limit while the question was on its way.
        let account = pool.core.account_runtime(&pool.status(0).await).unwrap();
        let asked_at = now() - chrono::Duration::seconds(5);
        pool.core
            .mark_provider_account_limited(&ids[0], Some(hour))
            .await
            .unwrap();
        let late = AccountLimits {
            usage: free,
            usable: Some(true),
        };
        pool.core
            .take_over_limits(&account, &late, asked_at, false)
            .await
            .unwrap();
        assert_eq!(
            pool.status(0).await.availability,
            AvailabilityState::Limited
        );
    }

    #[tokio::test]
    async fn a_revoked_sign_in_is_found_before_a_chat_needs_it() {
        let pool = Pool::new(&[("Revoked", AgentKind::Codex), ("Works", AgentKind::Codex)]).await;
        pool.codex.answers_limits(
            &pool.accounts[0].id,
            Err(NormalizedEvent::AccountRejected {
                reason: AccountProblemKind::SignIn,
                message: "Your refresh token was revoked.".into(),
            }),
        );
        pool.core.ask_about_usage(Duration::ZERO).await.unwrap();
        let status = pool.status(0).await;
        assert!(!status.authenticated);
        assert_eq!(status.problem.unwrap().kind, AccountProblemKind::SignIn);
        let notices = pool.core.list_activity(None, 10).await.unwrap();
        let notice = notices
            .iter()
            .find(|notice| notice.kind == "provider_account.rejected")
            .expect("the user is told");
        assert_eq!(notice.payload["thread_id"], serde_json::Value::Null);
        assert_eq!(notice.payload["notify"], true);
        assert_eq!(notice.payload["name"], "Revoked");

        // Nobody is asked about it again, and the next chat starts elsewhere.
        pool.codex.questions();
        pool.core.ask_about_usage(Duration::ZERO).await.unwrap();
        assert!(pool.codex.questions().is_empty());
        let thread = pool.chat().await;
        pool.send(&thread, Some("Go on")).await.unwrap();
        pool.settled(&thread, TaskStatus::Review).await;
        let started = pool.codex.started();
        assert_eq!(started.len(), 1);
        assert_eq!(started[0].account_id.as_ref(), Some(&pool.accounts[1].id));
    }

    #[tokio::test]
    async fn a_limit_without_a_date_ends_with_the_window_that_ran_out() {
        let pool = Pool::new(&[("Only one", AgentKind::Codex)]).await;
        let last = usage(window(99.0, 120), window(60.0, 9_000));
        let until = last.five_hour.as_ref().unwrap().reset_at;
        pool.codex.next_run_fails_with(vec![
            report(last),
            NormalizedEvent::UsageLimitReached { reset_at: None },
        ]);
        let thread = pool.chat().await;
        pool.send(&thread, Some("Go on")).await.unwrap();
        let waiting = pool.settled(&thread, TaskStatus::WaitingForLimit).await;
        assert_eq!(waiting.limit_reset_at, until);
        assert_eq!(pool.status(0).await.reset_at, until);
    }
}
