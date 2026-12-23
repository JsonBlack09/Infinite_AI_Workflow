//! What a provider says about a single account of the pool: whether it still
//! accepts the stored sign-in. A CLI reports "logged in" as long as its
//! credentials file exists, so a revoked sign-in only shows when it is used.
//!
//! The answers outlive the daemon as small rows of the settings table.

use std::collections::HashMap;
use std::path::{Path, PathBuf};

use am_proto::{
    now, AccountProblemKind, AgentKind, ProviderAccount, ProviderAccountAuthMode,
    ProviderAccountProblem,
};
use chrono::{DateTime, Duration, Utc};
use serde::{Deserialize, Serialize};

use crate::{AppCore, CoreError};

const PROBLEM_KEY: &str = "provider_account_problem:";
/// An outage of a provider can look like a refusal, and a lifted block changes
/// nothing on this computer. Every refused account gets another try after this.
const RETRY_AFTER_HOURS: i64 = 6;
/// Two refusals this close together belong to the same problem, even when the
/// sign-in was refreshed between them.
const REPEATED_WITHIN_MINUTES: i64 = 10;
/// A sign-in that was stored this shortly before the refusal may not be the one
/// that was refused.
const JUST_STORED_MINUTES: i64 = 2;

/// The account a run uses, with the sign-in it started with.
#[derive(Clone, Debug)]
pub(crate) struct RunAccount {
    pub id: String,
    pub sign_in: Option<String>,
}

/// A run that the provider refused to serve with its account.
#[derive(Clone, Debug)]
pub(crate) struct AccountRefusal {
    pub kind: AccountProblemKind,
    pub message: String,
    /// The account was signed in again while the run still used the older
    /// sign-in, so it can go on.
    pub outdated: bool,
    /// False when the user already knows about this problem.
    pub is_news: bool,
}

/// The account that continues the work, as shown to the user.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub(crate) struct NextAccount {
    pub account_id: String,
    pub name: String,
    pub agent: AgentKind,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub(crate) struct StoredProblem {
    #[serde(flatten)]
    pub problem: ProviderAccountProblem,
    /// Stamp of the sign-in the provider refused.
    sign_in: Option<String>,
    checked_at: DateTime<Utc>,
}

impl StoredProblem {
    /// When the account is tried again without any action of the user.
    pub(crate) fn retry_at(&self) -> DateTime<Utc> {
        self.checked_at + Duration::hours(RETRY_AFTER_HOURS)
    }

    /// A new sign-in replaces the file that was refused. So does another
    /// program that refreshes a shared one, and then the account works again.
    fn applies(&self, sign_in: Option<&str>, at: DateTime<Utc>) -> bool {
        self.sign_in.as_deref() == sign_in && at < self.retry_at()
    }
}

/// The directory in which the CLI of this account keeps its state.
pub(crate) fn profile_dir(account: &ProviderAccount, home: Option<&Path>) -> Option<PathBuf> {
    let (variable, name) = match account.agent {
        AgentKind::Codex => ("CODEX_HOME", ".codex"),
        AgentKind::ClaudeCode => ("CLAUDE_CONFIG_DIR", ".claude"),
        _ => return None,
    };
    home.map(Path::to_path_buf)
        .or_else(|| {
            std::env::var_os(variable)
                .filter(|v| !v.is_empty())
                .map(PathBuf::from)
        })
        .or_else(|| {
            std::env::var_os("USERPROFILE")
                .or_else(|| std::env::var_os("HOME"))
                .map(|user| PathBuf::from(user).join(name))
        })
}

/// Tells one stored sign-in from the next by the time and size of its file,
/// without opening it. `None` when the sign-in is kept elsewhere, for example
/// in the keychain of the system.
pub(crate) fn sign_in_stamp(account: &ProviderAccount, home: Option<&Path>) -> Option<String> {
    if account.auth_mode == ProviderAccountAuthMode::OauthToken {
        return None;
    }
    let file = match account.agent {
        AgentKind::Codex => "auth.json",
        AgentKind::ClaudeCode => ".credentials.json",
        _ => return None,
    };
    let meta = std::fs::metadata(profile_dir(account, home)?.join(file)).ok()?;
    let changed = meta
        .modified()
        .ok()?
        .duration_since(std::time::UNIX_EPOCH)
        .ok()?;
    Some(format!("{}:{}", changed.as_nanos(), meta.len()))
}

fn stored_at(sign_in: &str) -> Option<DateTime<Utc>> {
    let nanos: i64 = sign_in.split(':').next()?.parse().ok()?;
    Some(DateTime::from_timestamp_nanos(nanos))
}

/// Whether a refused run may have used an older sign-in than the stored one.
/// Parallel runs share one sign-in and only one of them can refresh it: the
/// others are refused with the old one while the new one works.
fn sign_in_was_replaced(
    run: Option<&str>,
    stored: Option<&str>,
    message: &str,
    at: DateTime<Utc>,
) -> bool {
    run != stored
        && (message.contains("signed in to another account")
            || stored
                .and_then(stored_at)
                .is_none_or(|stored_at| at - stored_at < Duration::minutes(JUST_STORED_MINUTES)))
}

impl AppCore {
    /// The refused accounts, without those whose sign-in has changed since.
    pub(crate) async fn account_problems(
        &self,
        accounts: &[ProviderAccount],
    ) -> Result<HashMap<String, StoredProblem>, CoreError> {
        let stored = am_db::repos::settings::list_prefixed(&self.db.pool, PROBLEM_KEY).await?;
        let at = now();
        Ok(stored
            .into_iter()
            .filter_map(|(id, value)| {
                let account = accounts.iter().find(|account| account.id == id)?;
                let problem: StoredProblem = serde_json::from_str(&value).ok()?;
                let home = self.account_home(account).ok()?;
                problem
                    .applies(sign_in_stamp(account, home.as_deref()).as_deref(), at)
                    .then_some((id, problem))
            })
            .collect())
    }

    /// Remembers that the provider refused an account, so no run picks it until
    /// it is signed in again.
    pub(crate) async fn record_account_refusal(
        &self,
        run: &RunAccount,
        kind: AccountProblemKind,
        message: &str,
    ) -> AccountRefusal {
        let (outdated, is_news) = match self.store_refusal(run, kind, message).await {
            Ok((applies, is_news)) => (!applies, is_news),
            // Without a record the account still must not be used right away.
            Err(_) => (false, false),
        };
        AccountRefusal {
            kind,
            message: message.to_string(),
            outdated,
            is_news,
        }
    }

    /// Returns whether the refusal is about the stored sign-in, and whether it
    /// is news for the user.
    async fn store_refusal(
        &self,
        run: &RunAccount,
        kind: AccountProblemKind,
        message: &str,
    ) -> Result<(bool, bool), CoreError> {
        let account = self.account_by_id(&run.id).await?;
        let home = self.account_home(&account)?;
        let current = sign_in_stamp(&account, home.as_deref());
        let key = format!("{PROBLEM_KEY}{}", run.id);
        let at = now();
        let previous = am_db::repos::settings::get(&self.db.pool, &key)
            .await?
            .and_then(|value| serde_json::from_str::<StoredProblem>(&value).ok());
        let repeated = previous.as_ref().is_some_and(|previous| {
            at - previous.checked_at < Duration::minutes(REPEATED_WITHIN_MINUTES)
        });
        // A replaced sign-in gets one more try, but not an endless number.
        let replaced =
            sign_in_was_replaced(run.sign_in.as_deref(), current.as_deref(), message, at);
        let sign_in = if replaced && !repeated {
            &run.sign_in
        } else {
            &current
        };
        let known = previous
            .filter(|previous| previous.problem.kind == kind && previous.sign_in == *sign_in);
        let problem = StoredProblem {
            problem: ProviderAccountProblem {
                kind,
                message: message.to_string(),
                since: known.as_ref().map_or(at, |known| known.problem.since),
            },
            sign_in: sign_in.clone(),
            checked_at: at,
        };
        let applies = problem.applies(current.as_deref(), at);
        let value =
            serde_json::to_string(&problem).map_err(|err| CoreError::Other(err.to_string()))?;
        am_db::repos::settings::set(&self.db.pool, &key, &value).await?;
        if applies {
            // The scheduler looks again when the account gets another try.
            self.note_limit_reset_deadline(problem.retry_at());
        }
        Ok((applies, applies && known.is_none()))
    }

    /// Tells every window which account was refused, why, and what happens to
    /// the work that used it. An idle account is refused without any work.
    pub(crate) async fn report_account_refusal(
        &self,
        thread_id: Option<&str>,
        project_id: Option<String>,
        account_id: &str,
        refusal: &AccountRefusal,
        next: Option<&NextAccount>,
    ) {
        let Ok(account) = self.account_by_id(account_id).await else {
            return;
        };
        let name = self.provider_account_name(account_id).await;
        let _ = self
            .activity(
                project_id,
                None,
                "provider_account.rejected",
                serde_json::json!({
                    "thread_id": thread_id,
                    "account_id": account.id,
                    "name": name,
                    "agent": account.agent.as_str(),
                    "reason": refusal.kind.as_str(),
                    "message": refusal.message,
                    "outdated": refusal.outdated,
                    "notify": refusal.is_news,
                    "next": next,
                }),
            )
            .await;
    }

    /// Lets a blocked account be tried again. A revoked sign-in stays refused.
    pub(crate) async fn clear_account_block(&self, id: &str) -> Result<(), CoreError> {
        let stored =
            am_db::repos::settings::get(&self.db.pool, &format!("{PROBLEM_KEY}{id}")).await?;
        let blocked = stored
            .and_then(|value| serde_json::from_str::<StoredProblem>(&value).ok())
            .is_some_and(|stored| stored.problem.kind == AccountProblemKind::Blocked);
        if blocked {
            self.clear_account_problem(id).await?;
        }
        Ok(())
    }

    /// Forgets a refusal because the user did something about it.
    pub(crate) async fn clear_account_problem(&self, id: &str) -> Result<(), CoreError> {
        am_db::repos::settings::delete(&self.db.pool, &format!("{PROBLEM_KEY}{id}")).await?;
        self.wake_scheduler();
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn problem(sign_in: Option<&str>, checked_at: DateTime<Utc>) -> StoredProblem {
        StoredProblem {
            problem: ProviderAccountProblem {
                kind: AccountProblemKind::SignIn,
                message: "revoked".into(),
                since: checked_at,
            },
            sign_in: sign_in.map(str::to_string),
            checked_at,
        }
    }

    #[test]
    fn a_refusal_lasts_until_the_sign_in_changes_or_time_passes() {
        let at = now();
        let refused = problem(Some("1:10"), at);
        assert!(refused.applies(Some("1:10"), at + Duration::minutes(1)));
        assert!(!refused.applies(Some("2:10"), at));
        assert!(!refused.applies(None, at));
        assert!(!refused.applies(Some("1:10"), refused.retry_at()));
        // A sign-in outside of files can only be judged by time.
        assert!(problem(None, at).applies(None, at));
    }

    #[test]
    fn only_a_sign_in_stored_just_before_the_refusal_counts_as_replaced() {
        let at = now();
        let stamp = |age: Duration| {
            let stored = (at - age).timestamp_nanos_opt().unwrap();
            format!("{stored}:10")
        };
        let old = stamp(Duration::hours(9));
        let hours_ago = stamp(Duration::hours(3));
        let just_now = stamp(Duration::seconds(4));
        let revoked = "your refresh token was revoked";
        let replaced = |run: &str, stored: &str, message: &str| {
            sign_in_was_replaced(Some(run), Some(stored), message, at)
        };
        assert!(!replaced(&old, &old, revoked));
        // The run refreshed the sign-in itself, long before it was revoked.
        assert!(!replaced(&old, &hours_ago, revoked));
        // Another run has just refreshed it.
        assert!(replaced(&old, &just_now, revoked));
        // The user switched the account of this profile during the run.
        assert!(replaced(
            &old,
            &hours_ago,
            "because you have since logged out or signed in to another account"
        ));
        assert!(sign_in_was_replaced(Some(&old), None, revoked, at));
    }

    #[test]
    fn stamps_follow_the_credentials_file_of_the_profile() {
        let home =
            std::env::temp_dir().join(format!("octoai-infinite-stamp-{}", am_proto::new_id()));
        std::fs::create_dir_all(&home).unwrap();
        let mut account = ProviderAccount {
            id: "account-1234".into(),
            label: "Test".into(),
            agent: AgentKind::Codex,
            enabled: true,
            use_credits: false,
            auth_mode: ProviderAccountAuthMode::IsolatedCli,
        };
        assert_eq!(sign_in_stamp(&account, Some(&home)), None);
        std::fs::write(home.join("auth.json"), "{}").unwrap();
        let first = sign_in_stamp(&account, Some(&home)).unwrap();
        assert_eq!(sign_in_stamp(&account, Some(&home)), Some(first.clone()));
        std::fs::write(home.join("auth.json"), "{ }").unwrap();
        assert_ne!(sign_in_stamp(&account, Some(&home)), Some(first));
        account.agent = AgentKind::ClaudeCode;
        assert_eq!(sign_in_stamp(&account, Some(&home)), None);
        std::fs::write(home.join(".credentials.json"), "{}").unwrap();
        assert!(sign_in_stamp(&account, Some(&home)).is_some());
        account.auth_mode = ProviderAccountAuthMode::OauthToken;
        assert_eq!(sign_in_stamp(&account, Some(&home)), None);
        std::fs::remove_dir_all(home).unwrap();
    }
}
