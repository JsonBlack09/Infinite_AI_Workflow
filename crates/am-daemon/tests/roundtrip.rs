//! End-to-end test: start the daemon in-process over a real localhost socket,
//! connect a client, and verify authenticated RPC round-trips, error
//! propagation, full-text search across the socket, and live event streaming.

use std::time::Duration;

use am_core::AppCore;
use am_daemon::protocol::{DaemonRequest, DaemonResponse};
use am_daemon::{DaemonClient, Server};
use am_proto::{
    AgentKind, AppEvent, LimitPolicy, NewKnowledgeDoc, NewProject, NewTask, ProviderAccount,
    ProviderAccountAuthMode, TaskPriority,
};

async fn start_daemon() -> (Server, String, std::net::SocketAddr) {
    // Unique temp data dir per run (matches the repo's existing test convention).
    let dir = std::env::temp_dir().join(format!(
        "am-daemon-test-{}-{:?}",
        std::process::id(),
        std::thread::current().id()
    ));
    std::fs::create_dir_all(&dir).unwrap();
    let core = AppCore::new(&dir).await.unwrap();
    let token = am_daemon::generate_token();
    let server = Server::bind(core, token.clone(), 0).await.unwrap();
    let addr = server.addr();
    (server, token, addr)
}

#[tokio::test]
async fn rejects_bad_token() {
    let (server, _token, addr) = start_daemon().await;
    let handle = tokio::spawn(server.serve());

    let result = DaemonClient::connect(addr, "not-the-token").await;
    assert!(result.is_err(), "connect should fail with a wrong token");

    handle.abort();
}

#[tokio::test]
async fn rpc_roundtrip_and_events() {
    let (server, token, addr) = start_daemon().await;
    let handle = tokio::spawn(server.serve());

    let client = DaemonClient::connect(addr, &token).await.unwrap();
    client.ping().await.unwrap();

    // Subscribe before mutating so we catch the broadcast.
    let mut events = client.subscribe_events();

    // Create a project over the socket.
    let project = client
        .create_project(NewProject {
            name: "Daemon".into(),
            description: None,
        })
        .await
        .unwrap();
    assert_eq!(project.name, "Daemon");

    // It is visible via a fresh list call.
    let projects = client.list_projects().await.unwrap();
    assert!(projects.iter().any(|p| p.id == project.id));

    // A live event for the creation should arrive.
    let mut saw_project = false;
    for _ in 0..10 {
        match tokio::time::timeout(Duration::from_secs(2), events.recv()).await {
            Ok(Ok(AppEvent::ProjectCreated(p))) if p.id == project.id => {
                saw_project = true;
                break;
            }
            Ok(Ok(_)) => continue,
            _ => break,
        }
    }
    assert!(
        saw_project,
        "expected a ProjectCreated event over the socket"
    );

    // Create a task + a doc, then search across them through the daemon.
    client
        .request(DaemonRequest::CreateTask(NewTask {
            project_id: project.id.clone(),
            title: "Wire authentication".into(),
            repo_id: None,
            description: None,
            priority: TaskPriority::Medium,
            primary_agent: None,
            ..Default::default()
        }))
        .await
        .unwrap();
    client
        .request(DaemonRequest::CreateKnowledgeDoc(NewKnowledgeDoc {
            project_id: project.id.clone(),
            title: "Auth notes".into(),
            body: "Tokens authenticate the socket.".into(),
        }))
        .await
        .unwrap();

    let hits = client
        .search("auth", Some(&project.id), Some(20))
        .await
        .unwrap();
    let kinds: Vec<&str> = hits.iter().map(|h| h.kind.as_str()).collect();
    assert!(kinds.contains(&"task"), "search kinds: {kinds:?}");
    assert!(kinds.contains(&"doc"), "search kinds: {kinds:?}");

    // Errors propagate as a Server error, not a panic.
    let err = client
        .request(DaemonRequest::UpdateTask {
            id: "does-not-exist".into(),
            patch: Default::default(),
        })
        .await;
    assert!(matches!(err, Err(am_daemon::ClientError::Server(_))));

    // GetProject on a missing id returns a typed `None`, not an error.
    let missing = client
        .request(DaemonRequest::GetProject { id: "nope".into() })
        .await
        .unwrap();
    assert!(matches!(missing, DaemonResponse::ProjectOpt(None)));

    // Exercise the real daemon policy/status path with credential-free dummy
    // slots. Authentication must remain false rather than falling through to
    // the caller's normal provider login.
    let policy = LimitPolicy {
        accounts: vec![
            ProviderAccount {
                id: "codex-dummy-1".into(),
                label: "Codex dummy".into(),
                agent: AgentKind::Codex,
                enabled: true,
                use_credits: false,
                auth_mode: ProviderAccountAuthMode::IsolatedCli,
            },
            ProviderAccount {
                id: "claude-dummy-1".into(),
                label: "Claude dummy".into(),
                agent: AgentKind::ClaudeCode,
                enabled: true,
                use_credits: false,
                auth_mode: ProviderAccountAuthMode::IsolatedCli,
            },
        ],
        ..Default::default()
    };
    let response = client
        .request(DaemonRequest::SetLimitPolicy(policy))
        .await
        .unwrap();
    assert!(matches!(response, DaemonResponse::LimitPolicy(_)));
    let statuses = client
        .request(DaemonRequest::ProviderAccountStatuses)
        .await
        .unwrap();
    let DaemonResponse::ProviderAccountStatuses(statuses) = statuses else {
        panic!("expected provider account statuses");
    };
    // A signed-in CLI on the test machine is registered as its default
    // profile account; the isolated dummy slots must stay signed out.
    let dummies: Vec<_> = statuses
        .iter()
        .filter(|status| status.account.auth_mode != ProviderAccountAuthMode::System)
        .collect();
    assert_eq!(dummies.len(), 2);
    assert!(dummies.iter().all(|status| !status.authenticated));
    assert!(statuses.iter().all(|status| !status.account.use_credits));

    handle.abort();
}

/// Sends requests the way the extension does, as JSON lines, and returns the
/// answers in the same order.
async fn ask(
    addr: std::net::SocketAddr,
    token: &str,
    requests: Vec<serde_json::Value>,
) -> Vec<serde_json::Value> {
    use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};

    let (read, mut write) = tokio::net::TcpStream::connect(addr)
        .await
        .unwrap()
        .into_split();
    let mut lines = BufReader::new(read).lines();
    write
        .write_all(format!("{}\n", serde_json::json!({ "token": token })).as_bytes())
        .await
        .unwrap();
    let ack: serde_json::Value =
        serde_json::from_str(&lines.next_line().await.unwrap().unwrap()).unwrap();
    assert_eq!(ack["ok"], true);

    let count = requests.len();
    for (id, request) in requests.into_iter().enumerate() {
        let line = serde_json::json!({ "id": id, "request": request });
        write
            .write_all(format!("{line}\n").as_bytes())
            .await
            .unwrap();
    }
    let mut answers = std::collections::BTreeMap::new();
    while answers.len() < count {
        let line = tokio::time::timeout(Duration::from_secs(5), lines.next_line())
            .await
            .expect("every request is answered")
            .unwrap()
            .unwrap();
        let message: serde_json::Value = serde_json::from_str(&line).unwrap();
        if let Some(id) = message["response"]["id"].as_u64() {
            answers.insert(id, message["response"].clone());
        }
    }
    answers.into_values().collect()
}

/// A request that this daemon cannot read still has to be answered, otherwise
/// its sender waits forever.
#[tokio::test]
async fn unreadable_requests_are_answered_and_transcript_pages_are_optional() {
    let (server, token, addr) = start_daemon().await;
    let handle = tokio::spawn(server.serve());
    let answers = ask(
        addr,
        &token,
        vec![
            serde_json::json!({ "request_from_the_future": { "a": 1 } }),
            serde_json::json!({ "list_thread_events": { "thread_id": "none" } }),
            serde_json::json!({ "list_thread_events": { "thread_id": "none", "limit": 5, "before": "x" } }),
        ],
    )
    .await;
    assert!(answers[0]["err"]
        .as_str()
        .unwrap()
        .starts_with("unsupported request"));
    for answer in &answers[1..] {
        assert_eq!(answer["ok"]["agent_thread_events"], serde_json::json!([]));
    }

    handle.abort();
}

#[tokio::test]
async fn notices_can_be_read_for_one_chat_and_limits_refreshed_without_waiting() {
    let (server, token, addr) = start_daemon().await;
    let handle = tokio::spawn(server.serve());
    // The sign-ins of the computer that runs this test are not asked about.
    let policy = LimitPolicy {
        dismissed_system_accounts: vec![AgentKind::Codex, AgentKind::ClaudeCode],
        ..Default::default()
    };
    let chat = |title: &str| serde_json::json!({ "create_agent_thread": { "title": title } });
    let made = ask(
        addr,
        &token,
        vec![
            serde_json::json!({ "set_limit_policy": policy }),
            chat("One"),
            chat("Two"),
        ],
    )
    .await;
    let one = made[1]["ok"]["agent_thread"]["id"].as_str().unwrap();
    let answers = ask(
        addr,
        &token,
        vec![
            serde_json::json!({ "list_activity": { "project_id": null, "limit": 50 } }),
            serde_json::json!({ "list_activity": { "project_id": null, "limit": 50, "thread_id": one } }),
            serde_json::json!({ "refresh_account_limits": { "max_age_secs": 300 } }),
        ],
    )
    .await;
    let count = |answer: &serde_json::Value| answer["ok"]["activity"].as_array().unwrap().len();
    assert!(count(&answers[1]) >= 1);
    assert!(count(&answers[0]) > count(&answers[1]));
    for notice in answers[1]["ok"]["activity"].as_array().unwrap() {
        assert_eq!(notice["payload"]["thread_id"], one);
    }
    assert_eq!(answers[2]["ok"], "unit");

    handle.abort();
}
