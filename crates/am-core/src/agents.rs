use std::sync::Arc;

use am_agents::{AgentAdapter, ClaudeAdapter, CodexAdapter};
use am_proto::AgentKind;

/// Registry of available agent adapters. New providers are registered here.
pub struct AgentRegistry {
    api: Arc<dyn AgentAdapter>,
    claude: Arc<dyn AgentAdapter>,
    codex: Arc<dyn AgentAdapter>,
}

impl AgentRegistry {
    pub fn new() -> Self {
        Self {
            api: Arc::new(crate::api_agent::ApiAgent),
            claude: Arc::new(ClaudeAdapter::new()),
            codex: Arc::new(CodexAdapter::new()),
        }
    }

    /// Resolve the adapter for an agent kind, if one is implemented.
    pub fn get(&self, kind: AgentKind) -> Option<Arc<dyn AgentAdapter>> {
        match kind {
            AgentKind::ModelApi => Some(self.api.clone()),
            AgentKind::ClaudeCode => Some(self.claude.clone()),
            AgentKind::Codex => Some(self.codex.clone()),
            _ => None,
        }
    }

    /// Discoverable CLIs. API profiles are explicitly added, never auto-discovered.
    pub fn implemented(&self) -> Vec<Arc<dyn AgentAdapter>> {
        vec![self.claude.clone(), self.codex.clone()]
    }
}

impl Default for AgentRegistry {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
pub(crate) mod testing {
    use std::collections::{HashMap, VecDeque};
    use std::sync::Mutex;

    use am_agents::{
        AccountLimits, AgentError, AgentInstallStatus, NormalizedEvent, PermissionPolicy,
        SessionControl, SessionHandle, SessionRef, SessionSpec, SessionStatus,
    };
    use am_proto::{AgentThread, NewAgentThread, TaskStatus};
    use async_trait::async_trait;

    use super::*;
    use crate::CoreError;

    type LimitsAnswer = Result<AccountLimits, NormalizedEvent>;

    #[derive(Clone, Debug)]
    pub(crate) struct StartedRun {
        pub permission: PermissionPolicy,
        pub account_id: Option<String>,
        pub model: Option<String>,
        pub prompt: String,
    }

    /// Plays prepared runs instead of starting a provider CLI. A run nobody
    /// prepared completes at once.
    pub(crate) struct ScriptedAgent {
        kind: AgentKind,
        script: Mutex<VecDeque<Vec<NormalizedEvent>>>,
        start_errors: Mutex<VecDeque<String>>,
        started: Mutex<Vec<StartedRun>>,
        limits: Mutex<HashMap<String, LimitsAnswer>>,
        questions: Mutex<Vec<String>>,
    }

    impl ScriptedAgent {
        pub(crate) fn new(kind: AgentKind) -> Arc<Self> {
            Arc::new(Self {
                kind,
                script: Mutex::default(),
                start_errors: Mutex::default(),
                started: Mutex::default(),
                limits: Mutex::default(),
                questions: Mutex::default(),
            })
        }

        fn next_run(&self, mut events: Vec<NormalizedEvent>, status: SessionStatus) {
            events.push(NormalizedEvent::SessionEnded { status });
            self.script.lock().unwrap().push_back(events);
        }

        /// The next run emits `events` and then fails.
        pub(crate) fn next_run_fails_with(&self, events: Vec<NormalizedEvent>) {
            self.next_run(events, SessionStatus::Failed);
        }

        /// The next run does not even start.
        pub(crate) fn next_run_fails_to_start(&self, message: &str) {
            let mut errors = self.start_errors.lock().unwrap();
            errors.push_back(message.to_string());
        }

        /// The next run emits `events` and completes.
        pub(crate) fn next_run_reports(&self, events: Vec<NormalizedEvent>) {
            self.next_run(events, SessionStatus::Completed);
        }

        pub(crate) fn next_run_waits(&self, session_id: &str) {
            self.script
                .lock()
                .unwrap()
                .push_back(vec![NormalizedEvent::SessionStarted {
                    session_id: session_id.into(),
                }]);
        }

        /// What the provider says when it is asked for the limits of an account.
        pub(crate) fn answers_limits(&self, account_id: &str, answer: LimitsAnswer) {
            let mut limits = self.limits.lock().unwrap();
            limits.insert(account_id.to_string(), answer);
        }

        /// The accounts whose limits were asked for since the last call.
        pub(crate) fn questions(&self) -> Vec<String> {
            std::mem::take(&mut *self.questions.lock().unwrap())
        }

        pub(crate) fn started(&self) -> Vec<StartedRun> {
            self.started.lock().unwrap().clone()
        }
    }

    #[async_trait]
    impl AgentAdapter for ScriptedAgent {
        fn kind(&self) -> AgentKind {
            self.kind
        }

        async fn detect(&self) -> AgentInstallStatus {
            AgentInstallStatus {
                kind: self.kind,
                installed: true,
                authenticated: true,
                version: None,
                binary_path: None,
            }
        }

        async fn start(&self, spec: SessionSpec) -> Result<SessionHandle, AgentError> {
            if let Some(message) = self.start_errors.lock().unwrap().pop_front() {
                return Err(AgentError::Other(message));
            }
            self.started.lock().unwrap().push(StartedRun {
                permission: spec.permission,
                account_id: spec.policy.and_then(|policy| policy.provider_account_id),
                model: spec.model,
                prompt: spec.prompt,
            });
            let events = self.script.lock().unwrap().pop_front().unwrap_or_else(|| {
                vec![NormalizedEvent::SessionEnded {
                    status: SessionStatus::Completed,
                }]
            });
            let waits = !matches!(events.last(), Some(NormalizedEvent::SessionEnded { .. }));
            let (sender, receiver) = tokio::sync::mpsc::channel(events.len());
            for event in events {
                sender.try_send(event).unwrap();
            }
            let (cancel, stopped) = tokio::sync::oneshot::channel();
            if waits {
                tokio::spawn(async move {
                    let _ = stopped.await;
                    let _ = sender
                        .send(NormalizedEvent::SessionEnded {
                            status: SessionStatus::Interrupted,
                        })
                        .await;
                });
            }
            Ok(SessionHandle {
                events: receiver,
                control: SessionControl::new(cancel),
            })
        }

        async fn resume(
            &self,
            _prior: SessionRef,
            spec: SessionSpec,
        ) -> Result<SessionHandle, AgentError> {
            self.start(spec).await
        }

        async fn account_limits(&self, env: &[(String, String)]) -> Option<LimitsAnswer> {
            let limits = self.limits.lock().unwrap();
            let (id, answer) = limits
                .iter()
                .find(|(id, _)| env.iter().any(|(_, value)| value.contains(id.as_str())))?;
            self.questions.lock().unwrap().push(id.clone());
            Some(answer.clone())
        }
    }

    impl AgentRegistry {
        pub(crate) fn scripted(codex: Arc<ScriptedAgent>, claude: Arc<ScriptedAgent>) -> Self {
            Self {
                claude,
                codex,
                api: Arc::new(crate::api_agent::ApiAgent),
            }
        }
    }

    /// Accounts that are all signed in, with providers that play prepared runs.
    /// Nothing here starts a CLI or reads the sign-in of this computer.
    pub(crate) struct Pool {
        pub core: crate::AppCore,
        pub accounts: Vec<am_proto::ProviderAccount>,
        pub codex: Arc<ScriptedAgent>,
        pub claude: Arc<ScriptedAgent>,
    }

    impl Pool {
        pub(crate) async fn new(accounts: &[(&str, AgentKind)]) -> Self {
            let codex = ScriptedAgent::new(AgentKind::Codex);
            let claude = ScriptedAgent::new(AgentKind::ClaudeCode);
            let mut core = crate::test_core().await;
            core.agents = Arc::new(AgentRegistry::scripted(codex.clone(), claude.clone()));
            core.data_dir =
                std::env::temp_dir().join(format!("octoai-infinite-pool-{}", am_proto::new_id()));
            let accounts: Vec<_> = accounts
                .iter()
                .map(|(label, agent)| am_proto::ProviderAccount {
                    id: format!("test-{}", am_proto::new_id()),
                    label: (*label).into(),
                    agent: *agent,
                    enabled: true,
                    use_credits: false,
                    auth_mode: if *agent == AgentKind::ModelApi {
                        am_proto::ProviderAccountAuthMode::ApiKey
                    } else {
                        am_proto::ProviderAccountAuthMode::IsolatedCli
                    },
                })
                .collect();
            core.set_limit_policy(am_proto::LimitPolicy {
                accounts: accounts.clone(),
                dismissed_system_accounts: vec![AgentKind::Codex, AgentKind::ClaudeCode],
                agent_profiles: vec![am_proto::AgentTargetProfile {
                    agent: AgentKind::ClaudeCode,
                    model: Some("claude-profile".into()),
                    reasoning: Some("high".into()),
                }],
                ..Default::default()
            })
            .await
            .unwrap();
            let pool = Self {
                core,
                accounts,
                codex,
                claude,
            };
            for index in 0..pool.accounts.len() {
                pool.sign_in(index, "first");
            }
            pool
        }

        pub(crate) fn sign_in(&self, index: usize, content: &str) {
            let account = &self.accounts[index];
            if account.agent == AgentKind::ModelApi {
                return;
            }
            let home = self.core.account_home(account).unwrap().unwrap();
            std::fs::create_dir_all(&home).unwrap();
            for file in ["auth.json", ".credentials.json"] {
                std::fs::write(home.join(file), content).unwrap();
            }
            self.core.answer_account_probe(account, true);
        }

        pub(crate) async fn status(&self, index: usize) -> am_proto::ProviderAccountStatus {
            let id = &self.accounts[index].id;
            let statuses = self.core.provider_account_statuses().await.unwrap();
            statuses.into_iter().find(|s| s.account.id == *id).unwrap()
        }

        pub(crate) async fn chat(&self) -> AgentThread {
            let mut thread = self
                .core
                .create_agent_thread(NewAgentThread {
                    title: "Account pool".into(),
                    ..Default::default()
                })
                .await
                .unwrap();
            thread.preferred_agent = Some(AgentKind::Codex);
            thread.active_agent = Some(AgentKind::Codex);
            thread.model = Some("chosen-by-the-user".into());
            thread.reasoning = Some("xhigh".into());
            am_db::repos::agent_thread::save(&self.core.db.pool, &thread)
                .await
                .unwrap()
        }

        pub(crate) async fn send(
            &self,
            thread: &AgentThread,
            message: Option<&str>,
        ) -> Result<(), CoreError> {
            let agent = thread.active_agent.unwrap();
            self.core
                .run_agent_thread(
                    &thread.id,
                    agent,
                    PermissionPolicy::ReadOnly,
                    message.map(str::to_string),
                )
                .await
                .map(|_| ())
        }

        pub(crate) async fn settled(
            &self,
            thread: &AgentThread,
            status: TaskStatus,
        ) -> AgentThread {
            for _ in 0..500 {
                // The provider can be gone while the consumer is still
                // persisting the error, queue and handoff under the launch lock.
                if !self.core.sessions.is_active(&thread.id).await {
                    let _finished = self.core.sessions.lock_start(&thread.id).await;
                    let saved = self.core.get_agent_thread(&thread.id).await.unwrap();
                    if let Some(saved) = saved.filter(|saved| saved.status == status) {
                        return saved;
                    }
                }
                tokio::time::sleep(std::time::Duration::from_millis(10)).await;
            }
            panic!("the chat never became {status:?}");
        }

        /// The notices of this kind, oldest first. The first one may still be
        /// on its way when the chat has already settled.
        pub(crate) async fn activity(
            &self,
            thread: &AgentThread,
            kind: &str,
        ) -> Vec<serde_json::Value> {
            for _ in 0..500 {
                let mut events = self
                    .core
                    .list_thread_activity(&thread.id, 100)
                    .await
                    .unwrap();
                events.retain(|event| event.kind == kind);
                if !events.is_empty() {
                    return events
                        .into_iter()
                        .rev()
                        .map(|event| event.payload)
                        .collect();
                }
                tokio::time::sleep(std::time::Duration::from_millis(10)).await;
            }
            panic!("no {kind} was reported");
        }
    }

    impl Drop for Pool {
        fn drop(&mut self) {
            let _ = std::fs::remove_dir_all(&self.core.data_dir);
        }
    }
}
