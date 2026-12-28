use std::collections::HashMap;

use am_agents::SessionControl;
use tokio::sync::{Mutex, Notify};

use crate::admission::{AdmissionController, AdmissionPermit};

/// A held session slot; dropping it frees the slot for the next waiter.
pub type SessionPermit = AdmissionPermit;

/// Tracks running sessions and caps concurrency. One active session per task.
///
/// Concurrency is bounded by a resizable [`AdmissionController`]: the
/// resource-aware effective cap is applied via [`SessionManager::resize`], so
/// capacity follows memory pressure instead of being fixed at startup.
/// Interactive starts use [`SessionManager::try_acquire`] (crisp error at
/// capacity); background work (scheduler, plan driver) uses
/// [`SessionManager::acquire_queued`] and waits fairly instead of racing
/// retryable errors. Stopping or app shutdown cancels controls, whose drivers
/// kill the process group — so we never leak processes or oversubscribe
/// CPU/RAM.
pub struct SessionManager {
    active: Mutex<HashMap<String, ActiveSession>>,
    launches: std::sync::Mutex<HashMap<String, std::sync::Weak<Mutex<()>>>>,
    admission: AdmissionController,
    inactive: Notify,
    shutting_down: std::sync::atomic::AtomicBool,
}

struct ActiveSession {
    control: SessionControl,
    cancelled: bool,
    change: Option<PermissionChange>,
}

struct PermissionChange {
    permission: am_agents::PermissionPolicy,
    confirmed: tokio::sync::oneshot::Sender<()>,
}

impl SessionManager {
    pub fn new(max_concurrent: usize) -> Self {
        Self {
            active: Mutex::new(HashMap::new()),
            launches: std::sync::Mutex::new(HashMap::new()),
            admission: AdmissionController::new(max_concurrent),
            inactive: Notify::new(),
            shutting_down: false.into(),
        }
    }

    /// Serialize only the startup of the same task. Different tasks can still
    /// initialize concurrently; weak entries do not retain finished task IDs.
    pub async fn lock_start(&self, task_id: &str) -> tokio::sync::OwnedMutexGuard<()> {
        let lock = {
            let mut launches = self.launches.lock().unwrap_or_else(|err| err.into_inner());
            launches.retain(|_, lock| lock.strong_count() > 0);
            if let Some(lock) = launches.get(task_id).and_then(std::sync::Weak::upgrade) {
                lock
            } else {
                let lock = std::sync::Arc::new(Mutex::new(()));
                launches.insert(task_id.to_string(), std::sync::Arc::downgrade(&lock));
                lock
            }
        };
        lock.lock_owned().await
    }

    pub async fn is_active(&self, task_id: &str) -> bool {
        self.active.lock().await.contains_key(task_id)
    }

    /// Acquire a concurrency slot now, or `Err` if at capacity. `scope` is the
    /// project id when known, so per-project caps apply.
    #[allow(clippy::result_unit_err)]
    pub fn try_acquire(&self, scope: Option<&str>) -> Result<SessionPermit, ()> {
        self.admission.try_acquire(scope).ok_or(())
    }

    /// Wait for a concurrency slot (FIFO, scope-fair). Cancel-safe.
    pub async fn acquire_queued(&self, scope: Option<&str>) -> SessionPermit {
        self.admission.acquire_queued(scope).await
    }

    /// Apply a new effective capacity. Growing admits queued waiters
    /// immediately; shrinking lets running sessions drain naturally.
    pub fn resize(&self, capacity: usize) {
        self.admission.resize(capacity);
    }

    /// Cap concurrent sessions for one project (`None` removes the cap).
    pub fn set_project_cap(&self, project_id: &str, cap: Option<usize>) {
        self.admission.set_scope_cap(project_id, cap);
    }

    pub fn capacity(&self) -> usize {
        self.admission.capacity()
    }

    pub fn queue_len(&self) -> usize {
        self.admission.queue_len()
    }

    pub async fn active_count(&self) -> usize {
        self.active.lock().await.len()
    }

    pub async fn register(&self, task_id: &str, control: SessionControl) {
        self.active.lock().await.insert(
            task_id.to_string(),
            ActiveSession {
                control,
                cancelled: false,
                change: None,
            },
        );
    }

    // The caller pins the turn under lock_start. Interrupt only its provider
    // process. Keep the task, capacity permit and queue until the next process
    // has either confirmed its start or failed.
    pub(crate) async fn change_permission(
        &self,
        id: &str,
        permission: am_agents::PermissionPolicy,
    ) -> Option<tokio::sync::oneshot::Receiver<()>> {
        let mut active = self.active.lock().await;
        let session = active.get_mut(id)?;
        if session.cancelled || session.change.is_some() {
            return None;
        }
        let (confirmed, result) = tokio::sync::oneshot::channel();
        session.change = Some(PermissionChange {
            permission,
            confirmed,
        });
        session.control.cancel();
        Some(result)
    }

    pub(crate) async fn pending_permission(&self, id: &str) -> Option<am_agents::PermissionPolicy> {
        let active = self.active.lock().await;
        let change = active.get(id)?.change.as_ref()?;
        (!change.confirmed.is_closed()).then_some(change.permission)
    }

    pub(crate) async fn replace_control(&self, id: &str, mut control: SessionControl) {
        if let Some(session) = self.active.lock().await.get_mut(id) {
            if !session.cancelled && session.change.is_some() {
                session.control = control;
                return;
            }
        }
        control.cancel();
    }

    pub(crate) async fn confirm_permission(&self, id: &str) {
        if let Some(change) = self
            .active
            .lock()
            .await
            .get_mut(id)
            .and_then(|s| s.change.take())
        {
            let _ = change.confirmed.send(());
        }
    }

    /// An embedded question has no RPC waiting for the user's answer. End
    /// the provider turn before showing it, keeping the task resumable.
    pub(crate) async fn interrupt_for_question(&self, id: &str) {
        if let Some(session) = self.active.lock().await.get_mut(id) {
            session.change = None;
            session.control.cancel();
        }
    }

    /// Request cancellation of a running session. The entry remains active
    /// until the driver emits its terminal event and the consumer calls
    /// [`Self::remove`], preventing a replacement run from overlapping the
    /// process that is still shutting down.
    pub async fn cancel(&self, task_id: &str) -> bool {
        if let Some(session) = self.active.lock().await.get_mut(task_id) {
            session.cancelled = true;
            session.change = None;
            session.control.cancel();
            true
        } else {
            false
        }
    }

    pub async fn steer(&self, task_id: &str, instruction: String) -> bool {
        self.active
            .lock()
            .await
            .get(task_id)
            .is_some_and(|session| session.control.steer(instruction))
    }

    pub(crate) async fn steer_user(
        &self,
        task_id: &str,
        message: String,
    ) -> am_agents::SteerResult {
        use am_agents::SteerResult;
        // Never hold the global sessions lock while waiting for Codex.
        let reply = self
            .active
            .lock()
            .await
            .get(task_id)
            .filter(|session| !session.cancelled && session.change.is_none())
            .and_then(|session| session.control.steer_user(message));
        let Some(reply) = reply else {
            return SteerResult::Rejected;
        };
        match tokio::time::timeout(std::time::Duration::from_secs(15), reply).await {
            Ok(Ok(result)) => result,
            // The driver dropped the request before dispatch (turn already over).
            Ok(Err(_)) => SteerResult::Rejected,
            Err(_) => SteerResult::Unconfirmed,
        }
    }

    pub async fn remove(&self, task_id: &str) {
        self.finish(task_id).await;
    }

    /// Take the control and the stop request together. A cancelled CLI can
    /// close its pipe with the same error as a crash.
    pub async fn finish(&self, task_id: &str) -> bool {
        let session = self.active.lock().await.remove(task_id);
        self.inactive.notify_waiters();
        session.is_some_and(|session| session.cancelled)
            || self
                .shutting_down
                .load(std::sync::atomic::Ordering::Acquire)
    }

    /// Wait until a cancelled session's consumer has observed its terminal
    /// event and removed it from the active registry.
    pub async fn wait_until_inactive(&self, task_id: &str, timeout: std::time::Duration) -> bool {
        let deadline = tokio::time::Instant::now() + timeout;
        loop {
            if !self.is_active(task_id).await {
                return true;
            }
            let notified = self.inactive.notified();
            let remaining = deadline.saturating_duration_since(tokio::time::Instant::now());
            if remaining.is_zero() {
                return !self.is_active(task_id).await;
            }
            if tokio::time::timeout(remaining, notified).await.is_err() {
                return !self.is_active(task_id).await;
            }
        }
    }

    /// Cancel every running session (used on app shutdown).
    pub async fn shutdown(&self) {
        self.shutting_down
            .store(true, std::sync::atomic::Ordering::Release);
        let mut map = self.active.lock().await;
        for (_, mut session) in map.drain() {
            session.control.cancel();
        }
        self.inactive.notify_waiters();
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::sync::oneshot;

    #[tokio::test]
    async fn manual_stop_wins_during_permission_change() {
        let mgr = SessionManager::new(1);
        let (cancel, stopped) = oneshot::channel();
        mgr.register("chat", SessionControl::new(cancel)).await;
        let reply = mgr
            .change_permission("chat", am_agents::PermissionPolicy::Autonomous)
            .await
            .unwrap();
        assert!(mgr
            .change_permission("chat", am_agents::PermissionPolicy::ReadOnly)
            .await
            .is_none());
        stopped.await.unwrap();
        assert!(mgr.cancel("chat").await);
        let (cancel, replacement_stopped) = oneshot::channel();
        mgr.replace_control("chat", SessionControl::new(cancel))
            .await;
        replacement_stopped.await.unwrap();
        assert!(reply.await.is_err());
        assert!(mgr.finish("chat").await);
    }

    #[tokio::test]
    async fn caps_concurrency_and_frees_on_drop() {
        let mgr = SessionManager::new(2);
        let p1 = mgr.try_acquire(None).expect("first slot");
        let _p2 = mgr.try_acquire(None).expect("second slot");
        assert!(
            mgr.try_acquire(None).is_err(),
            "third should be at capacity"
        );
        drop(p1);
        assert!(mgr.try_acquire(None).is_ok(), "slot freed after drop");
    }

    #[tokio::test]
    async fn queued_acquire_waits_for_release() {
        let mgr = std::sync::Arc::new(SessionManager::new(1));
        let held = mgr.try_acquire(None).expect("slot");
        let waiter = {
            let mgr = mgr.clone();
            tokio::spawn(async move { mgr.acquire_queued(None).await })
        };
        while mgr.queue_len() < 1 {
            tokio::task::yield_now().await;
        }
        assert!(!waiter.is_finished());
        drop(held);
        let permit = tokio::time::timeout(std::time::Duration::from_secs(1), waiter)
            .await
            .expect("queued acquire admitted after release")
            .unwrap();
        drop(permit);
    }

    #[tokio::test]
    async fn resize_updates_capacity() {
        let mgr = SessionManager::new(1);
        let _held = mgr.try_acquire(None).expect("slot");
        assert!(mgr.try_acquire(None).is_err());
        mgr.resize(2);
        assert_eq!(mgr.capacity(), 2);
        assert!(mgr.try_acquire(None).is_ok());
    }

    #[tokio::test]
    async fn register_cancel_remove_lifecycle() {
        let mgr = SessionManager::new(4);
        assert!(!mgr.is_active("t1").await);

        let (tx, mut rx) = oneshot::channel();
        mgr.register("t1", SessionControl::new(tx)).await;
        assert!(mgr.is_active("t1").await);

        // Cancelling delivers the signal (the driver would kill the process group)
        // but keeps the session active until its terminal event is consumed.
        assert!(mgr.cancel("t1").await);
        assert!(rx.try_recv().is_ok(), "cancel signal delivered");
        assert!(mgr.is_active("t1").await);
        mgr.remove("t1").await;
        assert!(!mgr.is_active("t1").await);

        // Cancelling an unknown task is a no-op.
        assert!(!mgr.cancel("missing").await);
    }

    #[tokio::test]
    async fn wait_until_inactive_blocks_until_consumer_removes_session() {
        let mgr = std::sync::Arc::new(SessionManager::new(1));
        let (tx, _rx) = oneshot::channel();
        mgr.register("t1", SessionControl::new(tx)).await;

        let waiter = {
            let mgr = mgr.clone();
            tokio::spawn(async move {
                mgr.wait_until_inactive("t1", std::time::Duration::from_secs(1))
                    .await
            })
        };
        tokio::task::yield_now().await;
        assert!(
            !waiter.is_finished(),
            "active session must not be treated as settled"
        );

        mgr.remove("t1").await;
        assert!(
            tokio::time::timeout(std::time::Duration::from_secs(1), waiter)
                .await
                .expect("inactive waiter should be notified")
                .expect("waiter task should finish")
        );
    }

    #[tokio::test]
    async fn shutdown_cancels_every_session() {
        let mgr = SessionManager::new(4);
        let (tx_a, mut rx_a) = oneshot::channel();
        let (tx_b, mut rx_b) = oneshot::channel();
        mgr.register("a", SessionControl::new(tx_a)).await;
        mgr.register("b", SessionControl::new(tx_b)).await;

        mgr.shutdown().await;

        assert!(!mgr.is_active("a").await);
        assert!(!mgr.is_active("b").await);
        assert!(rx_a.try_recv().is_ok());
        assert!(rx_b.try_recv().is_ok());
    }
    #[tokio::test]
    async fn startup_lock_does_not_block_other_tasks_and_releases_on_drop() {
        let mgr = SessionManager::new(2);
        let first = mgr.lock_start("first").await;
        let other = tokio::time::timeout(
            std::time::Duration::from_millis(100),
            mgr.lock_start("other"),
        )
        .await
        .expect("independent tasks start concurrently");
        assert!(tokio::time::timeout(
            std::time::Duration::from_millis(10),
            mgr.lock_start("first")
        )
        .await
        .is_err());
        drop(first);
        let retry = tokio::time::timeout(
            std::time::Duration::from_millis(100),
            mgr.lock_start("first"),
        )
        .await
        .unwrap();
        drop(retry);
        drop(other);
    }
}
