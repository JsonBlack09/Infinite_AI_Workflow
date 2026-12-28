//! Chat routing and short-lived task leases shared by all windows of this daemon.
use crate::{
    chat_rotation::{exhausted_window, pick_account, supports_tools},
    AppCore, CoreError,
};
use am_proto::{
    AgentKind, AgentThread, AvailabilityState, GroupStrategy, LimitPolicy,
    ProviderAccountStatus as Status, RotationStrategy,
};
use std::{
    collections::{HashMap, HashSet},
    sync::{Arc, Mutex},
};

#[derive(Default, Clone)]
pub(crate) struct Claims(Arc<Mutex<HashMap<String, usize>>>);
pub(crate) struct Lease(Claims, String);
impl Drop for Lease {
    fn drop(&mut self) {
        let mut locks = self.0 .0.lock().unwrap();
        if let Some(count) = locks.get_mut(&self.1) {
            *count -= 1;
            if *count == 0 {
                locks.remove(&self.1);
            }
        }
    }
}
fn key(s: &Status) -> String {
    match s.email.as_deref().map(str::trim).filter(|e| !e.is_empty()) {
        Some(e) => format!("{}:{}", s.account.agent.as_str(), e.to_lowercase()),
        None => s.account.id.clone(),
    }
}
pub(crate) enum Selection {
    Legacy,
    Ready(String, AgentKind, Lease),
    Wait(&'static str, Option<String>),
}
pub(crate) fn validate(p: &LimitPolicy) -> Result<(), CoreError> {
    let mut ids = HashSet::new();
    let mut names = HashSet::new();
    let mut members = HashSet::new();
    for g in &p.account_groups {
        if g.id.is_empty()
            || g.id.contains('@')
            || g.id == "auto"
            || !ids.insert(&g.id)
            || g.name.trim().is_empty()
            || g.name.len() > 240
            || !names.insert(g.name.trim().to_lowercase())
            || !matches!(
                g.reserve.as_str(),
                "" | "none" | "free" | "other" | "shared"
            )
            || g.reserve_group_id
                .as_ref()
                .is_some_and(|id| id.is_empty() || id == &g.id)
            || g.reserve_account_id.as_ref().is_some_and(String::is_empty)
            || g.accounts.iter().any(|a| {
                a.is_empty() || !p.accounts.iter().any(|entry| &entry.id == a) || !members.insert(a)
            })
        {
            return Err(CoreError::NeedsUser(
                "Check account group names and membership.".into(),
            ));
        }
    }
    Ok(())
}

fn rotation_enabled(thread: &AgentThread) -> bool {
    thread.rotate_accounts == Some(true)
        && !crate::budget::is_percentage_budget(&thread.task_budget)
}

fn strategy(mode: GroupStrategy) -> Option<RotationStrategy> {
    match mode {
        GroupStrategy::Off => None,
        GroupStrategy::InOrder => Some(RotationStrategy::InOrder),
        GroupStrategy::WeeklyBalance => Some(RotationStrategy::WeeklyBalance),
    }
}

// Older policies leave the chat's own settings intact until a mode is chosen.
pub(crate) fn apply_strategy(t: &mut AgentThread, p: &LimitPolicy) {
    if crate::budget::is_percentage_budget(&t.task_budget) {
        return;
    }
    let id = t
        .account_route
        .as_deref()
        .unwrap_or("auto")
        .split('@')
        .next()
        .unwrap();
    let mode = if id == "auto" {
        p.ungrouped_strategy
    } else {
        p.account_groups
            .iter()
            .find(|g| g.id == id)
            .and_then(|g| g.strategy)
    };
    if let Some(mode) = mode {
        let next = strategy(mode);
        t.rotate_accounts = Some(next.is_some());
        t.rotation_strategy = next.unwrap_or(RotationStrategy::InOrder);
    }
}

pub(crate) fn scoped(
    choices: &mut Vec<Status>,
    thread: &AgentThread,
    p: &LimitPolicy,
    limited: Option<&str>,
    current: Option<&str>,
    load: &Load,
    blocked: impl Fn(&str) -> bool,
) -> Result<(), CoreError> {
    let Some(route) = thread.account_route.as_deref() else {
        return Ok(());
    };
    let (id, provider) = route
        .split_once('@')
        .map_or((route, None), |(id, a)| (id, Some(a)));
    choices.retain(|s| provider.is_none_or(|a| s.account.agent.as_str() == a));
    if id == "auto" {
        return Ok(());
    }
    let g = p
        .account_groups
        .iter()
        .find(|g| g.id == id)
        .ok_or_else(|| CoreError::NeedsUser("Select an existing account group.".into()))?;
    let mut own: Vec<_> = choices
        .iter()
        .filter(|s| g.accounts.contains(&s.account.id) && s.account.enabled && s.in_rotation())
        .cloned()
        .collect();
    own.sort_by_key(|s| g.accounts.iter().position(|a| a == &s.account.id));
    let exhausted = !own.is_empty()
        && own.iter().all(|s| {
            s.installed
                && s.authenticated
                && s.problem.is_none()
                && (Some(s.account.id.as_str()) == limited
                    || s.availability == AvailabilityState::Limited
                    || exhausted_window(s).is_some())
        });
    if exhausted
        && rotation_enabled(thread)
        && matches!(g.reserve.as_str(), "free" | "other" | "shared")
    {
        // Never bypass a protected profile by selecting a duplicate login.
        let protected: HashSet<_> = choices
            .iter()
            .filter(|s| {
                p.account_groups.iter().any(|other| {
                    other.accounts.contains(&s.account.id)
                        && (other.id == id
                            || !other.shares_accounts()
                            || g.reserve == "free"
                            || (g.reserve == "other"
                                && g.reserve_group_id.as_ref().is_some_and(|v| v != &other.id)))
                })
            })
            .map(key)
            .collect();
        let mut nominees = Vec::new();
        let mut offer = |list: &[Status], mode: Option<GroupStrategy>| {
            if let Some(order) = strategy(mode.unwrap_or(GroupStrategy::WeeklyBalance)) {
                let assigned = list.iter().find(|row| {
                    thread.handoff_state == "waiting_for_account_queue"
                        && Some(&row.account.id) == thread.pinned_account_id.as_ref()
                        && pick_account(std::slice::from_ref(*row), current, order, &blocked)
                            .is_some()
                });
                if let Some(next) = assigned.or_else(|| load.pick(list, current, order, &blocked)) {
                    nominees.push(next.clone());
                }
            }
        };
        if matches!(g.reserve.as_str(), "free" | "shared") {
            let pin = g
                .reserve_account_id
                .as_ref()
                .filter(|_| g.reserve == "free");
            let list: Vec<_> = choices
                .iter()
                .filter(|s| {
                    !protected.contains(&key(s))
                        && pin.is_none_or(|a| a == &s.account.id)
                        && !p
                            .account_groups
                            .iter()
                            .any(|owner| owner.accounts.contains(&s.account.id))
                })
                .cloned()
                .collect();
            offer(
                &list,
                if pin.is_some() {
                    Some(GroupStrategy::InOrder)
                } else {
                    p.ungrouped_strategy
                },
            );
        }
        if matches!(g.reserve.as_str(), "other" | "shared") {
            for source in &p.account_groups {
                if !source.shares_accounts()
                    || source.id == id
                    || (g.reserve == "other"
                        && g.reserve_group_id.as_ref().is_some_and(|v| v != &source.id))
                {
                    continue;
                }
                let list: Vec<_> = source
                    .accounts
                    .iter()
                    .filter_map(|a| {
                        choices
                            .iter()
                            .find(|s| &s.account.id == a && !protected.contains(&key(s)))
                            .cloned()
                    })
                    .collect();
                offer(&list, source.strategy);
            }
        }
        if !nominees.is_empty() {
            *choices = nominees;
            return Ok(());
        }
    }
    *choices = own;
    Ok(())
}

#[derive(Default)]
pub(crate) struct Load {
    counts: HashMap<String, usize>,
    blocked: HashSet<String>,
    serial: HashSet<String>,
}

impl Load {
    pub(crate) fn full(&self, id: &str) -> bool {
        self.blocked.contains(id)
    }

    fn rank(&self, id: &str) -> (bool, usize) {
        (
            self.serial.contains(id),
            self.counts.get(id).copied().unwrap_or_default(),
        )
    }

    // Only compare quota or list position within the least loaded eligible tier.
    pub(crate) fn pick<'a>(
        &self,
        rows: &'a [Status],
        current: Option<&str>,
        mode: RotationStrategy,
        blocked: impl Fn(&str) -> bool,
    ) -> Option<&'a Status> {
        let minimum = rows
            .iter()
            .filter(|s| pick_account(std::slice::from_ref(*s), current, mode, &blocked).is_some())
            .map(|s| self.rank(&s.account.id))
            .min()?;
        pick_account(rows, current, mode, |id| {
            blocked(id) || self.rank(id) != minimum
        })
    }

    fn snapshot(
        locks: &HashMap<String, usize>,
        thread: &AgentThread,
        choices: &[Status],
        policy: &LimitPolicy,
        priority: &HashSet<String>,
    ) -> Self {
        let mut result = Self::default();
        // A group borrowing an ungrouped account uses ordinary rules.
        // The global Auto picker still waits for idle ungrouped accounts.
        let borrowing = thread.account_route.as_deref().is_some_and(|route| {
            let id = route.split('@').next().unwrap();
            policy
                .account_groups
                .iter()
                .any(|g| g.id == id && matches!(g.reserve.as_str(), "free" | "shared"))
        });
        for row in choices {
            let id = &row.account.id;
            let login = key(row);
            let count = locks.get(&login).copied().unwrap_or_default();
            let owner = policy
                .account_groups
                .iter()
                .find(|g| g.accounts.contains(id));
            if priority.contains(&login)
                || (count > 0 && !owner.map_or(borrowing, |g| g.accepts_multiple()))
            {
                result.blocked.insert(id.clone());
            } else if count > 0 && owner.is_some_and(|g| !g.runs_parallel()) {
                result.serial.insert(id.clone());
            }
            result.counts.insert(id.clone(), count);
        }
        result
    }
}

impl Claims {
    pub(crate) fn load(
        &self,
        thread: &AgentThread,
        choices: &[Status],
        policy: &LimitPolicy,
        priority: &HashSet<String>,
    ) -> Load {
        Load::snapshot(&self.0.lock().unwrap(), thread, choices, policy, priority)
    }
}

impl AppCore {
    // Check both the initial handoff and the actual start. A different chat
    // can join the owner's queue between those two operations.
    pub(crate) async fn owner_queue(
        &self,
        t: &AgentThread,
        policy: &LimitPolicy,
        choices: &[Status],
    ) -> Result<HashSet<String>, CoreError> {
        let route = t
            .account_route
            .as_deref()
            .unwrap_or("auto")
            .split('@')
            .next()
            .unwrap();
        let owners: Vec<_> = policy
            .account_groups
            .iter()
            .filter(|g| {
                g.id != route
                    && g.prioritizes_owner()
                    && g.accounts
                        .iter()
                        .any(|id| choices.iter().any(|s| s.account.id == *id))
            })
            .collect();
        let mut priority = HashSet::new();
        if owners.is_empty() {
            return Ok(priority);
        }
        for state in [
            am_proto::TaskStatus::WaitingForLimit,
            am_proto::TaskStatus::Queued,
        ] {
            for w in am_db::repos::agent_thread::list_for_status(&self.db.pool, state, -1).await? {
                if w.id == t.id
                    || (state == am_proto::TaskStatus::WaitingForLimit
                        && !matches!(
                            w.handoff_state.as_str(),
                            "waiting_for_slot"
                                | "waiting_for_pool"
                                | "waiting_for_account"
                                | "waiting_for_account_queue"
                        ))
                {
                    continue;
                }
                let Some(scope) = w.account_route.as_deref() else {
                    continue;
                };
                let mut parts = scope.split('@');
                let owner_id = parts.next().unwrap();
                let provider = parts.next();
                let Some(owner) = owners.iter().find(|g| g.id == owner_id) else {
                    continue;
                };
                for row in choices {
                    if owner.accounts.contains(&row.account.id)
                        && provider.is_none_or(|a| row.account.agent.as_str() == a)
                        && (rotation_enabled(&w)
                            || w.pinned_account_id
                                .as_ref()
                                .is_none_or(|id| id == &row.account.id))
                    {
                        priority.insert(key(row));
                    }
                }
            }
        }
        Ok(priority)
    }

    pub(crate) async fn claim_chat(
        &self,
        t: &AgentThread,
        agent: AgentKind,
    ) -> Result<Selection, CoreError> {
        if t.local_provider.is_some() {
            return Ok(Selection::Legacy);
        }
        let pin = t.pinned_account_id.as_deref();
        let fixed = pin.is_some()
            && (t.account_route.is_none()
                || t.rotate_accounts != Some(true)
                || crate::budget::is_percentage_budget(&t.task_budget));
        let strategy = if rotation_enabled(t) {
            t.rotation_strategy
        } else {
            RotationStrategy::InOrder
        };
        if !fixed && pin.is_none() && strategy == RotationStrategy::WeeklyBalance {
            self.refresh_for_balance(t.account_route.is_none().then_some(agent), None)
                .await;
        }
        let policy = self.get_limit_policy().await?;
        let mut choices = self.provider_account_statuses().await?;
        if t.account_route.is_none() {
            choices.retain(|s| s.account.agent == agent)
        }
        if t.active_request_id.is_some() {
            let tools =
                am_db::repos::agent_thread_message::request_tools(&self.db.pool, &t.id).await?;
            choices.retain(|s| supports_tools(s, &tools));
        }
        let cooldowns =
            am_db::repos::agent_thread::account_cooldowns(&self.db.pool, t.workspace_id(), None)
                .await?;
        let priority = self.owner_queue(t, &policy, &choices).await?;
        let mut locks = self.claims.0.lock().unwrap();
        let available = |id: &str| !cooldowns.iter().any(|(a, _)| a == id);
        let load = Load::snapshot(&locks, t, &choices, &policy, &priority);
        let blocked = |id: &str| load.full(id) || !available(id);
        scoped(&mut choices, t, &policy, None, None, &load, blocked)?;
        let pinned = choices.iter().find(|s| Some(s.account.id.as_str()) == pin);
        let selected = if fixed {
            if pinned.is_none() && t.account_route.is_some() {
                return Err(CoreError::NeedsUser(
                    "Select a member of this account group.".into(),
                ));
            }
            pinned.filter(|s| {
                !load.full(&s.account.id)
                    || (t.account_route.is_none()
                        && !policy
                            .account_groups
                            .iter()
                            .any(|g| g.accounts.contains(&s.account.id)))
            })
        } else {
            let best = load.pick(&choices, None, strategy, blocked);
            pinned
                .filter(|s| {
                    (t.handoff_state == "waiting_for_account_queue"
                        || best
                            .is_some_and(|b| load.rank(&s.account.id) == load.rank(&b.account.id)))
                        && pick_account(std::slice::from_ref(*s), None, strategy, blocked).is_some()
                })
                .or(best)
        };
        if let Some(s) = selected {
            if load.serial.contains(&s.account.id) {
                return Ok(Selection::Wait(
                    "waiting_for_account_queue",
                    Some(s.account.id.clone()),
                ));
            }
            let k = key(s);
            *locks.entry(k.clone()).or_default() += 1;
            return Ok(Selection::Ready(
                s.account.id.clone(),
                s.account.agent,
                Lease(self.claims.clone(), k),
            ));
        }
        if (fixed && pinned.is_some())
            || pick_account(&choices, None, strategy, |id| !available(id)).is_some()
        {
            return Ok(Selection::Wait("waiting_for_slot", None));
        }
        if t.account_route.is_none() {
            return Ok(Selection::Legacy);
        }
        if choices.iter().all(|s| {
            !s.account.enabled
                || !s.in_rotation()
                || !s.authenticated
                || !s.installed
                || s.problem.is_some()
        }) {
            return Err(CoreError::NeedsUser(
                "No account is signed in for this selection.".into(),
            ));
        }
        Ok(Selection::Wait("waiting_for_pool", None))
    }
}
