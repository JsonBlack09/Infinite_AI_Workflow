use super::*;
use am_agents::{AgentPolicyRuntime, ApprovalResponder};
use serde_json::Value;

struct TestDir(PathBuf);
impl Drop for TestDir {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}
fn fixture(permission: PermissionPolicy) -> (TestDir, SessionSpec) {
    let dir = TestDir(std::env::temp_dir().join(format!("iaw-tools-{}", am_proto::new_id())));
    std::fs::create_dir(&dir.0).unwrap();
    let spec = SessionSpec {
        worktree: dir.0.clone(),
        prompt: String::new(),
        model: None,
        reasoning: None,
        local_model: None,
        permission,
        runtime: Default::default(),
        policy: Some(AgentPolicyRuntime::default()),
        approver: None,
    };
    (dir, spec)
}

async fn perform(
    work: &mut Workspace,
    spec: &SessionSpec,
    name: &str,
    args: Value,
) -> Result<(bool, String)> {
    let (tx, _rx) = mpsc::channel(10);
    work.execute(
        spec,
        &Call {
            id: "test".into(),
            name: name.into(),
            args,
        },
        &tx,
    )
    .await
}

#[tokio::test]
async fn verifies_reads_and_preserves_concurrent_changes() {
    let (_dir, spec) = fixture(PermissionPolicy::WorkspaceWrite);
    let mut work = Workspace::new(&spec, &full_access()).unwrap();
    let file = spec.worktree.join("a.txt");
    let edit = json!({"path":"a.txt","old_text":"one","new_text":"two"});
    std::fs::write(&file, "one").unwrap();
    assert_eq!(
        perform(&mut work, &spec, "edit_file", edit.clone())
            .await
            .unwrap_err(),
        CHANGED
    );
    perform(&mut work, &spec, "read_file", json!({"path":"a.txt"}))
        .await
        .unwrap();
    std::fs::write(&file, "one plus user changes").unwrap();
    assert_eq!(
        perform(&mut work, &spec, "edit_file", edit)
            .await
            .unwrap_err(),
        CHANGED
    );
    assert!(perform(
        &mut work,
        &spec,
        "edit_file",
        json!({"path":"a.txt","old_text":"","new_text":"oops"})
    )
    .await
    .is_err());
    assert_eq!(
        std::fs::read_to_string(file).unwrap(),
        "one plus user changes"
    );
}

#[tokio::test]
async fn restrictions_apply_even_if_a_model_sends_hidden_tools() {
    let (dir, mut spec) = fixture(PermissionPolicy::ReadOnly);
    let mut work = Workspace::new(&spec, &full_access()).unwrap();
    assert_eq!(work.names, ["list_directory", "read_file"]);
    assert!(perform(
        &mut work,
        &spec,
        "edit_file",
        json!({"path":"x","old_text":"","new_text":"blocked"})
    )
    .await
    .is_err());
    assert!(!dir.0.join("x").exists());
    for path in [
        "../outside",
        "/etc/passwd",
        "C:/Users",
        "foo:bar",
        "CREDS.md",
        ".git/config",
        ".env",
        "CON.txt",
    ] {
        assert!(work.path(path, true).is_err());
    }
    #[cfg(unix)]
    {
        std::os::unix::fs::symlink(std::env::temp_dir(), dir.0.join("link")).unwrap();
        assert!(work.path("link/foo", true).is_err());
    }
    spec.permission = PermissionPolicy::Autonomous;
    let policy = spec.policy.as_mut().unwrap();
    policy.denied_context_globs.push("*.private".into());
    policy.denied_tools.push("edit_file".into());
    let work = Workspace::new(&spec, &full_access()).unwrap();
    assert!(work.path("file.private", true).is_err());
    assert!(!work.names.contains(&"run_command"));
    assert!(!work.names.contains(&"edit_file"));
}

#[tokio::test]
async fn ask_denies_and_workspace_write_requires_command_approval() {
    let (_dir, mut spec) = fixture(PermissionPolicy::Ask);
    spec.approver = Some(ApprovalResponder::new(|_| {
        Box::pin(async { ApprovalDecision::Deny })
    }));
    let mut work = Workspace::new(&spec, &full_access()).unwrap();
    assert_eq!(
        perform(&mut work, &spec, "list_directory", json!({"path":"."}))
            .await
            .unwrap_err(),
        DENIED
    );
    spec.permission = PermissionPolicy::WorkspaceWrite;
    let mut work = Workspace::new(&spec, &full_access()).unwrap();
    let cmd = json!({"command":["git","--version"]});
    assert_eq!(
        perform(&mut work, &spec, "run_command", cmd.clone())
            .await
            .unwrap_err(),
        DENIED
    );
    spec.approver = Some(ApprovalResponder::new(|req| {
        assert_eq!(req.kind, ApprovalKind::Command);
        assert_eq!(req.command.unwrap()[0], "git");
        Box::pin(async { ApprovalDecision::Allow })
    }));
    let (ok, text) = perform(&mut work, &spec, "run_command", cmd).await.unwrap();
    assert!(ok && text.contains("git version"), "{text}");
    let failed = perform(
        &mut work,
        &spec,
        "run_command",
        json!({"command":["git","--iaw-invalid-option"]}),
    )
    .await
    .unwrap();
    assert!(!failed.0);
}

fn full_access() -> am_proto::ApiAccess {
    am_proto::ApiAccess {
        files: true,
        commands: true,
        rotation: true,
    }
}

#[tokio::test]
async fn api_permissions_filter_hidden_tools_and_require_command_approval() {
    let (_dir, mut spec) = fixture(PermissionPolicy::Autonomous);
    spec.approver = Some(ApprovalResponder::new(|_| {
        Box::pin(async { ApprovalDecision::Deny })
    }));
    let cmd = json!({"command":["git","--version"]});
    let mut files = Workspace::new(
        &spec,
        &am_proto::ApiAccess {
            commands: false,
            ..full_access()
        },
    )
    .unwrap();
    assert_eq!(files.names, ["list_directory", "read_file", "edit_file"]);
    assert_eq!(
        perform(&mut files, &spec, "run_command", cmd.clone())
            .await
            .unwrap_err(),
        INVALID
    );
    let mut commands = Workspace::new(
        &spec,
        &am_proto::ApiAccess {
            files: false,
            ..full_access()
        },
    )
    .unwrap();
    assert_eq!(commands.names, ["run_command"]);
    assert_eq!(
        perform(&mut commands, &spec, "read_file", json!({"path":"x"}))
            .await
            .unwrap_err(),
        INVALID
    );
    assert_eq!(
        perform(&mut commands, &spec, "run_command", cmd)
            .await
            .unwrap_err(),
        DENIED
    );
}
