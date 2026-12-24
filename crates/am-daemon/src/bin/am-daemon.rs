//! Standalone Infinite AI Workflow daemon process.
//!
//! Hosts `am-core` and serves it over a localhost TCP socket. On startup it
//! writes `<data_dir>/daemon.json` (`{ "port", "token" }`) so a local client
//! can discover and authenticate to the running instance. Runs until Ctrl-C,
//! then shuts the core down so no agent processes leak.
//!
//! Config via env: `OCTOAI_INFINITE_DATA_DIR` (data/db/worktrees root), `OCTOAI_INFINITE_DAEMON_PORT`
//! (defaults to 0 = OS-assigned). A client that starts the daemon for itself adds
//! `OCTOAI_INFINITE_STOP_WITH_PARENT`, `OCTOAI_INFINITE_INSTANCE` (a name of its choice for this
//! process) and `OCTOAI_INFINITE_HOST_VERSION`. The last two are repeated in `daemon.json`.

use std::path::PathBuf;
use std::time::Duration;

use am_core::AppCore;
use am_daemon::instance::{lock_data_dir, stop_with_parent, ALREADY_RUNNING};
use am_daemon::{generate_token, Server};

/// How long a daemon that is about to end may keep the data folder.
const TAKEOVER_PATIENCE: Duration = Duration::from_secs(3);

fn main() {
    // Taken before there are other threads, and removed so that the agents of
    // this daemon do not hand them on to a daemon of their own.
    let bound_to_parent = take_env("OCTOAI_INFINITE_STOP_WITH_PARENT").is_some();
    let instance = take_env("OCTOAI_INFINITE_INSTANCE");
    let host_version = take_env("OCTOAI_INFINITE_HOST_VERSION");
    if bound_to_parent {
        stop_with_parent();
    }
    tokio::runtime::Builder::new_multi_thread()
        .enable_all()
        .build()
        .expect("the async runtime starts")
        .block_on(run(instance, host_version));
}

fn take_env(name: &str) -> Option<String> {
    let value = std::env::var(name).ok().filter(|value| !value.is_empty());
    std::env::remove_var(name);
    value
}

async fn run(instance: Option<String>, host_version: Option<String>) {
    tracing_subscriber::fmt()
        .with_ansi(false)
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "info,am_daemon=debug,am_core=debug".into()),
        )
        .init();

    let data_dir = data_dir();
    if let Err(e) = std::fs::create_dir_all(&data_dir) {
        tracing::error!(?data_dir, error = %e, "failed to create data dir");
        std::process::exit(1);
    }
    let _lock = match lock_data_dir(&data_dir, TAKEOVER_PATIENCE).await {
        Ok(Some(lock)) => Some(lock),
        Ok(None) => {
            tracing::warn!(?data_dir, "another daemon works with this data folder");
            std::process::exit(ALREADY_RUNNING);
        }
        // Not every file system can lock. One daemon is still the usual case.
        Err(e) => {
            tracing::warn!(?data_dir, error = %e, "could not lock the data folder");
            None
        }
    };
    // Left over from a daemon that was killed. From here on the file is ours.
    let endpoint = data_dir.join("daemon.json");
    let _ = std::fs::remove_file(&endpoint);
    let port: u16 = std::env::var("OCTOAI_INFINITE_DAEMON_PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(0);
    let core = match AppCore::new(&data_dir).await {
        Ok(core) => core,
        Err(e) => {
            tracing::error!(error = %e, "failed to initialize core");
            std::process::exit(1);
        }
    };

    let token = generate_token();
    let server = match Server::bind(core.clone(), token.clone(), port).await {
        Ok(s) => s,
        Err(e) => {
            tracing::error!(error = %e, "failed to bind daemon socket");
            std::process::exit(1);
        }
    };
    let addr = server.addr();

    let body = serde_json::json!({
        "port": addr.port(),
        "token": token,
        "pid": std::process::id(),
        "instance": instance,
        "version": host_version,
    })
    .to_string();
    if let Err(e) = std::fs::write(&endpoint, body) {
        tracing::warn!(?endpoint, error = %e, "failed to write endpoint file");
    }
    tracing::info!(%addr, ?endpoint, "Infinite AI Workflow daemon listening");

    let power = am_daemon::power::spawn(core.clone());
    let mut serve = tokio::spawn(server.serve());

    tokio::select! {
        _ = tokio::signal::ctrl_c() => tracing::info!("shutdown signal received"),
        _ = wait_for_terminate() => tracing::info!("terminate signal received"),
        // Nobody can reach this daemon any more. Its client starts another one,
        // which continues the chats that were running.
        _ = &mut serve => {
            tracing::error!("the daemon socket is gone");
            std::process::exit(1);
        }
    }

    // Shutdown handoff must run before the daemon tears down its sessions.
    // The extension also calls this RPC during normal deactivation; this path
    // covers OS termination and direct daemon shutdowns.
    let _ = core.prepare_shutdown().await;
    power.shutdown().await;
    serve.abort();
    core.shutdown().await;
    let _ = std::fs::remove_file(&endpoint);
    tracing::info!("daemon stopped");
}

/// Resolve the data directory: `OCTOAI_INFINITE_DATA_DIR`, else `~/.octoai-infinite`.
fn data_dir() -> PathBuf {
    if let Ok(dir) = std::env::var("OCTOAI_INFINITE_DATA_DIR") {
        return PathBuf::from(dir);
    }
    let home = std::env::var("HOME")
        .or_else(|_| std::env::var("USERPROFILE"))
        .unwrap_or_else(|_| ".".into());
    PathBuf::from(home).join(".octoai-infinite")
}

async fn wait_for_terminate() {
    #[cfg(unix)]
    {
        use tokio::signal::unix::{signal, SignalKind};
        if let Ok(mut signal) = signal(SignalKind::terminate()) {
            let _ = signal.recv().await;
            return;
        }
    }
    std::future::pending::<()>().await;
}
