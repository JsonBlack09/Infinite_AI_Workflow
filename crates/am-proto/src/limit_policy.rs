use serde::{Deserialize, Serialize};

use crate::AgentKind;

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ProviderAccountAuthMode {
    #[default]
    IsolatedCli,
    OauthToken,
    /// A model endpoint, model ID and optional key stored together in the OS vault.
    ApiKey,
    /// The provider CLI's own default sign-in on this computer (for example
    /// `~/.codex` or `~/.claude`). Infinite AI Workflow never signs this profile out.
    System,
}

/// Non-secret account metadata. Array order is the global failover order and
/// may freely interleave profiles from different providers.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ProviderAccount {
    pub id: String,
    pub label: String,
    pub agent: AgentKind,
    #[serde(default = "default_true")]
    pub enabled: bool,
    /// Whether Infinite AI Workflow may redeem optional usage/reset credits. Off by default.
    #[serde(default)]
    pub use_credits: bool,
    #[serde(default)]
    pub auth_mode: ProviderAccountAuthMode,
}

/// Why a provider refuses an account that looks signed in on this computer.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum AccountProblemKind {
    /// The stored sign-in was revoked or has expired. Signing in again fixes it.
    SignIn,
    /// The provider does not serve this account or its organization.
    Blocked,
}

impl AccountProblemKind {
    pub fn as_str(&self) -> &'static str {
        match self {
            AccountProblemKind::SignIn => "sign_in",
            AccountProblemKind::Blocked => "blocked",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ProviderAccountProblem {
    pub kind: AccountProblemKind,
    /// The provider's own words.
    pub message: String,
    pub since: chrono::DateTime<chrono::Utc>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ApiAccess {
    pub rotation: bool,
    pub files: bool,
    pub commands: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ProviderAccountStatus {
    /// Effective grants only. Credentials and endpoint configuration stay in the vault.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub api_access: Option<ApiAccess>,
    #[serde(flatten)]
    pub account: ProviderAccount,
    /// False as well when the provider refused the stored sign-in.
    pub authenticated: bool,
    /// Display-only identity reported by this isolated provider profile.
    #[serde(default)]
    pub email: Option<String>,
    /// Display-only subscription plan reported by the provider (e.g. `pro`).
    #[serde(default)]
    pub plan: Option<String>,
    pub availability: crate::AvailabilityState,
    pub reset_at: Option<chrono::DateTime<chrono::Utc>>,
    pub detail: Option<String>,
    /// Whether the provider CLI is installed on this computer.
    #[serde(default = "default_true")]
    pub installed: bool,
    /// True for the account the next run of this provider will use: the first
    /// enabled, signed-in, unlimited account of that provider in pool order.
    #[serde(default)]
    pub active: bool,
    /// Set while the provider refuses this account. Runs skip it meanwhile.
    #[serde(default)]
    pub problem: Option<ProviderAccountProblem>,
    /// How much of its limits the account has used. `None` until the provider
    /// has reported them for the first time.
    #[serde(default)]
    pub usage: Option<crate::ProviderUsage>,
}

impl ProviderAccountStatus {
    /// A manual API profile is still selectable by its explicit account ID.
    pub fn in_rotation(&self) -> bool {
        self.account.enabled && self.api_access.as_ref().is_none_or(|a| a.rotation)
    }
}

/// Description of a provider-owned interactive process. Environment values are
/// local-only launch data and must never be logged or sent to the webview.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ProviderAccountAuthLaunch {
    pub account_id: String,
    pub label: String,
    pub agent: AgentKind,
    pub binary: String,
    pub args: Vec<String>,
    pub env: Vec<(String, String)>,
    pub instructions: String,
}

/// Model and reasoning defaults applied whenever Infinite AI Workflow starts or switches
/// to a provider. Keeping these in the fallback policy makes provider changes
/// deterministic instead of depending on whichever CLI default happens to be
/// active on that machine.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct AgentTargetProfile {
    pub agent: AgentKind,
    #[serde(default)]
    pub model: Option<String>,
    #[serde(default)]
    pub reasoning: Option<String>,
}

/// Global policy controlling what happens when an agent hits a usage limit.
///
/// Defaults are tuned to keep work flowing without stalling: switch to any
/// ready agent immediately, resume with whichever agent recovers first, and
/// bound the wait when a limit reports no reset time. `keep_awake` is retained
/// for wire compatibility; machine power behavior is controlled by the cloud
/// continuity policy in this extension.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum GroupStrategy {
    Off,
    InOrder,
    WeeklyBalance,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AccountGroup {
    pub id: String,
    pub name: String,
    pub accounts: Vec<String>,
    #[serde(default)]
    pub reserve: String,
    #[serde(default)]
    pub lend: bool,
    /// Absent on older groups, whose stored restrictions must remain in effect.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub advanced: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub allow_multiple: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub allow_parallel: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub own_first: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub strategy: Option<GroupStrategy>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub reserve_account_id: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub reserve_group_id: Option<String>,
}

impl AccountGroup {
    pub fn shares_accounts(&self) -> bool {
        self.advanced == Some(false) || self.lend
    }

    pub fn prioritizes_owner(&self) -> bool {
        self.advanced != Some(false) && self.lend && self.own_first != Some(false)
    }

    pub fn accepts_multiple(&self) -> bool {
        self.advanced == Some(false) || self.allow_multiple.or(self.allow_parallel) == Some(true)
    }

    pub fn runs_parallel(&self) -> bool {
        self.advanced == Some(false)
            || (self.accepts_multiple() && self.allow_parallel == Some(true))
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LimitPolicy {
    #[serde(default)]
    pub account_groups: Vec<AccountGroup>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub ungrouped_strategy: Option<GroupStrategy>,
    /// Immediately switch to another ready agent when the active one is limited.
    #[serde(default = "default_true")]
    pub auto_switch: bool,
    /// Switch back to the preferred agent once its limit resets.
    #[serde(default = "default_true")]
    pub switch_back: bool,
    /// Preference order used when choosing a fallback / resume agent.
    #[serde(default = "default_priority")]
    pub agent_priority: Vec<AgentKind>,
    /// Per-provider model and reasoning choices used for new runs and automatic
    /// fallback switches. Missing entries continue to use the provider CLI's
    /// own defaults for backwards compatibility.
    #[serde(default)]
    pub agent_profiles: Vec<AgentTargetProfile>,
    /// Ordered account pool. Empty retains legacy single-login behavior.
    #[serde(default)]
    pub accounts: Vec<ProviderAccount>,
    /// Providers whose default CLI sign-in the user removed from the pool, so
    /// it is not registered again automatically.
    #[serde(default)]
    pub dismissed_system_accounts: Vec<AgentKind>,
    /// When every agent is limited, resume with whichever agent's limit resets
    /// first instead of always waiting for the agent that was running.
    #[serde(default = "default_true")]
    pub resume_with_earliest: bool,
    /// When a limit reports no reset time, retry after this many seconds rather
    /// than waiting indefinitely. 0 disables the bounded retry.
    #[serde(default = "default_unknown_retry")]
    pub unknown_reset_retry_secs: u64,
    /// Compatibility field retained for clients that persist the broader
    /// Infinite AI Workflow policy. It does not override the native power lifecycle
    /// monitor or cloud-continuity settings.
    #[serde(default = "default_true")]
    pub keep_awake: bool,
}

fn default_true() -> bool {
    true
}

fn default_priority() -> Vec<AgentKind> {
    vec![AgentKind::ClaudeCode, AgentKind::Codex]
}

fn default_unknown_retry() -> u64 {
    600
}

impl Default for LimitPolicy {
    fn default() -> Self {
        Self {
            account_groups: Vec::new(),
            ungrouped_strategy: None,
            auto_switch: true,
            switch_back: true,
            agent_priority: default_priority(),
            agent_profiles: Vec::new(),
            accounts: Vec::new(),
            dismissed_system_accounts: Vec::new(),
            resume_with_earliest: true,
            unknown_reset_retry_secs: default_unknown_retry(),
            keep_awake: true,
        }
    }
}
