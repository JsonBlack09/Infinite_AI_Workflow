//! Agent adapter layer — the heart of Infinite AI Workflow.
//!
//! Every coding agent (Claude Code, Codex, …) is driven as a subprocess in
//! headless/streaming mode and normalized into a single [`NormalizedEvent`]
//! stream behind the [`AgentAdapter`] trait. This normalization is what makes
//! unified activity, agent switching, and usage-awareness possible.
//!
//! Security: subprocesses are spawned with argument arrays only (never a shell),
//! placed in their own process group so the whole tree is killed on stop, and
//! `kill_on_drop` guards against orphans. Event channels are bounded for
//! backpressure.

use std::future::Future;
use std::path::PathBuf;
use std::pin::Pin;
use std::sync::Arc;

use async_trait::async_trait;
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use tokio::sync::mpsc;

pub use am_proto::{ApprovalAsk, ApprovalDecision, ApprovalKind};

pub use am_proto::AccountProblemKind;
pub use am_proto::AgentKind;
pub use am_proto::ExecutionBackend;
pub use am_proto::{ProviderUsage, ProviderUsageWindow};

mod detect;
mod elicitation;
mod failure;
mod limits;
mod mcp;
mod widgets;
pub use mcp::PluginSuggestion;
mod memory;
mod network;
mod process;
mod questions;
mod runtime;

pub mod attachments;
pub mod claude;
pub mod cloud;
pub mod codex;
mod codex_app_server;

pub use claude::ClaudeAdapter;
pub use codex::CodexAdapter;
pub use codex_app_server::redeem_codex_reset;
pub use detect::{binary_version, find_binary};
pub use failure::is_provider_notice;
pub use memory::Compaction;
pub use network::detect_network_error;
pub use process::ManagedChild;
pub use runtime::{
    cleanup_sandbox, forget_sandbox, spawn_for_runtime, spawn_for_runtime_with_env,
    spawn_host_piped_stdin, RuntimeLimits, SessionRuntime,
};

/// Errors from agent adapters.
#[derive(Debug, thiserror::Error)]
pub enum AgentError {
    #[error("agent binary not found: {0}")]
    NotInstalled(AgentKind),
    #[error("agent not authenticated: {0:?}")]
    Unauthenticated(AgentKind),
    #[error("failed to spawn agent process: {0}")]
    Spawn(String),
    #[error("protocol/parse error: {0}")]
    Protocol(String),
    #[error("{0}")]
    Other(String),
}

/// Permission posture for a run. The conservative default ([`Self::WorkspaceWrite`])
/// lets the agent edit files but aborts on risky shell/network; [`Self::Autonomous`]
/// is an explicit opt-in for full host access without provider sandboxing.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum PermissionPolicy {
    ReadOnly,
    #[default]
    WorkspaceWrite,
    /// The agent runs freely but must ask the user (live, in-app) before each
    /// gated action; the user allows or denies mid-run.
    Ask,
    Autonomous,
}

/// Future returned by an [`ApprovalResponder`].
pub type ApprovalFuture = Pin<Box<dyn Future<Output = ApprovalDecision> + Send>>;

/// A per-run callback an adapter invokes to ask the user to allow or deny an
/// action. `am-core` supplies one that publishes an approval event and awaits the
/// user's decision; adapters that support live approval (Codex app-server) call
/// it. Wrapped so [`SessionSpec`] keeps its `Debug`/`Clone` derives.
#[derive(Clone)]
pub struct ApprovalResponder {
    approval: Arc<dyn Fn(ApprovalAsk) -> ApprovalFuture + Send + Sync>,
    questions: Option<Arc<questions::AskQuestions>>,
    input: tokio::sync::watch::Sender<usize>,
    skip_question_guidance: bool,
}

impl ApprovalResponder {
    pub fn new<F>(f: F) -> Self
    where
        F: Fn(ApprovalAsk) -> ApprovalFuture + Send + Sync + 'static,
    {
        Self {
            approval: Arc::new(f),
            questions: None,
            input: tokio::sync::watch::channel(0).0,
            skip_question_guidance: false,
        }
    }

    /// Ask the user; resolves to their decision (or a default-deny on timeout /
    /// run end, decided by the responder implementation).
    pub async fn ask(&self, ask: ApprovalAsk) -> ApprovalDecision {
        let _waiting = self.waiting_for_input();
        (self.approval)(ask).await
    }
}

impl std::fmt::Debug for ApprovalResponder {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str("ApprovalResponder(..)")
    }
}

/// How to launch (or continue) an agent session.
#[derive(Debug, Clone)]
pub struct SessionSpec {
    /// Process working directory — the task's isolated worktree.
    pub worktree: PathBuf,
    /// Instruction / continuation prompt.
    pub prompt: String,
    /// Optional explicit model override.
    pub model: Option<String>,
    /// Optional reasoning-effort override (Claude `--effort`, Codex
    /// `model_reasoning_effort`).
    pub reasoning: Option<String>,
    /// Optional local model target. V1 local execution is Codex OSS only; other
    /// adapters ignore this field.
    pub local_model: Option<LocalModelRuntime>,
    pub permission: PermissionPolicy,
    pub runtime: SessionRuntime,
    /// Effective policy controls derived by `am-core` for this single launch.
    /// Adapters translate these into the native CLI/config surfaces they own.
    pub policy: Option<AgentPolicyRuntime>,
    /// Live questions for chats, plus action approvals in Ask and WorkspaceWrite.
    pub approver: Option<ApprovalResponder>,
}

#[derive(Clone, Default, PartialEq)]
pub struct AgentPolicyRuntime {
    /// Public conversation turns for adapters with a native message array.
    /// Excluded from debug output and from subsequent permission resumes.
    pub dialogue: Vec<(String, String)>,
    pub allowed_tools: Vec<String>,
    pub denied_tools: Vec<String>,
    pub allowed_mcp_servers: Vec<String>,
    pub denied_mcp_servers: Vec<String>,
    pub denied_context_globs: Vec<String>,
    pub env_allowlist: Vec<String>,
    pub disable_remote_mcp_connectors: bool,
    pub max_budget_usd: Option<f64>,
    /// Private launch metadata used by the graceful session budget adapter.
    /// It is never serialized into the webview or transcript.
    pub task_budget: Option<am_proto::TaskBudget>,
    /// Child-only account selector variables resolved by the core. Secrets are
    /// never serialized or logged.
    pub launch_env: Vec<(String, String)>,
    pub provider_account_id: Option<String>,
}

impl std::fmt::Debug for AgentPolicyRuntime {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("AgentPolicyRuntime")
            .field("allowed_tools", &self.allowed_tools)
            .field("denied_tools", &self.denied_tools)
            .field("allowed_mcp_servers", &self.allowed_mcp_servers)
            .field("denied_mcp_servers", &self.denied_mcp_servers)
            .field("denied_context_globs", &self.denied_context_globs)
            .field("env_allowlist", &self.env_allowlist)
            .field(
                "disable_remote_mcp_connectors",
                &self.disable_remote_mcp_connectors,
            )
            .field("max_budget_usd", &self.max_budget_usd)
            .field("task_budget", &self.task_budget)
            .field(
                "launch_env_keys",
                &self
                    .launch_env
                    .iter()
                    .map(|(key, _)| key)
                    .collect::<Vec<_>>(),
            )
            .field("provider_account_id", &self.provider_account_id)
            .finish()
    }
}

/// Local provider target passed to adapters that can run against local models.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LocalModelRuntime {
    pub provider: am_proto::LocalModelProviderKind,
    pub model: String,
    pub base_url: Option<String>,
    pub api_token: Option<String>,
}

/// Timeouts and termination grace for a launched agent process.
#[derive(Debug, Clone, Copy)]
pub struct SessionTimeouts {
    pub run_timeout_secs: u64,
    pub idle_timeout_secs: u64,
    pub stop_grace_secs: u64,
}

impl Default for SessionTimeouts {
    fn default() -> Self {
        Self {
            run_timeout_secs: 7_200,
            idle_timeout_secs: 900,
            stop_grace_secs: 30,
        }
    }
}

/// Reference to a prior provider session, used to resume.
#[derive(Clone)]
pub struct SessionRef {
    pub agent_session_id: String,
    /// A permission switch must continue the exact same provider conversation.
    pub require_resume: bool,
    /// Only sent if the adapter must start a fresh provider session.
    pub fallback_context: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PlanStep {
    #[serde(alias = "content")]
    pub step: String,
    pub status: String,
}

/// Kind of filesystem change observed during a run.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ChangeKind {
    Created,
    Modified,
    Deleted,
}

/// Terminal status of a session.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum SessionStatus {
    Completed,
    Interrupted,
    Failed,
}

/// The normalized event model. Every adapter parses its provider's stream into
/// this shape; the rest of the system only ever sees these.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum NormalizedEvent {
    SessionStarted {
        session_id: String,
    },
    AssistantText {
        text: String,
    },
    /// A provider explicitly marked the preceding answer as terminal.
    /// Progress messages and the end of a streaming chunk are not evidence.
    AnswerFinished,
    /// An incremental assistant-text fragment. Consumers that persist a
    /// transcript should coalesce consecutive deltas into one message and use
    /// the following `AssistantText` event as the authoritative final value.
    AssistantTextDelta {
        delta: String,
    },
    /// Public task list supplied by the provider, without free-form metadata.
    PlanUpdated {
        steps: Vec<PlanStep>,
    },
    /// Codex can attach questions to a message without opening a blocking
    /// tool request. The answer is a follow-up to the originating turn.
    AsyncQuestions {
        item_id: String,
        questions: Vec<am_proto::UserQuestion>,
    },
    ToolUse {
        /// The provider's id for this call, used to pair it with its result.
        call_id: Option<String>,
        name: String,
        input: serde_json::Value,
    },
    ToolResult {
        /// The id of the call this result belongs to, when the provider says.
        call_id: Option<String>,
        ok: bool,
        summary: String,
    },
    McpWidget {
        data: serde_json::Value,
    },
    ProviderActivity {
        activity: String,
        detail: String,
    },
    PluginSuggestions {
        call_id: Option<String>,
        suggestions: Vec<PluginSuggestion>,
    },
    FileChanged {
        path: PathBuf,
        change: ChangeKind,
    },
    ContextWindow {
        tokens: u64,
    },
    TokenUsage {
        input: u64,
        output: u64,
    },
    /// The limits of the account a run uses. A window the provider did not
    /// mention is missing here, which does not mean that it is gone. Core shows
    /// them next to the account and counts weekly task budgets with them.
    QuotaReport {
        usage: Box<ProviderUsage>,
        /// True only for the required account read after a budgeted turn.
        final_sample: bool,
    },
    AwaitingApproval {
        detail: String,
    },
    /// The provider reported a usage/rate limit; `reset_at` powers
    /// auto-continuation and agent switching.
    UsageLimitReached {
        reset_at: Option<DateTime<Utc>>,
    },
    /// The provider refuses the account this run uses: its sign-in was revoked
    /// or the account is not served any more. Repeating the request with the
    /// same account cannot succeed, another account can continue the work.
    AccountRejected {
        reason: AccountProblemKind,
        message: String,
    },
    /// The provider appears unreachable because of DNS/connectivity/timeout
    /// failure. Core uses this to pause cleanly or move to local fallback.
    NetworkUnavailable {
        message: String,
    },
    Error {
        message: String,
        retryable: bool,
    },
    SessionEnded {
        status: SessionStatus,
    },
}

/// Install / auth status of an agent on this machine.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AgentInstallStatus {
    pub kind: AgentKind,
    pub installed: bool,
    pub authenticated: bool,
    pub version: Option<String>,
    pub binary_path: Option<PathBuf>,
}

/// Control surface for a running session.
pub struct SessionControl {
    cancel: Option<tokio::sync::oneshot::Sender<()>>,
    steer: Option<tokio::sync::mpsc::UnboundedSender<String>>,
    codex: Option<tokio::sync::mpsc::UnboundedSender<CodexSteer>>,
}

/// Only app-server can acknowledge delivery to a specific running turn.
pub struct CodexSteer {
    pub instruction: String,
    pub reply: Option<tokio::sync::oneshot::Sender<SteerResult>>,
}

#[derive(Debug, PartialEq, Eq)]
pub enum SteerResult {
    Accepted,
    Rejected,
    Unconfirmed,
}

/// Provider quota windows that can be used by approximate session budgets.
/// This stays internal to the normalized event stream; raw provider payloads
/// are never persisted or sent to the webview.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum QuotaWindowKind {
    FiveHour,
    Weekly,
}

impl SessionControl {
    pub fn new(cancel: tokio::sync::oneshot::Sender<()>) -> Self {
        Self {
            cancel: Some(cancel),
            steer: None,
            codex: None,
        }
    }

    pub fn with_steer(
        cancel: tokio::sync::oneshot::Sender<()>,
        steer: tokio::sync::mpsc::UnboundedSender<String>,
    ) -> Self {
        Self {
            cancel: Some(cancel),
            steer: Some(steer),
            codex: None,
        }
    }

    pub fn with_codex_steer(
        cancel: tokio::sync::oneshot::Sender<()>,
        codex: tokio::sync::mpsc::UnboundedSender<CodexSteer>,
    ) -> Self {
        Self {
            codex: Some(codex),
            ..Self::new(cancel)
        }
    }

    pub fn steer_user(
        &self,
        instruction: String,
    ) -> Option<tokio::sync::oneshot::Receiver<SteerResult>> {
        let (reply, result) = tokio::sync::oneshot::channel();
        self.codex
            .as_ref()?
            .send(CodexSteer {
                instruction,
                reply: Some(reply),
            })
            .ok()?;
        Some(result)
    }

    /// Request graceful cancellation; the driver kills the process group.
    pub fn cancel(&mut self) {
        if let Some(tx) = self.cancel.take() {
            let _ = tx.send(());
        }
    }

    pub fn steer(&self, instruction: String) -> bool {
        if let Some(tx) = &self.codex {
            return tx
                .send(CodexSteer {
                    instruction,
                    reply: None,
                })
                .is_ok();
        }
        self.steer
            .as_ref()
            .is_some_and(|tx| tx.send(instruction).is_ok())
    }
}

/// A live session: a bounded normalized event stream plus controls over the
/// underlying process. The provider's resumable session id arrives as the first
/// [`NormalizedEvent::SessionStarted`] event (not known until the process starts).
pub struct SessionHandle {
    pub events: mpsc::Receiver<NormalizedEvent>,
    pub control: SessionControl,
}

/// What a provider answers about the limits of an account without a run.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct AccountLimits {
    pub usage: ProviderUsage,
    /// Whether the account may be used now. `None` when the provider does not
    /// say so: the percentages alone never prove it.
    pub usable: Option<bool>,
}

/// The contract every coding agent implements.
// async_trait adds must_use to its boxed Future; newer Clippy flags that generated attribute.
#[allow(clippy::double_must_use)]
#[async_trait]
pub trait AgentAdapter: Send + Sync {
    fn kind(&self) -> AgentKind;

    /// Optional side-effect-free text compaction on the very same target.
    /// Never fall back to another provider for this private operation.
    async fn compact_dialogue(&self, _spec: &SessionSpec, _text: &str) -> Option<Compaction> {
        None
    }

    /// Probe install/auth/version (resolving the binary from standard install
    /// locations, not just `$PATH`).
    async fn detect(&self) -> AgentInstallStatus;

    /// Start a fresh session.
    async fn start(&self, spec: SessionSpec) -> Result<SessionHandle, AgentError>;

    /// Resume the provider's prior session, continuing in the same worktree.
    async fn resume(
        &self,
        prior: SessionRef,
        spec: SessionSpec,
    ) -> Result<SessionHandle, AgentError>;

    /// Ask for the limits of the account that `env` selects, without a run.
    /// `None` when this CLI only tells them during a run. An error is what the
    /// same answer would mean for a run.
    async fn account_limits(
        &self,
        _env: &[(String, String)],
    ) -> Option<Result<AccountLimits, NormalizedEvent>> {
        None
    }
}
