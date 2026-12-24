//! Match only structured, single-purpose operations. A command string, a
//! description or a broad permission grant never proves the scope of a tool.
use super::*;
use am_proto::ApprovalKind;
use std::path::{Component, Path, PathBuf};

fn project_file(root: &Path, path: &Path) -> bool {
    let Ok(relative) = path.strip_prefix(root) else {
        return false;
    };
    if relative.as_os_str().is_empty()
        || relative.components().any(|part| match part {
            Component::Normal(name) => {
                let name = name.to_string_lossy();
                name.starts_with('.') || name.contains(':') || name.ends_with([' ', '.'])
            }
            _ => true,
        })
    {
        return false;
    }
    let Ok(root) = root.canonicalize() else {
        return false;
    };
    let mut target = root.clone();
    for component in relative.components() {
        target.push(component);
        if !target.symlink_metadata().is_ok_and(|m| !m.is_symlink()) {
            return false;
        }
    }
    target.is_file() && target.canonicalize().is_ok_and(|p| p.starts_with(root))
}

pub(super) fn decide(
    r: &ApprovalRequest,
    roots: &[PathBuf],
    mode: ApprovalMode,
) -> Option<ApprovalDecision> {
    match mode {
        ApprovalMode::Ask => return None,
        ApprovalMode::Deny => return Some(ApprovalDecision::Deny),
        _ => {}
    }
    if r.command.is_some() || r.input.get("grantRoot").is_some_and(|v| !v.is_null()) {
        return None;
    }
    let read = matches!(mode, ApprovalMode::Read | ApprovalMode::ReadEdit);
    let edit = matches!(mode, ApprovalMode::Edit | ApprovalMode::ReadEdit);
    let safe = |name: &str| {
        let path = Path::new(name);
        path.is_absolute() && roots.iter().any(|root| project_file(root, path))
    };
    let accepted = match (r.agent, r.kind, r.tool_name.as_str()) {
        (AgentKind::ClaudeCode, ApprovalKind::Tool, name)
            if (read && name == "Read")
                || (edit && matches!(name, "Edit" | "Write" | "MultiEdit")) =>
        {
            let fields: &[&str] = match name {
                "Read" => &["file_path", "limit", "offset", "pages"],
                "Edit" => &["file_path", "old_string", "new_string", "replace_all"],
                "MultiEdit" => &["file_path", "edits"],
                "Write" => &["file_path", "content"],
                _ => return None,
            };
            r.input["file_path"].as_str().is_some_and(safe)
                && r.input
                    .as_object()
                    .is_some_and(|input| input.keys().all(|key| fields.contains(&key.as_str())))
        }
        (AgentKind::Codex, ApprovalKind::FileChange, "apply_patch") if edit => {
            r.input["fileChanges"].as_object().is_some_and(|changes| {
                !changes.is_empty()
                    && changes.iter().all(|(path, change)| {
                        safe(path)
                            && change["type"] == "update"
                            && change["move_path"].is_null()
                            && change["movePath"].is_null()
                    })
            })
        }
        (AgentKind::Codex, ApprovalKind::Tool, "permissions") => {
            r.input["permissions"].as_object().is_some_and(|grants| {
                grants
                    .iter()
                    .all(|(key, v)| v.is_null() || key == "fileSystem")
                    && grants
                        .get("fileSystem")
                        .and_then(|fs| fs.as_object())
                        .is_some_and(|fs| {
                            fs.values()
                                .any(|v| v.as_array().is_some_and(|a| !a.is_empty()))
                                && fs.iter().all(|(key, v)| {
                                    v.is_null()
                                        || v.as_array().is_some_and(|paths| {
                                            paths.is_empty()
                                                || ((read && key == "read")
                                                    || (edit && key == "write"))
                                                    && paths
                                                        .iter()
                                                        .all(|p| p.as_str().is_some_and(safe))
                                        })
                                })
                        })
            })
        }
        _ => false,
    };
    accepted.then_some(ApprovalDecision::Allow)
}

#[test]
fn permissions_are_limited_to_explicit_project_files() {
    let dir = std::env::temp_dir().join(new_id());
    std::fs::create_dir(&dir).unwrap();
    let file = dir.join("a.txt");
    std::fs::write(&file, "example").unwrap();
    let roots = std::slice::from_ref(&dir);
    let mut r = ApprovalRequest {
        id: new_id(),
        agent: AgentKind::ClaudeCode,
        project_id: None,
        work_node_id: None,
        task_id: None,
        thread_id: None,
        session_id: None,
        kind: ApprovalKind::Tool,
        tool_name: "Read".into(),
        command: None,
        cwd: None,
        input: json!({"file_path":file}),
        reason: None,
        created_at: now(),
    };
    assert_eq!(
        decide(&r, roots, ApprovalMode::Read),
        Some(ApprovalDecision::Allow)
    );
    assert_eq!(decide(&r, roots, ApprovalMode::Edit), None);
    assert_eq!(decide(&r, roots, ApprovalMode::Ask), None);
    r.input["permissions"] = json!({"network":{"enabled":true}});
    assert_eq!(decide(&r, roots, ApprovalMode::Read), None);
    r.input = json!({"file_path":file});
    r.tool_name = "Write".into();
    assert_eq!(
        decide(&r, roots, ApprovalMode::Edit),
        Some(ApprovalDecision::Allow)
    );
    r.input = json!({"file_path":dir.join("../outside")});
    assert_eq!(decide(&r, roots, ApprovalMode::ReadEdit), None);
    r.agent = AgentKind::Codex;
    r.kind = ApprovalKind::FileChange;
    r.tool_name = "apply_patch".into();
    r.input = json!({"fileChanges":{(file.to_string_lossy()):{"type":"update"}}});
    assert_eq!(
        decide(&r, roots, ApprovalMode::Edit),
        Some(ApprovalDecision::Allow)
    );
    r.input["fileChanges"][file.to_str().unwrap()]["movePath"] = json!("elsewhere");
    assert_eq!(decide(&r, roots, ApprovalMode::Edit), None);
    r.kind = ApprovalKind::Tool;
    r.tool_name = "permissions".into();
    r.input = json!({"permissions":{"fileSystem":{"read":[file]}}});
    assert_eq!(
        decide(&r, roots, ApprovalMode::Read),
        Some(ApprovalDecision::Allow)
    );
    r.input["permissions"]["network"] = json!({"enabled":true});
    assert_eq!(decide(&r, roots, ApprovalMode::ReadEdit), None);
    r.command = Some(vec!["ls".into()]);
    assert_eq!(decide(&r, roots, ApprovalMode::ReadEdit), None);
    assert_eq!(
        decide(&r, roots, ApprovalMode::Deny),
        Some(ApprovalDecision::Deny)
    );
    std::fs::remove_file(file).unwrap();
    std::fs::remove_dir(dir).unwrap();
}
