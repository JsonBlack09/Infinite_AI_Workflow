//! Codex app-server transport for live approval ([`PermissionPolicy::Ask`]).
//!
//! `codex exec` is non-interactive and cannot pause for approval, so Ask-mode
//! Codex runs are driven over `codex app-server`'s JSON-RPC stdio protocol
//! instead. We initialize, start a thread, and start one turn; the server's v2
//! `thread/turn/item` notifications are mapped into [`NormalizedEvent`], and its
//! `requestApproval` server→client requests are routed to the user through the
//! [`ApprovalResponder`], whose decision is sent back as a `ReviewDecision`.
//!
//! Framing is newline-delimited JSON. Requests carry an `id`; notifications do
//! not; server→client requests carry both `id` and `method`.

use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use std::time::Duration;

use chrono::{DateTime, Utc};
use serde_json::{json, Value};
use tokio::io::{AsyncBufReadExt, AsyncRead, AsyncWrite, AsyncWriteExt, BufReader};
use tokio::process::{ChildStderr, ChildStdin};
use tokio::sync::{mpsc, oneshot, Mutex, Notify};

use crate::failure::{failure_event, is_temporary_status};
use crate::process::ManagedChild;
use crate::questions::QuestionTasks;
use crate::runtime::spawn_host_piped_stdin;
use crate::{
    AccountProblemKind, AgentKind, ApprovalAsk, ApprovalDecision, ApprovalKind, ApprovalResponder,
    ChangeKind, NormalizedEvent, PermissionPolicy, SessionControl, SessionHandle, SessionRef,
    SessionSpec, SessionStatus,
};

mod account;

pub(crate) use account::account_limits;
pub use account::redeem_codex_reset;

const BIN: &str = "codex";
const CHANNEL_CAPACITY: usize = 256;
const TERMINATE_GRACE: Duration = Duration::from_secs(3);
/// The answer to requests that are still open when the server goes away.
const CLOSED: &str = "Codex stopped before the run could begin.";

#[derive(Default)]
struct ResponseState {
    closed: bool,
    waiting: HashMap<u64, oneshot::Sender<Result<Value, String>>>,
}
type PendingResponses = Arc<Mutex<ResponseState>>;

#[derive(Default)]
struct Signals {
    alive: Notify,
    quota: Notify,
}

/// Launch (or resume) a Codex Ask-mode run over the app-server transport.
pub(crate) async fn launch(
    spec: SessionSpec,
    resume: Option<SessionRef>,
    approver: ApprovalResponder,
) -> Result<SessionHandle, AgentLaunchError> {
    let envs = crate::codex::session_env(&spec);
    let args = app_server_args(&spec);
    let mut child = spawn_host_piped_stdin(BIN, &args, &spec.worktree, &envs)
        .await
        .map_err(AgentLaunchError::Spawn)?;
    let stdin = child
        .take_stdin()
        .ok_or_else(|| AgentLaunchError::other("no stdin pipe"))?;
    let stdout = child
        .take_stdout()
        .ok_or_else(|| AgentLaunchError::other("no stdout pipe"))?;
    let stderr = child.take_stderr();

    let (events_tx, events_rx) = mpsc::channel::<NormalizedEvent>(CHANNEL_CAPACITY);
    let (cancel_tx, cancel_rx) = oneshot::channel::<()>();
    let (steer_tx, steer_rx) = mpsc::unbounded_channel();

    let limits = spec.runtime.limits();
    tokio::spawn(drive(
        child, stdin, stdout, stderr, spec, resume, approver, events_tx, cancel_rx, steer_rx,
        limits,
    ));

    Ok(SessionHandle {
        events: events_rx,
        control: SessionControl::with_codex_steer(cancel_tx, steer_tx),
    })
}

/// Build the app-server command line without ever interpolating values through
/// a shell. App-server loads the selected Codex profile's normal configuration
/// (plugins, apps, skills and MCP servers). Enable questions for interactive
/// chats only, without changing the user's Codex configuration on disk.
fn app_server_args(spec: &SessionSpec) -> Vec<String> {
    let mut args = vec!["app-server".to_string()];
    if spec
        .approver
        .as_ref()
        .is_some_and(ApprovalResponder::supports_questions)
    {
        args.extend([
            "-c".into(),
            "features.default_mode_request_user_input=true".into(),
        ]);
    }
    if let Some(policy) = spec.policy.as_ref() {
        crate::codex::push_policy_args(&mut args, policy);
    }
    args
}

/// Minimal launch error so the adapter can fall back to `codex exec`.
pub(crate) enum AgentLaunchError {
    Spawn(crate::AgentError),
    Other(String),
}

impl AgentLaunchError {
    fn other(msg: impl Into<String>) -> Self {
        Self::Other(msg.into())
    }

    pub(crate) fn into_message(self) -> String {
        match self {
            AgentLaunchError::Spawn(err) => err.to_string(),
            AgentLaunchError::Other(msg) => msg,
        }
    }
}

#[allow(clippy::too_many_arguments)]
async fn drive(
    mut child: ManagedChild,
    stdin: ChildStdin,
    stdout: tokio::process::ChildStdout,
    stderr: Option<ChildStderr>,
    spec: SessionSpec,
    resume: Option<SessionRef>,
    approver: ApprovalResponder,
    events_tx: mpsc::Sender<NormalizedEvent>,
    mut cancel_rx: oneshot::Receiver<()>,
    mut steer_rx: mpsc::UnboundedReceiver<crate::CodexSteer>,
    limits: crate::runtime::RuntimeLimits,
) {
    let stderr_task = drain_stderr(stderr);

    // Single writer owns stdin; the orchestrator and approval tasks enqueue lines.
    let (out_tx, out_rx) = mpsc::channel::<String>(64);
    let writer_task = tokio::spawn(writer(stdin, out_rx));

    let pending: PendingResponses = Arc::new(Mutex::new(ResponseState::default()));
    let next_id = Arc::new(AtomicU64::new(1));
    let (terminal_tx, mut terminal_rx) = oneshot::channel::<SessionStatus>();
    let signals = Arc::new(Signals::default());
    let mut input = crate::questions::InputClock::new(Some(&approver));

    // Reader dispatches responses, notifications, and server→client requests.
    let reader_task = tokio::spawn(reader(
        stdout,
        pending.clone(),
        events_tx.clone(),
        out_tx.clone(),
        approver,
        terminal_tx,
        signals.clone(),
    ));

    let rpc = Rpc {
        out_tx: out_tx.clone(),
        pending: pending.clone(),
        next_id: next_id.clone(),
    };

    // Keep cancellation active during initialize/thread-start/turn-start too.
    // Previously a hung app-server handshake could ignore Stop until the RPC
    // future completed, leaving the worktree and session slot busy.
    let startup = run_turn(&rpc, &spec, resume.as_ref(), &events_tx);
    tokio::pin!(startup);
    let startup_timeout = tokio::time::sleep(limits.startup_timeout);
    tokio::pin!(startup_timeout);
    let final_status = tokio::select! {
        result = &mut startup => match result {
            Ok((thread_id, turn_id)) => {
                // User follow-ups and budget reminders target this exact turn.
                let hard = tokio::time::sleep(limits.run_timeout);
                let silence = tokio::time::sleep(limits.idle_timeout);
                let sampling = sample_quota(&rpc, &events_tx, &signals.quota);
                tokio::pin!(hard, silence, sampling);
                let timeout_message = loop {
                    tokio::select! {
                        status = &mut terminal_rx => break Err(status.unwrap_or(SessionStatus::Failed)),
                        _ = &mut sampling => unreachable!(),
                        _ = signals.alive.notified() => {
                            silence.as_mut().reset(tokio::time::Instant::now() + limits.idle_timeout);
                        }
                        Some(request) = steer_rx.recv() => {
                            rpc.steer(&thread_id, &turn_id, request).await;
                        }
                        _ = &mut cancel_rx => {
                            rpc.notify_or_request_interrupt(&thread_id, &turn_id).await;
                            break Err(SessionStatus::Interrupted);
                        }
                        elapsed = input.changed() => {
                            if let Some(elapsed) = elapsed {
                                let deadline = hard.deadline() + elapsed;
                                hard.as_mut().reset(deadline);
                                silence.as_mut().reset(tokio::time::Instant::now() + limits.idle_timeout);
                            }
                        }
                        _ = &mut hard, if input.running() => break Ok(limits.run_message()),
                        _ = &mut silence, if input.running() => break Ok(limits.idle_message(AgentKind::Codex)),
                    }
                };
                match timeout_message {
                    Err(status) => status,
                    Ok(message) => {
                        let _ = events_tx
                            .send(NormalizedEvent::Error { message, retryable: true })
                            .await;
                        rpc.notify_or_request_interrupt(&thread_id, &turn_id).await;
                        SessionStatus::Failed
                    }
                }
            }
            Err(message) => {
                // A revoked sign-in or a lost network can already stop the
                // first requests, before there is a turn that could fail.
                let event = match failure_event(AgentKind::Codex, &message) {
                    Some(NormalizedEvent::Error { message, .. }) if message == CLOSED => {
                        Some(NormalizedEvent::Error { message, retryable: true })
                    }
                    event => event,
                };
                if let Some(event) = event {
                    let _ = events_tx.send(event).await;
                }
                SessionStatus::Failed
            }
        },
        _ = &mut cancel_rx => SessionStatus::Interrupted,
        _ = &mut startup_timeout => {
            let _ = events_tx
                .send(NormalizedEvent::Error {
                    message: limits.startup_message(AgentKind::Codex),
                    retryable: true,
                })
                .await;
            SessionStatus::Failed
        },
    };

    // Let late submissions fall back to the queue before the final quota read.
    drop(steer_rx);
    // Codex may update account limits only after the response completes. Make
    // this a short best-effort refresh so a simple response is not held open
    // by an optional usage lookup.
    let weekly_budget = matches!(
        spec.policy
            .as_ref()
            .and_then(|policy| policy.task_budget.as_ref()),
        Some(am_proto::TaskBudget::WeeklyPercent { .. })
    );
    let quota_result = tokio::time::timeout(
        if weekly_budget {
            Duration::from_secs(5)
        } else {
            Duration::from_millis(750)
        },
        refresh_quota(&rpc, &events_tx, weekly_budget, true),
    )
    .await;
    if weekly_budget && !matches!(quota_result, Ok(Ok(()))) {
        let _ = events_tx.send(NormalizedEvent::Error {
            message: "Codex did not provide a final 7-day usage reading, so this budgeted task was paused.".into(),
            retryable: true,
        }).await;
    }

    // Tear the child down and finish the stream.
    child.terminate_group();
    if tokio::time::timeout(TERMINATE_GRACE, child.wait())
        .await
        .is_err()
    {
        child.kill_group();
    }
    let _ = events_tx
        .send(NormalizedEvent::SessionEnded {
            status: final_status,
        })
        .await;

    reader_task.abort();
    writer_task.abort();
    if let Some(task) = stderr_task {
        task.abort();
    }
}

/// Reads the error output so that a full pipe never blocks the child.
fn drain_stderr(stderr: Option<ChildStderr>) -> Option<tokio::task::JoinHandle<()>> {
    stderr.map(|stderr| {
        tokio::spawn(async move {
            let mut lines = BufReader::new(stderr).lines();
            while let Ok(Some(line)) = lines.next_line().await {
                tracing::debug!(line = %line, "codex app-server stderr");
            }
        })
    })
}

/// On long turns without push reports, ask the same server at most once
/// per minute. Dropping this future on Stop or completion cancels sampling.
async fn sample_quota(rpc: &Rpc, events: &mpsc::Sender<NormalizedEvent>, pushed: &Notify) {
    loop {
        if tokio::time::timeout(Duration::from_secs(60), pushed.notified())
            .await
            .is_err()
        {
            let _ = refresh_quota(rpc, events, false, false).await;
        }
    }
}

async fn refresh_quota(
    rpc: &Rpc,
    events_tx: &mpsc::Sender<NormalizedEvent>,
    required: bool,
    final_sample: bool,
) -> Result<(), String> {
    let quota = match rpc.request("account/rateLimits/read", json!({})).await {
        Ok(quota) => quota,
        Err(err) if required => {
            return Err(format!("Codex did not provide a 7-day usage window: {err}"));
        }
        Err(_) => return Ok(()),
    };
    let mut has_weekly = false;
    if let Some(NormalizedEvent::QuotaReport { usage, .. }) = account::limit_report(&quota) {
        has_weekly = usage.weekly.is_some();
        let _ = events_tx
            .send(NormalizedEvent::QuotaReport {
                usage,
                final_sample,
            })
            .await;
    }
    if required && !has_weekly {
        Err("Codex did not provide a 7-day usage window".into())
    } else {
        Ok(())
    }
}

/// Run the initialize → thread/start → turn/start sequence. Returns the turn id.
async fn run_turn(
    rpc: &Rpc,
    spec: &SessionSpec,
    resume: Option<&SessionRef>,
    events_tx: &mpsc::Sender<NormalizedEvent>,
) -> Result<(String, String), String> {
    rpc.initialize().await?;

    // Reuse the prior Codex thread when resuming so its context carries over;
    // fall back to a fresh thread if resume is unavailable.
    let mut fallback_context = None;
    let thread_value = match resume {
        Some(prior) => {
            match rpc
                .request(
                    "thread/resume",
                    thread_resume_params(spec, &prior.agent_session_id),
                )
                .await
            {
                Ok(value) => value,
                Err(error) if prior.require_resume => return Err(error),
                Err(_) => {
                    fallback_context = prior.fallback_context.as_deref();
                    rpc.request("thread/start", thread_start_params(spec))
                        .await?
                }
            }
        }
        None => {
            rpc.request("thread/start", thread_start_params(spec))
                .await?
        }
    };

    let thread_id = thread_value
        .pointer("/thread/id")
        .or_else(|| thread_value.get("threadId"))
        .and_then(Value::as_str)
        .ok_or_else(|| "codex app-server returned no thread id".to_string())?
        .to_string();
    if let Some(prior) = resume.filter(|prior| prior.require_resume) {
        if prior.agent_session_id != thread_id {
            return Err("Codex could not resume the same chat.".into());
        }
        let sandbox = &thread_value["sandbox"]["type"];
        // On Windows a thread can default to readOnly even when turn/start
        // accepts our explicit workspaceWrite policy. Only allow that narrower
        // default, and wait for the actual turn to start before confirming.
        let workspace_override = cfg!(windows)
            && spec.permission == PermissionPolicy::WorkspaceWrite
            && sandbox == "readOnly";
        if (!workspace_override && *sandbox != turn_sandbox_policy(spec)["type"])
            || thread_value["approvalPolicy"] != approval_policy(spec.permission)
        {
            return Err("Codex did not accept the requested permissions.".into());
        }
    }

    let requires_weekly_quota = matches!(
        spec.policy
            .as_ref()
            .and_then(|policy| policy.task_budget.as_ref()),
        Some(am_proto::TaskBudget::WeeklyPercent { .. })
    );
    if requires_weekly_quota {
        // Weekly budgets must have a usable account window before their prompt
        // is sent. Unlimited and token-targeted turns do not need this extra
        // synchronous RPC on the critical path.
        refresh_quota(rpc, events_tx, true, false).await?;
    }

    let turn = rpc
        .request(
            "turn/start",
            turn_start_params(spec, &thread_id, fallback_context),
        )
        .await?;
    let turn_id = turn
        .pointer("/turn/id")
        .or_else(|| turn.get("turnId"))
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    if resume.is_some_and(|prior| prior.require_resume)
        && (turn_id.is_empty() || turn["turn"]["status"] != "inProgress")
    {
        return Err("Codex did not start the turn with the requested permissions.".into());
    }
    // An open thread alone doesn't mean Codex accepted the turn policy.
    let _ = events_tx
        .send(NormalizedEvent::SessionStarted {
            session_id: thread_id.clone(),
        })
        .await;
    Ok((thread_id, turn_id))
}

/// Codex approval policy for a permission level. `Ask` prompts for every action
/// (`untrusted`); `WorkspaceWrite`/Edit lets the sandbox handle workspace edits
/// and only prompts when Codex needs to escalate (`on-request`).
fn approval_policy(permission: PermissionPolicy) -> &'static str {
    match permission {
        PermissionPolicy::Ask => "untrusted",
        PermissionPolicy::ReadOnly | PermissionPolicy::Autonomous => "never",
        PermissionPolicy::WorkspaceWrite => "on-request",
    }
}

fn thread_start_params(spec: &SessionSpec) -> Value {
    let mut params = json!({
        "cwd": spec.worktree.to_string_lossy(),
        "approvalPolicy": approval_policy(spec.permission),
        "sandbox": match spec.permission {
            PermissionPolicy::ReadOnly => "read-only",
            PermissionPolicy::Autonomous => "danger-full-access",
            PermissionPolicy::WorkspaceWrite | PermissionPolicy::Ask => "workspace-write",
        },
    });
    if let Some(model) = spec
        .model
        .as_deref()
        .map(str::trim)
        .filter(|m| !m.is_empty() && !matches!(*m, "default" | "auto"))
    {
        params["model"] = json!(model);
    }
    params
}

fn thread_resume_params(spec: &SessionSpec, thread_id: &str) -> Value {
    let mut params = thread_start_params(spec);
    params["threadId"] = json!(thread_id);
    params
}

// A resumed thread can retain its previous sandbox. Override it on every turn
// as well as thread/start and thread/resume, using the v2 wire policy shape.
fn turn_sandbox_policy(spec: &SessionSpec) -> Value {
    match spec.permission {
        PermissionPolicy::ReadOnly => json!({"type": "readOnly"}),
        PermissionPolicy::Autonomous => json!({"type": "dangerFullAccess"}),
        PermissionPolicy::WorkspaceWrite | PermissionPolicy::Ask => json!({
            "type": "workspaceWrite",
            "writableRoots": [spec.worktree.to_string_lossy()],
            "networkAccess": false,
        }),
    }
}

fn turn_start_params(spec: &SessionSpec, thread_id: &str, fallback_context: Option<&str>) -> Value {
    let recovered;
    let prompt = match fallback_context {
        Some(context) => {
            recovered = format!("{context}{}", spec.prompt);
            &recovered
        }
        None => &spec.prompt,
    };
    // Include this on resumed turns too. Setting developerInstructions on
    // thread/start would replace the profile's own developer instructions.
    let interactive_prompt;
    let prompt = if spec
        .approver
        .as_ref()
        .is_some_and(ApprovalResponder::wants_question_guidance)
    {
        let guidance = crate::questions::question_guidance(
            "request_user_input (in the message_user namespace if deferred, discover it with tool search)",
        );
        interactive_prompt = format!("{prompt}\n\n[Chat interface]\n{guidance}");
        &interactive_prompt
    } else {
        prompt
    };
    let mut params = json!({
        "threadId": thread_id,
        "input": crate::attachments::codex_input(prompt),
        "approvalPolicy": approval_policy(spec.permission),
        "sandboxPolicy": turn_sandbox_policy(spec),
    });
    if let Some(effort) = spec
        .reasoning
        .as_deref()
        .map(str::trim)
        .filter(|effort| !effort.is_empty() && !matches!(*effort, "default" | "auto"))
    {
        // ReasoningEffort is deliberately an open string in the app-server
        // schema. Let the installed Codex version validate newly added values.
        params["effort"] = json!(effort.to_ascii_lowercase());
    }
    params
}

/// JSON-RPC request/notification sender over the shared writer.
#[derive(Clone)]
struct Rpc {
    out_tx: mpsc::Sender<String>,
    pending: PendingResponses,
    next_id: Arc<AtomicU64>,
}

impl Rpc {
    async fn initialize(&self) -> Result<(), String> {
        self.request(
            "initialize",
            json!({
                "clientInfo": { "name": "Infinite-AI-Workflow", "version": env!("CARGO_PKG_VERSION") }
            }),
        )
        .await?;
        self.notify("initialized", json!({})).await;
        Ok(())
    }

    async fn request(&self, method: &str, params: Value) -> Result<Value, String> {
        self.begin_request(method, params)
            .await?
            .await
            .map_err(|_| CLOSED.to_string())?
    }

    async fn begin_request(
        &self,
        method: &str,
        params: Value,
    ) -> Result<oneshot::Receiver<Result<Value, String>>, String> {
        let id = self.next_id.fetch_add(1, Ordering::Relaxed);
        let (tx, rx) = oneshot::channel();
        {
            let mut state = self.pending.lock().await;
            if state.closed {
                return Err(CLOSED.into());
            }
            state.waiting.insert(id, tx);
        }
        let line = json!({ "id": id, "method": method, "params": params }).to_string();
        if self.out_tx.send(line).await.is_err() {
            self.pending.lock().await.waiting.remove(&id);
            return Err("codex app-server stdin closed".into());
        }
        Ok(rx)
    }

    async fn notify(&self, method: &str, params: Value) {
        let line = json!({ "method": method, "params": params }).to_string();
        let _ = self.out_tx.send(line).await;
    }

    async fn notify_or_request_interrupt(&self, thread_id: &str, turn_id: &str) {
        // Best-effort interrupt; the child is killed regardless.
        self.notify(
            "turn/interrupt",
            json!({ "threadId": thread_id, "turnId": turn_id }),
        )
        .await;
    }

    async fn steer(&self, thread_id: &str, turn_id: &str, request: crate::CodexSteer) {
        use crate::SteerResult;
        if turn_id.is_empty()
            || request
                .reply
                .as_ref()
                .is_some_and(oneshot::Sender::is_closed)
        {
            return;
        }
        let response = self
            .begin_request(
                "turn/steer",
                json!({
                    "threadId": thread_id,
                    "expectedTurnId": turn_id,
                    "input": crate::attachments::codex_input(&request.instruction)
                }),
            )
            .await;
        let Some(reply) = request.reply else { return };
        let Ok(response) = response else { return };
        // Never block Stop or terminal notifications while awaiting the RPC.
        // After dispatch a broken pipe is ambiguous. Replaying could run it twice.
        let expected = turn_id.to_owned();
        tokio::spawn(async move {
            let result = match response.await {
                Ok(Ok(value)) if value["turnId"].as_str() == Some(&expected) => {
                    SteerResult::Accepted
                }
                Ok(Err(message)) if message != CLOSED => SteerResult::Rejected,
                _ => SteerResult::Unconfirmed,
            };
            let _ = reply.send(result);
        });
    }
}

async fn writer(mut stdin: impl AsyncWrite + Unpin, mut out_rx: mpsc::Receiver<String>) {
    while let Some(mut line) = out_rx.recv().await {
        line.push('\n');
        if stdin.write_all(line.as_bytes()).await.is_err() {
            break;
        }
        let _ = stdin.flush().await;
    }
}

async fn reader(
    stdout: impl AsyncRead + Unpin,
    pending: PendingResponses,
    events_tx: mpsc::Sender<NormalizedEvent>,
    out_tx: mpsc::Sender<String>,
    approver: ApprovalResponder,
    terminal_tx: oneshot::Sender<SessionStatus>,
    signals: Arc<Signals>,
) {
    let mut terminal_tx = Some(terminal_tx);
    let mut questions = QuestionTasks::default();
    let mut usage = TurnUsage::default();
    let mut lines = BufReader::new(stdout).lines();
    let mut widgets = crate::widgets::Widgets::default();
    let mut finish = None;
    // Keep consuming RPC responses after the final notification. Never hold
    // the turn open indefinitely for an optional UI resource.
    loop {
        let line = if let Some((status, deadline)) = finish {
            let line = if widgets.pending() {
                tokio::time::timeout_at(deadline, lines.next_line())
                    .await
                    .ok()
            } else {
                None
            };
            if !matches!(line, Some(Ok(Some(_)))) {
                if let Some(tx) = terminal_tx.take() {
                    let _ = tx.send(status);
                }
                finish = None;
            }
            let Some(line) = line else {
                continue;
            };
            line
        } else {
            lines.next_line().await
        };
        let Ok(Some(line)) = line else {
            break;
        };
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        let Ok(value) = serde_json::from_str::<Value>(trimmed) else {
            tracing::debug!(line = %trimmed, "ignoring non-json app-server line");
            continue;
        };

        let has_id = value.get("id").is_some();
        let method = value.get("method").and_then(Value::as_str);
        // A successful limits poll is not evidence that the turn is alive.
        match method {
            Some("account/rateLimits/updated" | "account/rateLimits/read") => {
                signals.quota.notify_one()
            }
            Some(_) => signals.alive.notify_one(),
            None => {}
        }

        match (has_id, method) {
            // Response to one of our requests.
            (true, None) => {
                if let Some(event) = widgets.response(&value) {
                    let _ = events_tx.send(event).await;
                }
                if let Some(id) = value.get("id").and_then(Value::as_u64) {
                    if let Some(tx) = pending.lock().await.waiting.remove(&id) {
                        let result =
                            if let Some(err) = value.get("error").filter(|err| !err.is_null()) {
                                Err(err
                                    .get("message")
                                    .and_then(Value::as_str)
                                    .unwrap_or("app-server error")
                                    .to_string())
                            } else {
                                Ok(value.get("result").cloned().unwrap_or(Value::Null))
                            };
                        let _ = tx.send(result);
                    }
                }
            }
            // Server→client request (approvals, etc.).
            (true, Some(method)) => {
                handle_server_request(
                    method,
                    &value,
                    &approver,
                    &out_tx,
                    &events_tx,
                    &mut questions,
                )
                .await;
            }
            // Notification.
            (false, Some(method)) => {
                if method == "item/completed" {
                    if let Some(request) = widgets.request(&value["params"]) {
                        let _ = out_tx.send(request).await;
                    }
                }
                if method == "serverRequest/resolved" {
                    if let Some(id) = value.pointer("/params/requestId") {
                        questions.cancel(&id.to_string());
                    }
                }
                if let Some(status) =
                    handle_notification(method, &value, &events_tx, &mut usage).await
                {
                    if widgets.pending() {
                        finish =
                            Some((status, tokio::time::Instant::now() + Duration::from_secs(3)));
                    } else if let Some(tx) = terminal_tx.take() {
                        let _ = tx.send(status);
                    }
                }
            }
            _ => {}
        }
    }
    // A disconnected transport must release pending startup/usage requests
    // immediately rather than waiting out their timeout. It is not success.
    let interrupted_request = {
        let mut state = pending.lock().await;
        state.closed = true;
        let interrupted = !state.waiting.is_empty();
        for (_, response) in state.waiting.drain() {
            let _ = response.send(Err(CLOSED.into()));
        }
        interrupted
    };
    if let Some(tx) = terminal_tx.take() {
        // Failed startup requests are already surfaced by drive(). Do not
        // display two errors for the same broken connection.
        if !interrupted_request {
            let _ = events_tx
                .send(NormalizedEvent::Error {
                    message: "Codex stopped before it finished. The progress is saved.".into(),
                    retryable: true,
                })
                .await;
        }
        let _ = tx.send(SessionStatus::Failed);
    }
}

/// Handle a server→client request. Approval requests are routed to the user; all
/// others are acknowledged so the server is never left waiting.
async fn handle_server_request(
    method: &str,
    value: &Value,
    approver: &ApprovalResponder,
    out_tx: &mpsc::Sender<String>,
    events_tx: &mpsc::Sender<NormalizedEvent>,
    questions: &mut QuestionTasks,
) {
    let id = value.get("id").cloned().unwrap_or(Value::Null);
    let params = value.get("params").cloned().unwrap_or(Value::Null);

    if method == "item/tool/requestUserInput" {
        if let Some(choices) = approval_question_choices(&params) {
            // Apps use requestUserInput for consequential MCP calls. Route the
            // provider's Accept/Decline choices through Infinite AI Workflow's existing
            // live approval UI so the original tool call remains pending and
            // the user's decision is returned to that exact request.
            let approver = approver.clone();
            let out_tx = out_tx.clone();
            tokio::spawn(async move {
                let reason = params["questions"]
                    .as_array()
                    .into_iter()
                    .flatten()
                    .filter_map(|q| q["question"].as_str())
                    .collect::<Vec<_>>()
                    .join("\n");
                let decision = approver
                    .ask(ApprovalAsk {
                        kind: ApprovalKind::Tool,
                        tool_name: "app_connector".to_string(),
                        command: None,
                        cwd: None,
                        input: params,
                        reason: Some(if reason.is_empty() {
                            "An app or connector wants to perform an action".into()
                        } else {
                            reason
                        }),
                    })
                    .await;
                let answers = choices
                    .into_iter()
                    .map(|choice| {
                        let answer = if decision.is_allow() {
                            choice.allow
                        } else {
                            choice.deny
                        };
                        (choice.id, json!({ "answers": [answer] }))
                    })
                    .collect::<serde_json::Map<String, Value>>();
                let reply = json!({ "id": id, "result": { "answers": answers } });
                let _ = out_tx.send(reply.to_string()).await;
            });
            return;
        }
        let responder = approver.clone();
        let out_tx = out_tx.clone();
        let events = events_tx.clone();
        questions.start(id.to_string(), async move {
            let answers = responder
                .ask_questions(&params, false)
                .await
                .unwrap_or_default();
            if !answers.is_empty() {
                let _ = events
                    .send(NormalizedEvent::ToolUse {
                        call_id: params
                            .get("itemId")
                            .and_then(Value::as_str)
                            .map(str::to_owned),
                        name: "request_user_input".into(),
                        input: params,
                    })
                    .await;
            }
            let answers = answers
                .into_iter()
                .map(|(key, values)| (key, json!({ "answers": values })))
                .collect::<serde_json::Map<String, Value>>();
            let reply = json!({ "id": id, "result": { "answers": answers } });
            let _ = out_tx.send(reply.to_string()).await;
        });
    } else if method == "mcpServer/elicitation/request" {
        let responder = approver.clone();
        let writer = out_tx.clone();
        let events = events_tx.clone();
        questions.start(id.to_string(), async move {
            let result = crate::elicitation::respond(&responder, &params).await;
            if result.is_none() {
                let _ = events
                    .send(NormalizedEvent::ToolUse {
                        call_id: None,
                        name: "mcp_elicitation".into(),
                        input: json!({"server":params["serverName"]}),
                    })
                    .await;
            }
            let reply =
                json!({"id":id,"result":result.unwrap_or_else(||json!({"action":"cancel"}))});
            let _ = writer.send(reply.to_string()).await;
        });
    } else if let Some(ask) = approval_ask_for(method, &params) {
        let approver = approver.clone();
        let out_tx = out_tx.clone();
        let method = method.to_string();
        tokio::spawn(async move {
            let decision = approver.ask(ask).await;
            let reply = json!({
                "id": id,
                "result": approval_response(&method, decision, &params)
            });
            let _ = out_tx.send(reply.to_string()).await;
        });
    } else {
        // Fail closed. Returning `{}` used to look like success even for
        // security-sensitive requests such as token refreshes or attestations.
        // A JSON-RPC error lets Codex stop or fall back without pretending that
        // Infinite AI Workflow performed an operation it does not implement.
        let reply = json!({
            "id": id,
            "error": {
                "code": -32601,
                "message": format!("Infinite AI Workflow does not support app-server request method {method}")
            }
        });
        let _ = out_tx.send(reply.to_string()).await;
    }
}

struct ApprovalQuestionChoice {
    id: String,
    allow: String,
    deny: String,
}

/// Recognize the constrained Accept/Decline questions Codex uses to approve
/// app tool calls. General-purpose user questions intentionally do not match.
fn approval_question_choices(params: &Value) -> Option<Vec<ApprovalQuestionChoice>> {
    let questions = params.get("questions")?.as_array()?;
    if questions.is_empty() {
        return None;
    }
    questions
        .iter()
        .map(|question| {
            let id = question.get("id")?.as_str()?.to_string();
            let options = question.get("options")?.as_array()?;
            let find = |labels: &[&str]| {
                options.iter().find_map(|option| {
                    let label = option.get("label")?.as_str()?;
                    labels
                        .iter()
                        .any(|candidate| label.eq_ignore_ascii_case(candidate))
                        .then(|| label.to_string())
                })
            };
            Some(ApprovalQuestionChoice {
                id,
                allow: find(&["accept", "allow", "approve"])?,
                deny: find(&["decline", "deny", "reject", "cancel"])?,
            })
        })
        .collect()
}

/// Build an [`ApprovalAsk`] from a Codex approval request, or `None` if the
/// method is not an approval request.
fn approval_ask_for(method: &str, params: &Value) -> Option<ApprovalAsk> {
    match method {
        "item/commandExecution/requestApproval" | "execCommandApproval" => {
            let command = match params.get("command") {
                Some(Value::String(command)) if !command.trim().is_empty() => {
                    Some(vec![command.clone()])
                }
                Some(Value::Array(array)) => {
                    let command = array
                        .iter()
                        .filter_map(|part| part.as_str().map(ToString::to_string))
                        .collect::<Vec<_>>();
                    (!command.is_empty()).then_some(command)
                }
                _ => None,
            };
            Some(ApprovalAsk {
                kind: ApprovalKind::Command,
                tool_name: "command".to_string(),
                command,
                cwd: params
                    .get("cwd")
                    .and_then(Value::as_str)
                    .map(ToString::to_string),
                input: params.clone(),
                reason: params
                    .get("reason")
                    .and_then(Value::as_str)
                    .map(ToString::to_string),
            })
        }
        "item/permissions/requestApproval" => Some(ApprovalAsk {
            kind: ApprovalKind::Tool,
            tool_name: "permissions".to_string(),
            command: None,
            cwd: params
                .get("cwd")
                .and_then(Value::as_str)
                .map(ToString::to_string),
            input: params.clone(),
            reason: params
                .get("reason")
                .and_then(Value::as_str)
                .map(ToString::to_string),
        }),
        "item/fileChange/requestApproval" | "applyPatchApproval" => Some(ApprovalAsk {
            kind: ApprovalKind::FileChange,
            tool_name: "apply_patch".to_string(),
            command: None,
            cwd: params
                .get("cwd")
                .and_then(Value::as_str)
                .map(ToString::to_string),
            input: params.clone(),
            reason: params
                .get("reason")
                .and_then(Value::as_str)
                .map(ToString::to_string),
        }),
        _ => None,
    }
}

/// Codex has two approval wire formats in the wild. The current v2
/// `item/*/requestApproval` methods use `accept`/`decline`; legacy
/// `execCommandApproval`/`applyPatchApproval` methods use the older
/// `approved`/`denied` values. Keep that distinction at the adapter boundary
/// so an Allow decision never becomes a provider denial.
fn approval_response(method: &str, decision: ApprovalDecision, params: &Value) -> Value {
    if method == "item/permissions/requestApproval" {
        let permissions = if decision.is_allow() {
            params
                .get("permissions")
                .cloned()
                .unwrap_or_else(|| json!({}))
        } else {
            json!({})
        };
        return json!({
            "permissions": permissions,
            "scope": if decision == ApprovalDecision::AllowForSession { "session" } else { "turn" },
        });
    }

    let decision = if method.starts_with("item/") {
        match decision {
            ApprovalDecision::Allow => "accept",
            ApprovalDecision::AllowForSession => "acceptForSession",
            ApprovalDecision::Deny => "decline",
            ApprovalDecision::Abort => "cancel",
        }
    } else {
        review_decision(decision)
    };
    json!({ "decision": decision })
}

/// Map our decision onto Codex's `ReviewDecision`.
fn review_decision(decision: ApprovalDecision) -> &'static str {
    match decision {
        ApprovalDecision::Allow => "approved",
        ApprovalDecision::AllowForSession => "approved_for_session",
        ApprovalDecision::Deny => "denied",
        ApprovalDecision::Abort => "abort",
    }
}

/// Map a v2 notification into normalized events. Returns a terminal status when
/// the turn ends.
async fn handle_notification(
    method: &str,
    value: &Value,
    events_tx: &mpsc::Sender<NormalizedEvent>,
    usage: &mut TurnUsage,
) -> Option<SessionStatus> {
    let params = value.get("params").unwrap_or(value);
    match method {
        "turn/started" => {
            usage.start(params);
            None
        }
        "thread/tokenUsage/updated" => {
            if let Some(tokens) = params["tokenUsage"]["modelContextWindow"].as_u64() {
                let _ = events_tx
                    .send(NormalizedEvent::ContextWindow { tokens })
                    .await;
            }
            if let Some(delta) = usage.update(params) {
                let _ = events_tx.send(delta).await;
            }
            None
        }
        "turn/completed" => {
            // Older transports can supply a final turn summary instead.
            if !usage.reported {
                if let Some(event) = parse_usage(params.pointer("/turn/usage")) {
                    let _ = events_tx.send(event).await;
                }
            }
            usage.active = None;
            if let Some(report) = account::limit_report(params) {
                let _ = events_tx.send(report).await;
            }
            let status = params
                .pointer("/turn/status")
                .and_then(Value::as_str)
                .map(turn_status)
                .unwrap_or(SessionStatus::Completed);
            if status == SessionStatus::Failed {
                if let Some(event) = params.pointer("/turn/error").and_then(turn_failure) {
                    let _ = events_tx.send(event).await;
                }
            }
            Some(status)
        }
        "turn/failed" => {
            if let Some(event) = params.get("error").and_then(turn_failure) {
                let _ = events_tx.send(event).await;
            }
            Some(SessionStatus::Failed)
        }
        // Protocol v2 nests this text under `error`, announces retries with it
        // and repeats a final failure in `turn/completed`, which is read above.
        "error" => {
            if let Some(event) = params
                .get("message")
                .and_then(Value::as_str)
                .and_then(|message| failure_event(AgentKind::Codex, message))
            {
                let _ = events_tx.send(event).await;
            }
            None
        }
        "turn/plan/updated" => {
            if let Some(steps) = params
                .get("plan")
                .and_then(|v| serde_json::from_value(v.clone()).ok())
            {
                let _ = events_tx.send(NormalizedEvent::PlanUpdated { steps }).await;
            }
            None
        }
        "item/started" | "item/completed" => {
            let completed = method == "item/completed";
            if let Some(item) = params.get("item") {
                for event in map_item(item, completed) {
                    let _ = events_tx.send(event).await;
                }
            }
            None
        }
        "item/agentMessage/delta" => {
            if let Some(delta) = params.get("delta").and_then(Value::as_str) {
                if !delta.is_empty() {
                    let _ = events_tx
                        .send(NormalizedEvent::AssistantTextDelta {
                            delta: delta.to_string(),
                        })
                        .await;
                }
            }
            None
        }
        "account/rateLimits/updated" | "account/rateLimits/read" => {
            if let Some(report) = account::limit_report(params) {
                let _ = events_tx.send(report).await;
            }
            None
        }
        _ => None,
    }
}

/// Read a `TurnError`. Its text is understood the same way as in `codex exec`
/// runs. When the text is new to us, the error code of the server decides.
fn turn_failure(error: &Value) -> Option<NormalizedEvent> {
    let message = error.get("message").and_then(Value::as_str)?;
    let event = failure_event(AgentKind::Codex, message)?;
    let NormalizedEvent::Error { message, retryable } = event else {
        return Some(event);
    };
    let code = error.get("codexErrorInfo").unwrap_or(&Value::Null);
    let status = code
        .as_object()
        .and_then(|variants| variants.values().next())
        .and_then(|details| details.get("httpStatusCode"))
        .and_then(Value::as_u64);
    Some(match code.as_str() {
        Some("unauthorized") => NormalizedEvent::AccountRejected {
            reason: AccountProblemKind::SignIn,
            message,
        },
        Some("usageLimitExceeded") => NormalizedEvent::UsageLimitReached { reset_at: None },
        _ if status == Some(401) => NormalizedEvent::AccountRejected {
            reason: AccountProblemKind::SignIn,
            message,
        },
        _ => NormalizedEvent::Error {
            message,
            retryable: retryable || passes_by_itself(code, status),
        },
    })
}

/// Whether the code of the server speaks of trouble that passes by itself.
fn passes_by_itself(code: &Value, status: Option<u64>) -> bool {
    match code {
        Value::String(name) => matches!(
            name.as_str(),
            "serverOverloaded"
                | "internalServerError"
                | "rateLimitExceeded"
                | "flexUnavailable"
                | "policyCapacityUnavailable"
        ),
        Value::Object(variants) => {
            variants.keys().any(|name| {
                matches!(
                    name.as_str(),
                    "httpConnectionFailed"
                        | "responseStreamConnectionFailed"
                        | "responseStreamDisconnected"
                        | "responseTooManyFailedAttempts"
                )
            }) && status.is_none_or(is_temporary_status)
        }
        _ => false,
    }
}

fn turn_status(status: &str) -> SessionStatus {
    match status {
        "completed" => SessionStatus::Completed,
        "interrupted" => SessionStatus::Interrupted,
        "failed" => SessionStatus::Failed,
        _ => SessionStatus::Completed,
    }
}

/// Async questions use titles and bare strings instead of requestUserInput's
/// ids and label/description objects. No JSON-RPC response is expected.
fn message_questions(item: &Value) -> Option<NormalizedEvent> {
    let item_id = item["id"].as_str()?.to_owned();
    let questions: Vec<_> = item["questions"]
        .as_array()?
        .iter()
        .enumerate()
        .filter_map(|(index, q)| {
            let question = q["title"].as_str()?.trim();
            if question.is_empty() {
                return None;
            }
            let options = q["options"].as_array().map(|options| {
                let mut choices = Vec::new();
                for label in options.iter().filter_map(Value::as_str).map(str::trim) {
                    if !label.is_empty()
                        && !choices
                            .iter()
                            .any(|o: &am_proto::QuestionOption| o.label == label)
                    {
                        choices.push(am_proto::QuestionOption {
                            label: label.to_owned(),
                            description: String::new(),
                        });
                    }
                }
                choices
            });
            Some(am_proto::UserQuestion {
                id: format!("q{}", index + 1),
                header: format!("Question {}", index + 1),
                question: question.to_owned(),
                options,
                multi_select: false,
                is_secret: false,
                mcp: None,
            })
        })
        .collect();
    (!questions.is_empty()).then_some(NormalizedEvent::AsyncQuestions { item_id, questions })
}

/// Map a v2 `ThreadItem` into normalized events.
fn map_item(item: &Value, completed: bool) -> Vec<NormalizedEvent> {
    let call_id = item.get("id").and_then(Value::as_str).map(str::to_string);
    let mut out = Vec::new();
    match item.get("type").and_then(Value::as_str) {
        Some("agentMessage") if completed => {
            let form = message_questions(item);
            if let Some(text) = item.get("text").and_then(Value::as_str) {
                let repeats_form = matches!(&form, Some(NormalizedEvent::AsyncQuestions { questions, .. })
                    if questions.len() == 1 && questions[0].question == text.trim());
                if !text.trim().is_empty() && !repeats_form {
                    out.push(NormalizedEvent::AssistantText {
                        text: text.to_string(),
                    });
                    if item["phase"] == "final_answer"
                        && !crate::is_provider_notice(AgentKind::Codex, text)
                    {
                        out.push(NormalizedEvent::AnswerFinished);
                    }
                }
            }
            out.extend(form);
        }
        Some("commandExecution") => {
            let command = item
                .get("command")
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            if completed {
                let status = item.get("status").and_then(Value::as_str).unwrap_or("");
                let exit = item.get("exitCode").and_then(Value::as_i64);
                let output = item
                    .get("aggregatedOutput")
                    .and_then(Value::as_str)
                    .unwrap_or("");
                let summary = if !output.trim().is_empty() {
                    truncate(output, 800)
                } else if let Some(code) = exit {
                    format!("exit code {code}")
                } else {
                    status.to_string()
                };
                out.push(NormalizedEvent::ToolResult {
                    call_id: call_id.clone(),
                    ok: status == "completed" && exit.unwrap_or(0) == 0,
                    summary,
                });
            } else {
                out.push(NormalizedEvent::ToolUse {
                    call_id: call_id.clone(),
                    name: "Command".to_string(),
                    input: json!({ "command": command }),
                });
            }
        }
        Some("fileChange") if completed => {
            if let Some(changes) = item.get("changes").and_then(Value::as_array) {
                for change in changes {
                    let Some(path) = change.get("path").and_then(Value::as_str) else {
                        continue;
                    };
                    let kind = match change
                        .pointer("/kind/type")
                        .or_else(|| change.get("kind"))
                        .and_then(Value::as_str)
                    {
                        Some("add") => ChangeKind::Created,
                        Some("delete") => ChangeKind::Deleted,
                        _ => ChangeKind::Modified,
                    };
                    out.push(NormalizedEvent::FileChanged {
                        path: path.into(),
                        change: kind,
                    });
                }
                out.push(NormalizedEvent::ToolResult {
                    call_id: call_id.clone(),
                    ok: item.get("status").and_then(Value::as_str) == Some("completed"),
                    summary: format!(
                        "{} file change{}",
                        changes.len(),
                        if changes.len() == 1 { "" } else { "s" }
                    ),
                });
            }
        }
        Some("subAgentActivity") if completed => {
            if let Some(kind @ ("started" | "completed" | "interrupted" | "interacted")) =
                item["kind"].as_str()
            {
                let detail = item["agentPath"].as_str().unwrap_or_default();
                out.push(NormalizedEvent::ProviderActivity {
                    activity: format!("agent.{kind}"),
                    detail: truncate(detail, 120),
                });
            }
        }
        Some(kind @ ("contextCompaction" | "enteredReviewMode" | "exitedReviewMode"))
            if completed =>
        {
            out.push(NormalizedEvent::ProviderActivity {
                activity: kind.into(),
                detail: String::new(),
            });
        }
        Some("mcpToolCall") => {
            let tool = item.get("tool").and_then(Value::as_str).unwrap_or("tool");
            let server = item.get("server").and_then(Value::as_str).unwrap_or("");
            let name = if server.is_empty() {
                tool.to_string()
            } else {
                format!("{server}/{tool}")
            };
            if completed {
                out.push(crate::mcp::result(item, call_id));
            } else {
                out.push(NormalizedEvent::ToolUse {
                    call_id: call_id.clone(),
                    name,
                    input: item.get("arguments").cloned().unwrap_or(Value::Null),
                });
            }
        }
        Some("dynamicToolCall") => {
            let tool = item.get("tool").and_then(Value::as_str).unwrap_or("tool");
            let namespace = item.get("namespace").and_then(Value::as_str).unwrap_or("");
            let name = if namespace.is_empty() {
                tool.to_string()
            } else {
                format!("{namespace}/{tool}")
            };
            if completed {
                let status = item.get("status").and_then(Value::as_str).unwrap_or("");
                out.push(NormalizedEvent::ToolResult {
                    call_id: call_id.clone(),
                    ok: item
                        .get("success")
                        .and_then(Value::as_bool)
                        .unwrap_or(status == "completed"),
                    summary: item
                        .get("contentItems")
                        .map(summarize_value)
                        .unwrap_or(name),
                });
            } else {
                out.push(NormalizedEvent::ToolUse {
                    call_id: call_id.clone(),
                    name,
                    input: item.get("arguments").cloned().unwrap_or(Value::Null),
                });
            }
        }
        Some("webSearch") => {
            let query = item.get("query").and_then(Value::as_str).unwrap_or("");
            if completed {
                out.push(NormalizedEvent::ToolResult {
                    call_id: call_id.clone(),
                    ok: true,
                    summary: if query.is_empty() {
                        "Web search completed".into()
                    } else {
                        format!("Web search completed: {}", truncate(query, 300))
                    },
                });
            } else {
                out.push(NormalizedEvent::ToolUse {
                    call_id: call_id.clone(),
                    name: "Web search".into(),
                    input: json!({
                        "query": query,
                        "action": item.get("action").cloned().unwrap_or(Value::Null)
                    }),
                });
            }
        }
        Some("imageView") if !completed => {
            out.push(NormalizedEvent::ToolUse {
                call_id: call_id.clone(),
                name: "View image".into(),
                input: json!({ "path": item.get("path").cloned().unwrap_or(Value::Null) }),
            });
        }
        Some("imageGeneration") => {
            if completed {
                let status = item.get("status").and_then(Value::as_str).unwrap_or("");
                let summary = item
                    .get("savedPath")
                    .map(summarize_value)
                    .filter(|value| !value.is_empty() && value != "null")
                    .or_else(|| {
                        item.get("result")
                            .and_then(Value::as_str)
                            .map(|value| truncate(value, 800))
                    })
                    .unwrap_or_else(|| "Image generation completed".into());
                out.push(NormalizedEvent::ToolResult {
                    call_id: call_id.clone(),
                    ok: matches!(status, "completed" | "succeeded" | "success"),
                    summary,
                });
            } else {
                out.push(NormalizedEvent::ToolUse { call_id: call_id.clone(),
                    name: "Image generation".into(),
                    input: json!({
                        "revisedPrompt": item.get("revisedPrompt").cloned().unwrap_or(Value::Null),
                        "transparentBackground": item.get("transparentBackground").cloned().unwrap_or(Value::Null)
                    }),
                });
            }
        }
        Some("collabAgentToolCall") => {
            let tool = item
                .get("tool")
                .and_then(Value::as_str)
                .unwrap_or("collaboration");
            if completed {
                let status = item.get("status").and_then(Value::as_str).unwrap_or("");
                out.push(NormalizedEvent::ToolResult {
                    call_id: call_id.clone(),
                    ok: matches!(status, "completed" | "succeeded" | "success"),
                    summary: format!("Collaboration {tool}: {status}"),
                });
            } else {
                out.push(NormalizedEvent::ToolUse { call_id: call_id.clone(),
                    name: format!("Collaboration/{tool}"),
                    input: json!({
                        "prompt": item.get("prompt").cloned().unwrap_or(Value::Null),
                        "model": item.get("model").cloned().unwrap_or(Value::Null),
                        "receiverThreadIds": item.get("receiverThreadIds").cloned().unwrap_or(Value::Null)
                    }),
                });
            }
        }
        _ => {}
    }
    out
}

fn summarize_value(value: &Value) -> String {
    let text = match value {
        Value::String(value) => value.clone(),
        other => other.to_string(),
    };
    truncate(&text, 800)
}

// One app-server process runs one turn. On resume the server first replays
// the previous turn's usage, then announces the new turn. Totals span both.
#[derive(Default)]
struct TurnUsage {
    active: Option<(String, String)>,
    previous: Option<(u64, u64)>,
    reported: bool,
}

impl TurnUsage {
    fn start(&mut self, params: &Value) {
        if self.active.is_none() {
            self.active = params["threadId"]
                .as_str()
                .zip(params["turn"]["id"].as_str())
                .map(|(thread, turn)| (thread.to_owned(), turn.to_owned()));
        }
    }

    fn update(&mut self, params: &Value) -> Option<NormalizedEvent> {
        let (thread, turn) = self.active.as_ref()?;
        if params["threadId"].as_str()? != thread || params["turnId"].as_str()? != turn {
            return None;
        }
        let usage = &params["tokenUsage"];
        let total = counts(usage.get("total"))?;
        let (input, output) = match self.previous {
            // The first total can include a long history from earlier turns.
            None => counts(usage.get("last"))?,
            Some((input, output)) => (total.0.checked_sub(input)?, total.1.checked_sub(output)?),
        };
        if input > total.0 || output > total.1 {
            return None;
        }
        self.previous = Some(total);
        if input == 0 && output == 0 {
            return None;
        }
        self.reported = true;
        Some(NormalizedEvent::TokenUsage { input, output })
    }
}

fn counts(usage: Option<&Value>) -> Option<(u64, u64)> {
    let usage = usage?;
    let input = usage
        .get("input_tokens")
        .or_else(|| usage.get("inputTokens"))
        .and_then(Value::as_u64)?;
    let output = usage
        .get("output_tokens")
        .or_else(|| usage.get("outputTokens"))
        .and_then(Value::as_u64)?;
    // Codex inputTokens already includes cachedInputTokens.
    Some((input, output))
}

fn parse_usage(usage: Option<&Value>) -> Option<NormalizedEvent> {
    let (input, output) = counts(usage)?;
    (input != 0 || output != 0).then_some(NormalizedEvent::TokenUsage { input, output })
}

fn truncate(s: &str, max: usize) -> String {
    if s.chars().count() <= max {
        return s.to_string();
    }
    let mut out: String = s.chars().take(max).collect();
    out.push('…');
    out
}

#[cfg(test)]
mod tests {

    #[test]
    fn item_start_and_completion_share_the_item_id() {
        let started = map_item(
            &json!({"type": "commandExecution", "id": "item-7", "command": "ls"}),
            false,
        );
        assert!(started.iter().any(
            |e| matches!(e, NormalizedEvent::ToolUse { call_id: Some(id), .. } if id == "item-7")
        ));
        let done = map_item(
            &json!({"type": "commandExecution", "id": "item-7", "command": "ls", "status": "completed", "exitCode": 0, "aggregatedOutput": "a"}),
            true,
        );
        assert!(done.iter().any(
            |e| matches!(e, NormalizedEvent::ToolResult { call_id: Some(id), .. } if id == "item-7")
        ));
    }
    use super::*;

    #[test]
    fn approval_policy_per_permission() {
        assert_eq!(approval_policy(PermissionPolicy::Ask), "untrusted");
        assert_eq!(approval_policy(PermissionPolicy::ReadOnly), "never");
        assert_eq!(
            approval_policy(PermissionPolicy::WorkspaceWrite),
            "on-request"
        );
    }

    #[test]
    fn permission_modes_apply_to_new_resumed_and_followup_turns() {
        for (permission, sandbox, wire_type, approval) in [
            (PermissionPolicy::ReadOnly, "read-only", "readOnly", "never"),
            (
                PermissionPolicy::WorkspaceWrite,
                "workspace-write",
                "workspaceWrite",
                "on-request",
            ),
            (
                PermissionPolicy::Ask,
                "workspace-write",
                "workspaceWrite",
                "untrusted",
            ),
            (
                PermissionPolicy::Autonomous,
                "danger-full-access",
                "dangerFullAccess",
                "never",
            ),
        ] {
            let spec = SessionSpec {
                worktree: "/tmp/wt".into(),
                prompt: "go".into(),
                model: None,
                reasoning: None,
                local_model: None,
                permission,
                runtime: crate::SessionRuntime::default(),
                policy: None,
                approver: None,
            };
            for params in [
                thread_start_params(&spec),
                thread_resume_params(&spec, "existing"),
            ] {
                assert_eq!(params["sandbox"], sandbox);
                assert_eq!(params["approvalPolicy"], approval);
            }
            let turn = turn_start_params(&spec, "existing", None);
            assert_eq!(turn["sandboxPolicy"]["type"], wire_type);
            assert_eq!(turn["approvalPolicy"], approval);
            if sandbox == "workspace-write" {
                assert_eq!(turn["sandboxPolicy"]["writableRoots"], json!(["/tmp/wt"]));
                assert_eq!(turn["sandboxPolicy"]["networkAccess"], false);
            }
        }
    }

    #[test]
    fn thread_start_uses_untrusted_for_ask() {
        let spec = SessionSpec {
            worktree: "/tmp/wt".into(),
            prompt: "go".into(),
            model: None,
            reasoning: None,
            local_model: None,
            permission: PermissionPolicy::Ask,
            runtime: crate::SessionRuntime::default(),
            policy: None,
            approver: None,
        };
        assert_eq!(thread_start_params(&spec)["approvalPolicy"], "untrusted");
        let edit = SessionSpec {
            permission: PermissionPolicy::WorkspaceWrite,
            ..spec
        };
        assert_eq!(thread_start_params(&edit)["approvalPolicy"], "on-request");
    }

    #[test]
    fn app_server_applies_effective_mcp_policy() {
        let spec = SessionSpec {
            worktree: "/tmp/wt".into(),
            prompt: "go".into(),
            model: None,
            reasoning: None,
            local_model: None,
            permission: PermissionPolicy::WorkspaceWrite,
            runtime: crate::SessionRuntime::default(),
            policy: Some(crate::AgentPolicyRuntime {
                denied_mcp_servers: vec!["untrusted".into()],
                allowed_tools: vec!["mcp__github__search".into()],
                ..Default::default()
            }),
            approver: None,
        };
        let args = app_server_args(&spec);
        assert_eq!(args[0], "app-server");
        assert!(args
            .iter()
            .any(|arg| arg == "mcp_servers.untrusted.enabled=false"));
        assert!(args
            .iter()
            .any(|arg| arg == "mcp_servers.github.enabled_tools=[\"search\"]"));
    }

    #[test]
    fn resume_and_turn_keep_current_overrides() {
        let spec = SessionSpec {
            worktree: "/tmp/wt".into(),
            prompt: "continue".into(),
            model: Some("gpt-test".into()),
            reasoning: Some("Ultra".into()),
            local_model: None,
            permission: PermissionPolicy::ReadOnly,
            runtime: crate::SessionRuntime::default(),
            policy: None,
            approver: None,
        };
        let resume = thread_resume_params(&spec, "thr_1");
        assert_eq!(resume["threadId"], "thr_1");
        assert_eq!(resume["model"], "gpt-test");
        assert_eq!(resume["sandbox"], "read-only");
        let turn = turn_start_params(&spec, "thr_1", None);
        assert_eq!(turn["effort"], "ultra");
        assert_eq!(turn["input"][0]["text"], "continue");

        let chat = SessionSpec {
            approver: Some(ApprovalResponder::new(|_| panic!()).with_questions(|_| async { None })),
            ..spec
        };
        assert!(app_server_args(&chat)
            .iter()
            .any(|arg| arg == "features.default_mode_request_user_input=true"));
        for context in [None, Some("Earlier request\n")] {
            let turn = turn_start_params(&chat, "thr_1", context);
            let text = turn["input"][0]["text"].as_str().unwrap();
            assert!(text.contains("continue"));
            assert!(text.contains("request_user_input"));
            assert!(text.contains("message_user"));
        }
    }

    #[tokio::test]
    async fn steering_requires_the_matching_app_server_acknowledgement() {
        use crate::SteerResult::*;
        let (out_tx, mut outgoing) = mpsc::channel(8);
        let rpc = Rpc {
            out_tx,
            pending: Arc::default(),
            next_id: Arc::new(AtomicU64::new(1)),
        };
        for (result, expected) in [
            (Ok(json!({"turnId": "active"})), Accepted),
            (Ok(json!({"turnId": "different"})), Unconfirmed),
            (Err("No active turn".to_string()), Rejected),
            (Err(CLOSED.to_string()), Unconfirmed),
        ] {
            let (reply, ack) = oneshot::channel();
            rpc.steer(
                "native",
                "active",
                crate::CodexSteer {
                    instruction: "Also add tests".into(),
                    reply: Some(reply),
                },
            )
            .await;
            let line = outgoing.recv().await.unwrap();
            let request: Value = serde_json::from_str(&line).unwrap();
            assert_eq!(request["method"], "turn/steer");
            assert_eq!(
                request["params"],
                json!({
                    "threadId": "native", "expectedTurnId": "active",
                    "input": [{"type":"text", "text":"Also add tests"}]
                })
            );
            let id = request["id"].as_u64().unwrap();
            rpc.pending
                .lock()
                .await
                .waiting
                .remove(&id)
                .unwrap()
                .send(result)
                .unwrap();
            assert_eq!(ack.await.unwrap(), expected);
        }
    }

    #[tokio::test]
    async fn permission_switch_waits_for_the_turn_policy_on_the_same_thread() {
        for (sandbox, approval, status, accepted) in [
            ("workspaceWrite", "on-request", "inProgress", true),
            ("readOnly", "on-request", "inProgress", cfg!(windows)),
            ("workspaceWrite", "on-request", "failed", false),
            ("workspaceWrite", "never", "inProgress", false),
            ("dangerFullAccess", "on-request", "inProgress", false),
        ] {
            let (out_tx, mut outgoing) = mpsc::channel(8);
            let rpc = Rpc {
                out_tx,
                pending: Arc::default(),
                next_id: Arc::new(AtomicU64::new(1)),
            };
            let (tx, mut rx) = mpsc::channel(8);
            let spec = SessionSpec {
                worktree: "/tmp/wt".into(),
                prompt: "continue".into(),
                model: None,
                reasoning: None,
                local_model: None,
                permission: PermissionPolicy::WorkspaceWrite,
                runtime: crate::SessionRuntime::default(),
                policy: None,
                approver: None,
            };
            let prior = SessionRef {
                agent_session_id: "native".into(),
                require_resume: true,
                fallback_context: None,
            };
            let server = async {
                while let Some(line) = outgoing.recv().await {
                    let request: Value = serde_json::from_str(&line).unwrap();
                    let Some(id) = request["id"].as_u64() else {
                        continue;
                    };
                    let finish = rpc.pending.lock().await.waiting.remove(&id).unwrap();
                    let result = match request["method"].as_str().unwrap() {
                        "initialize" => json!({}),
                        "thread/resume" => json!({
                            "thread": {"id":"native"}, "sandbox":{"type":sandbox},
                            "approvalPolicy": approval,
                        }),
                        "turn/start" => {
                            assert_eq!(request["params"]["threadId"], "native");
                            assert_eq!(
                                request["params"]["sandboxPolicy"],
                                turn_sandbox_policy(&spec)
                            );
                            assert_eq!(request["params"]["approvalPolicy"], "on-request");
                            assert!(rx.is_empty());
                            json!({"turn":{"id":"new-turn","status":status}})
                        }
                        method => panic!("unexpected {method}"),
                    };
                    finish.send(Ok(result)).unwrap();
                }
            };
            let outcome = tokio::select! {
                result = run_turn(&rpc, &spec, Some(&prior), &tx) => result,
                _ = server => panic!("server stopped"),
                _ = tokio::time::sleep(Duration::from_secs(3)) => panic!("no result"),
            };
            assert_eq!(outcome.is_ok(), accepted, "{sandbox} {approval} {status}");
            assert_eq!(
                matches!(rx.try_recv(), Ok(NormalizedEvent::SessionStarted { .. })),
                accepted
            );
        }
    }

    #[tokio::test]
    async fn only_a_failed_native_resume_sends_the_recovery_context() {
        for (fail, strict) in [(false, false), (true, false), (true, true), (false, true)] {
            let (out_tx, mut outgoing) = mpsc::channel(8);
            let rpc = Rpc {
                out_tx,
                pending: Arc::default(),
                next_id: Arc::new(AtomicU64::new(1)),
            };
            let (tx, _rx) = mpsc::channel(8);
            let spec = SessionSpec {
                worktree: "/tmp/wt".into(),
                prompt: "continue".into(),
                model: None,
                reasoning: None,
                local_model: None,
                permission: PermissionPolicy::ReadOnly,
                runtime: crate::SessionRuntime::default(),
                policy: None,
                approver: None,
            };
            let prior = SessionRef {
                agent_session_id: "native".into(),
                require_resume: strict,
                fallback_context: Some("checkpoint\n".into()),
            };
            let server = async {
                while let Some(line) = outgoing.recv().await {
                    let request: Value = serde_json::from_str(&line).unwrap();
                    let Some(id) = request["id"].as_u64() else {
                        continue;
                    };
                    let finish = rpc.pending.lock().await.waiting.remove(&id).unwrap();
                    let result = match request["method"].as_str().unwrap() {
                        "initialize" => Ok(json!({})),
                        "thread/resume" if strict => {
                            let response = if fail {
                                Err("gone".into())
                            } else {
                                Ok(
                                    json!({"thread":{"id":"native"},"sandbox":{"type":"dangerFullAccess"}}),
                                )
                            };
                            finish.send(response).unwrap();
                            return;
                        }
                        "thread/resume" if fail => Err("gone".into()),
                        "thread/resume" => Ok(json!({"thread":{"id":"native"}})),
                        "thread/start" if fail => Ok(json!({"thread":{"id":"fresh"}})),
                        "turn/start" => {
                            assert_eq!(
                                request["params"]["input"][0]["text"],
                                if fail {
                                    "checkpoint\ncontinue"
                                } else {
                                    "continue"
                                }
                            );
                            finish.send(Ok(json!({"turn":{"id":"turn"}}))).unwrap();
                            return;
                        }
                        method => panic!("unexpected {method}"),
                    };
                    finish.send(result).unwrap();
                }
            };
            let (started, ()) = tokio::time::timeout(Duration::from_secs(3), async {
                tokio::join!(run_turn(&rpc, &spec, Some(&prior), &tx), server)
            })
            .await
            .unwrap();
            if strict {
                assert!(started.is_err());
                assert!(_rx.is_empty());
            } else {
                assert_eq!(started.unwrap().0, if fail { "fresh" } else { "native" });
            }
        }
    }

    #[tokio::test]
    async fn captures_public_plan_steps_without_unrelated_fields() {
        let (tx, mut rx) = mpsc::channel(1);
        handle_notification("turn/plan/updated", &json!({
            "params": { "plan": [{"step":"Run tests", "status":"inProgress", "extra":"discard"}] }
        }), &tx, &mut TurnUsage::default()).await;
        let event = rx.try_recv().unwrap();
        assert!(
            matches!(&event, NormalizedEvent::PlanUpdated { steps } if steps[0].step == "Run tests")
        );
        assert!(!serde_json::to_string(&event).unwrap().contains("discard"));
    }

    #[test]
    fn maps_decisions_to_review_decision() {
        assert_eq!(review_decision(ApprovalDecision::Allow), "approved");
        assert_eq!(
            review_decision(ApprovalDecision::AllowForSession),
            "approved_for_session"
        );
        assert_eq!(review_decision(ApprovalDecision::Deny), "denied");
        assert_eq!(review_decision(ApprovalDecision::Abort), "abort");
    }

    #[test]
    fn builds_command_approval_ask() {
        let params = json!({
            "callId": "c1",
            "command": ["bash", "-lc", "rm -rf build"],
            "cwd": "/work",
            "reason": "destructive"
        });
        let ask = approval_ask_for("item/commandExecution/requestApproval", &params).unwrap();
        assert!(matches!(ask.kind, ApprovalKind::Command));
        assert_eq!(ask.command.as_deref().unwrap().len(), 3);
        assert_eq!(ask.cwd.as_deref(), Some("/work"));
        assert_eq!(ask.reason.as_deref(), Some("destructive"));
    }

    #[test]
    fn current_command_schema_keeps_string_command_for_ui() {
        let ask = approval_ask_for(
            "item/commandExecution/requestApproval",
            &json!({ "command": "python3 -c 'print(1)'", "cwd": "/work" }),
        )
        .unwrap();
        assert_eq!(ask.command, Some(vec!["python3 -c 'print(1)'".to_string()]));
    }

    #[test]
    fn current_v2_approval_decisions_use_current_wire_values() {
        let params = json!({ "permissions": { "network": { "enabled": true } } });
        assert_eq!(
            approval_response(
                "item/commandExecution/requestApproval",
                ApprovalDecision::Allow,
                &params
            ),
            json!({ "decision": "accept" })
        );
        assert_eq!(
            approval_response(
                "item/fileChange/requestApproval",
                ApprovalDecision::Deny,
                &params
            ),
            json!({ "decision": "decline" })
        );
        assert_eq!(
            approval_response("execCommandApproval", ApprovalDecision::Allow, &params),
            json!({ "decision": "approved" })
        );
        assert_eq!(
            approval_response(
                "item/permissions/requestApproval",
                ApprovalDecision::Allow,
                &params
            ),
            json!({
                "permissions": { "network": { "enabled": true } },
                "scope": "turn"
            })
        );
    }

    #[test]
    fn non_approval_request_is_ignored() {
        assert!(approval_ask_for("item/tool/call", &json!({})).is_none());
    }

    #[tokio::test]
    async fn user_input_request_is_surfaced_with_options() {
        let (out_tx, mut out_rx) = mpsc::channel(2);
        let (events_tx, mut events_rx) = mpsc::channel(2);
        let release = Arc::new(Notify::new());
        let ready = release.clone();
        let approver =
            ApprovalResponder::new(|_| panic!("not an approval")).with_questions(move |qs| {
                assert_eq!(qs[0].options.as_ref().unwrap()[0].label, "Yes");
                let ready = ready.clone();
                async move {
                    ready.notified().await;
                    Some([(qs[0].id.clone(), vec!["No".into()])].into())
                }
            });
        let mut tasks = QuestionTasks::default();
        handle_server_request(
            "item/tool/requestUserInput",
            &json!({
                "id": 7,
                "params": {
                    "questions": [{
                        "id": "scope",
                        "header": "Scope",
                        "question": "Include docs?",
                        "options": [{"label":"Yes"}, {"label":"No"}]
                    }]
                }
            }),
            &approver,
            &out_tx,
            &events_tx,
            &mut tasks,
        )
        .await;

        tokio::task::yield_now().await;
        assert!(out_rx.try_recv().is_err());
        release.notify_one();
        assert!(matches!(
            events_rx.recv().await,
            Some(NormalizedEvent::ToolUse { call_id: None, name, input })
                if name == "request_user_input" && input["questions"][0]["id"] == "scope"
        ));
        let response: Value = serde_json::from_str(&out_rx.recv().await.unwrap()).unwrap();
        assert_eq!(
            response,
            json!({ "id": 7, "result": { "answers": {"scope":{"answers":["No"]}} } })
        );
    }

    #[tokio::test]
    async fn connector_approval_answers_the_pending_request() {
        let (out_tx, mut out_rx) = mpsc::channel(2);
        let (events_tx, mut events_rx) = mpsc::channel(2);
        let approver = ApprovalResponder::new(|ask| {
            assert_eq!(ask.tool_name, "app_connector");
            assert_eq!(ask.reason.as_deref(), Some("Let Dropbox upload this file?"));
            Box::pin(async { ApprovalDecision::Allow })
        });
        handle_server_request(
            "item/tool/requestUserInput",
            &json!({
                "id": 8,
                "params": {
                    "questions": [{
                        "id": "approval",
                        "header": "Approve",
                        "question": "Let Dropbox upload this file?",
                        "options": [
                            { "label": "Accept", "description": "Upload" },
                            { "label": "Decline", "description": "Do not upload" },
                            { "label": "Cancel", "description": "Stop" }
                        ]
                    }]
                }
            }),
            &approver,
            &out_tx,
            &events_tx,
            &mut QuestionTasks::default(),
        )
        .await;

        let response: Value = serde_json::from_str(&out_rx.recv().await.unwrap()).unwrap();
        assert_eq!(
            response,
            json!({ "id": 8, "result": { "answers": {
                "approval": { "answers": ["Accept"] }
            } } })
        );
        assert!(events_rx.try_recv().is_err());
    }

    #[tokio::test]
    async fn mcp_elicitation_is_surfaced_and_safely_cancelled() {
        let mut tasks = QuestionTasks::default();
        let (out_tx, mut out_rx) = mpsc::channel(2);
        let (events_tx, mut events_rx) = mpsc::channel(2);
        let approver = ApprovalResponder::new(|_| Box::pin(async { ApprovalDecision::Deny }));
        handle_server_request(
            "mcpServer/elicitation/request",
            &json!({ "id": 9, "params": { "serverName": "crm", "mode": "url", "url": "https://example.test" } }),
            &approver,
            &out_tx,
            &events_tx,
            &mut tasks,
        )
        .await;
        assert!(matches!(
            events_rx.recv().await,
            Some(NormalizedEvent::ToolUse { name, .. }) if name == "mcp_elicitation"
        ));
        let response: Value = serde_json::from_str(&out_rx.recv().await.unwrap()).unwrap();
        assert_eq!(
            response,
            json!({ "id": 9, "result": { "action": "cancel" } })
        );
    }

    #[tokio::test]
    async fn unknown_server_request_fails_closed() {
        let (out_tx, mut out_rx) = mpsc::channel(2);
        let (events_tx, _events_rx) = mpsc::channel(2);
        let approver = ApprovalResponder::new(|_| Box::pin(async { ApprovalDecision::Deny }));
        handle_server_request(
            "account/chatgptAuthTokens/refresh",
            &json!({ "id": 10, "params": {} }),
            &approver,
            &out_tx,
            &events_tx,
            &mut QuestionTasks::default(),
        )
        .await;
        let response: Value = serde_json::from_str(&out_rx.recv().await.unwrap()).unwrap();
        assert_eq!(response["error"]["code"], -32601);
        assert!(response.get("result").is_none());
    }

    #[test]
    fn terminal_answer_requires_an_explicit_final_phase() {
        for phase in ["commentary", "partial_answer", "final_answer"] {
            let events = map_item(
                &json!({"type":"agentMessage","phase":phase,"text":"Answer"}),
                true,
            );
            assert_eq!(
                events
                    .iter()
                    .any(|e| matches!(e, NormalizedEvent::AnswerFinished)),
                phase == "final_answer"
            );
        }
    }

    #[test]
    fn maps_agent_message_item() {
        let item = json!({ "type": "agentMessage", "id": "i1", "text": "Done." });
        let events = map_item(&item, true);
        assert!(matches!(&events[0], NormalizedEvent::AssistantText { text } if text == "Done."));
    }

    #[test]
    fn message_questions_accept_options_and_free_text_only_on_completion() {
        let item = json!({
            "type":"agentMessage", "id":"ask", "delivery":"async", "text":"",
            "questions":[
                {"title":"Which?", "options":["API", " UI ", "UI", ""]},
                {"title":"Anything else?", "options":null}
            ]
        });
        assert!(map_item(&item, false).is_empty());
        let events = map_item(&item, true);
        let [NormalizedEvent::AsyncQuestions { item_id, questions }] = &events[..] else {
            panic!("expected one form");
        };
        assert_eq!(item_id, "ask");
        assert_eq!(questions.len(), 2);
        assert_ne!(questions[0].id, questions[1].id);
        let choices = questions[0].options.as_ref().unwrap();
        assert_eq!(choices.len(), 2);
        assert_eq!(choices[1].label, "UI");
        assert!(questions[1].options.is_none());
        let text = json!({"type":"agentMessage","id":"info","text":"Ready?", "questions":null});
        assert!(matches!(
            &map_item(&text, true)[..],
            [NormalizedEvent::AssistantText { .. }]
        ));
    }

    #[tokio::test]
    async fn maps_agent_message_delta_notification() {
        let (tx, mut rx) = mpsc::channel(2);
        let status = handle_notification(
            "item/agentMessage/delta",
            &json!({
                "params": {
                    "threadId": "t1",
                    "turnId": "turn1",
                    "itemId": "i1",
                    "delta": "Smooth"
                }
            }),
            &tx,
            &mut TurnUsage::default(),
        )
        .await;
        assert!(status.is_none());
        assert!(matches!(
            rx.recv().await,
            Some(NormalizedEvent::AssistantTextDelta { delta }) if delta == "Smooth"
        ));
    }

    #[test]
    fn a_failed_turn_is_read_by_its_text_and_then_by_its_code() {
        let read = |error: Value| turn_failure(&error).expect("a failure has an event");
        assert!(matches!(
            read(json!({
                "message": "Your access token could not be refreshed because your refresh token was revoked. Please log out and sign in again.",
                "codexErrorInfo": "unauthorized"
            })),
            NormalizedEvent::AccountRejected { reason: AccountProblemKind::SignIn, message }
                if message.contains("was revoked")
        ));
        // A text of a later version is still understood by the code.
        assert!(matches!(
            read(
                json!({ "message": "Session ended by the server", "codexErrorInfo": "unauthorized" })
            ),
            NormalizedEvent::AccountRejected {
                reason: AccountProblemKind::SignIn,
                ..
            }
        ));
        assert!(matches!(
            read(json!({
                "message": "The server refused the request",
                "codexErrorInfo": { "responseStreamConnectionFailed": { "httpStatusCode": 401 } }
            })),
            NormalizedEvent::AccountRejected { .. }
        ));
        assert!(matches!(
            read(
                json!({ "message": "Your workspace is out of credits", "codexErrorInfo": "usageLimitExceeded" })
            ),
            NormalizedEvent::UsageLimitReached { reset_at: None }
        ));
        for (code, passes) in [
            (json!("cyberPolicy"), false),
            (json!("contextWindowExceeded"), false),
            (
                json!({ "httpConnectionFailed": { "httpStatusCode": 404 } }),
                false,
            ),
            (Value::Null, false),
            (json!("serverOverloaded"), true),
            (
                json!({ "httpConnectionFailed": { "httpStatusCode": 500 } }),
                true,
            ),
            (
                json!({ "responseStreamDisconnected": { "httpStatusCode": null } }),
                true,
            ),
        ] {
            let event =
                read(json!({ "message": "Something else went wrong", "codexErrorInfo": code }));
            assert!(
                matches!(event, NormalizedEvent::Error { retryable, .. } if retryable == passes),
                "{code}"
            );
        }
        assert!(turn_failure(&json!({ "message": " " })).is_none());
    }

    #[test]
    fn cached_input_is_not_added_to_codex_token_total() {
        let usage = json!({ "inputTokens": 100, "cachedInputTokens": 25, "outputTokens": 40 });
        assert!(matches!(
            parse_usage(Some(&usage)),
            Some(NormalizedEvent::TokenUsage {
                input: 100,
                output: 40,
            })
        ));
    }

    #[tokio::test]
    async fn resumed_turn_counts_only_new_usage_once() {
        let report = |thread, turn, input, output| {
            json!({
                "threadId":thread,"turnId":turn,"tokenUsage":{
                    "total":{"inputTokens":input,"outputTokens":output},
                    "last":{"inputTokens":42,"cachedInputTokens":12,"outputTokens":7,"reasoningOutputTokens":2}
                }
            })
        };
        let (tx, mut rx) = mpsc::channel(16);
        let mut usage = TurnUsage::default();
        let update = "thread/tokenUsage/updated";
        for (method, params) in [
            (update, report("chat", "old", 42, 7)),
            (
                "turn/started",
                json!({"threadId":"chat","turn":{"id":"new"}}),
            ),
            (update, report("chat", "old", 42, 7)),
            (update, report("other", "new", 120, 15)),
            (update, report("chat", "new", 84, 14)),
            (update, report("chat", "new", 84, 14)),
            (update, report("chat", "new", 42, 7)),
            (update, report("chat", "new", 126, 21)),
            (
                "turn/completed",
                json!({"turn":{"status":"completed","usage":{"inputTokens":84,"outputTokens":14}}}),
            ),
            (update, report("chat", "new", 168, 28)),
        ] {
            handle_notification(method, &json!({"params":params}), &tx, &mut usage).await;
        }
        for _ in 0..2 {
            assert!(matches!(
                rx.try_recv(),
                Ok(NormalizedEvent::TokenUsage {
                    input: 42,
                    output: 7
                })
            ));
        }
        assert!(rx.try_recv().is_err());
        handle_notification(
            "turn/completed",
            &json!({"turn":{"usage":{"input_tokens":11,"output_tokens":5}}}),
            &tx,
            &mut TurnUsage::default(),
        )
        .await;
        assert!(matches!(
            rx.try_recv(),
            Ok(NormalizedEvent::TokenUsage {
                input: 11,
                output: 5
            })
        ));
    }

    #[test]
    fn maps_command_lifecycle() {
        let started = map_item(
            &json!({ "type": "commandExecution", "id": "i", "command": "cargo test", "status": "inProgress" }),
            false,
        );
        assert!(matches!(&started[0], NormalizedEvent::ToolUse { name, .. } if name == "Command"));
        let done = map_item(
            &json!({ "type": "commandExecution", "id": "i", "command": "cargo test", "aggregatedOutput": "ok\n", "exitCode": 0, "status": "completed" }),
            true,
        );
        assert!(matches!(
            &done[0],
            NormalizedEvent::ToolResult { ok: true, .. }
        ));
    }

    #[test]
    fn mcp_null_error_is_success_and_failures_stay_visible() {
        let mut item = json!({
            "type":"mcpToolCall", "id":"a", "status":"completed", "error":null,
            "server":"codex_apps", "tool":"plugin_management.get_app_permissions",
            "result":{"structuredContent":{"status":"not_installed"},"isError":false}
        });
        assert!(matches!(&map_item(&item,true)[0],
            NormalizedEvent::ToolResult{ok:true,summary,..} if summary == "not_installed"));
        item["result"]["isError"] = json!(true);
        assert!(matches!(
            &map_item(&item, true)[0],
            NormalizedEvent::ToolResult { ok: false, .. }
        ));
        item["result"] = Value::Null;
        item["error"] = json!({"message":"Access denied"});
        assert!(matches!(&map_item(&item,true)[0],
            NormalizedEvent::ToolResult{ok:false,summary,..} if summary == "Access denied"));
        item["error"] = Value::Null;
        item["status"] = json!("failed");
        assert!(matches!(
            &map_item(&item, true)[0],
            NormalizedEvent::ToolResult { ok: false, .. }
        ));
    }

    #[test]
    fn activity_only_reported_at_completion() {
        for kind in [
            "subAgentActivity",
            "contextCompaction",
            "enteredReviewMode",
            "exitedReviewMode",
        ] {
            let item =
                json!({"type":kind,"kind":"started","agentPath":"demo","review":"private review"});
            assert!(map_item(&item, false).is_empty());
            assert!(
                matches!(&map_item(&item,true)[..],[NormalizedEvent::ProviderActivity{activity,detail}]
                if (activity==kind && detail.is_empty()) || (activity=="agent.started" && detail=="demo"))
            );
        }
    }

    #[test]
    fn app_server_patch_kinds() {
        let events = map_item(
            &json!({"type":"fileChange", "status":"completed",
            "changes":[{"path":"new","kind":{"type":"add"}},{"path":"old","kind":{"type":"delete"}}]}),
            true,
        );
        assert!(matches!(
            events[0],
            NormalizedEvent::FileChanged {
                change: ChangeKind::Created,
                ..
            }
        ));
        assert!(matches!(
            events[1],
            NormalizedEvent::FileChanged {
                change: ChangeKind::Deleted,
                ..
            }
        ));
    }

    #[test]
    fn maps_rich_tool_items() {
        let web = map_item(
            &json!({ "type": "webSearch", "id": "w", "query": "current docs" }),
            false,
        );
        assert!(matches!(&web[0], NormalizedEvent::ToolUse { name, .. } if name == "Web search"));

        let dynamic = map_item(
            &json!({
                "type": "dynamicToolCall", "id": "d", "namespace": "browser",
                "tool": "navigate", "arguments": { "url": "https://example.test" },
                "status": "inProgress"
            }),
            false,
        );
        assert!(
            matches!(&dynamic[0], NormalizedEvent::ToolUse { name, .. } if name == "browser/navigate")
        );

        let image = map_item(
            &json!({
                "type": "imageGeneration", "id": "i", "status": "completed",
                "result": "done", "savedPath": "/tmp/image.png"
            }),
            true,
        );
        assert!(
            matches!(&image[0], NormalizedEvent::ToolResult { call_id: Some(id), ok: true, summary } if id == "i" && summary.contains("image.png"))
        );
    }
    #[tokio::test]
    async fn quota_traffic_does_not_hide_a_stalled_turn() {
        let (stdout, mut peer) = tokio::io::duplex(512);
        peer.write_all(b"{\"id\":1,\"result\":{}}\n{\"method\":\"account/rateLimits/updated\",\"params\":{\"5h\":{\"usedPercent\":13}}}\n").await.unwrap();
        drop(peer);
        let (events_tx, mut events_rx) = mpsc::channel(8);
        let (out_tx, _out_rx) = mpsc::channel(8);
        let (terminal_tx, _terminal_rx) = oneshot::channel();
        let signals = Arc::new(Signals::default());
        reader(
            stdout,
            Arc::default(),
            events_tx,
            out_tx,
            ApprovalResponder::new(|_| Box::pin(async { ApprovalDecision::Deny })),
            terminal_tx,
            signals.clone(),
        )
        .await;
        assert!(matches!(
            events_rx.recv().await,
            Some(NormalizedEvent::QuotaReport { .. })
        ));
        assert!(
            tokio::time::timeout(Duration::from_millis(50), signals.quota.notified())
                .await
                .is_ok()
        );
        assert!(
            tokio::time::timeout(Duration::from_millis(10), signals.alive.notified())
                .await
                .is_err()
        );
    }

    #[tokio::test]
    async fn disconnect_releases_pending_requests_and_never_reports_success() {
        let (stdout, peer) = tokio::io::duplex(128);
        let pending: PendingResponses = Arc::new(Mutex::new(ResponseState::default()));
        let (response_tx, response_rx) = oneshot::channel();
        pending.lock().await.waiting.insert(1, response_tx);
        let (events_tx, mut events_rx) = mpsc::channel(8);
        let (out_tx, _out_rx) = mpsc::channel(8);
        let (terminal_tx, terminal_rx) = oneshot::channel();
        drop(peer);
        reader(
            stdout,
            pending.clone(),
            events_tx,
            out_tx.clone(),
            ApprovalResponder::new(|_| Box::pin(async { ApprovalDecision::Deny })),
            terminal_tx,
            Arc::default(),
        )
        .await;
        assert_eq!(response_rx.await.unwrap(), Err(CLOSED.to_string()));
        assert_eq!(terminal_rx.await.unwrap(), SessionStatus::Failed);
        assert!(
            events_rx.recv().await.is_none(),
            "startup caller owns the error"
        );
        let rpc = Rpc {
            out_tx,
            pending,
            next_id: Arc::new(AtomicU64::new(2)),
        };
        assert!(tokio::time::timeout(
            Duration::from_millis(100),
            rpc.request("account/rateLimits/read", json!({}))
        )
        .await
        .unwrap()
        .is_err());
    }

    #[tokio::test]
    async fn explicit_completion_is_not_downgraded_when_transport_closes() {
        let (stdout, mut peer) = tokio::io::duplex(256);
        peer.write_all(
            b"{\"method\":\"turn/completed\",\"params\":{\"turn\":{\"status\":\"completed\"}}}\n",
        )
        .await
        .unwrap();
        drop(peer);
        let (events_tx, mut events_rx) = mpsc::channel(8);
        let (out_tx, _out_rx) = mpsc::channel(8);
        let (terminal_tx, terminal_rx) = oneshot::channel();
        reader(
            stdout,
            Arc::new(Mutex::new(ResponseState::default())),
            events_tx,
            out_tx,
            ApprovalResponder::new(|_| Box::pin(async { ApprovalDecision::Deny })),
            terminal_tx,
            Arc::default(),
        )
        .await;
        assert_eq!(terminal_rx.await.unwrap(), SessionStatus::Completed);
        while let Some(event) = events_rx.recv().await {
            assert!(!matches!(event, NormalizedEvent::Error { .. }));
        }
    }
    #[tokio::test]
    async fn disconnect_during_output_emits_one_recoverable_error() {
        let (stdout, peer) = tokio::io::duplex(128);
        drop(peer);
        let (events_tx, mut events_rx) = mpsc::channel(8);
        let (out_tx, _out_rx) = mpsc::channel(8);
        let (terminal_tx, terminal_rx) = oneshot::channel();
        reader(
            stdout,
            Arc::new(Mutex::new(ResponseState::default())),
            events_tx,
            out_tx,
            ApprovalResponder::new(|_| Box::pin(async { ApprovalDecision::Deny })),
            terminal_tx,
            Arc::default(),
        )
        .await;
        assert_eq!(terminal_rx.await.unwrap(), SessionStatus::Failed);
        assert!(matches!(
            events_rx.recv().await,
            Some(NormalizedEvent::Error {
                retryable: true,
                ..
            })
        ));
        assert!(events_rx.recv().await.is_none());
    }
}
