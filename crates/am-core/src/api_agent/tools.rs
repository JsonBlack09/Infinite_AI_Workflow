//! Workspace operations for explicitly opted-in profiles. No model-supplied cwd or environment.
use super::{failure, wire::Call, Event, SessionSpec};
use am_agents::{ApprovalAsk, ApprovalDecision, ApprovalKind, ChangeKind, PermissionPolicy};
use cap_std::fs::{Dir, OpenOptions};
use command_group::{AsyncCommandGroup, AsyncGroupChild};
use globset::{GlobBuilder, GlobSet, GlobSetBuilder};
use serde::Deserialize;
use serde_json::json;
use sha2::{Digest, Sha256};
use std::{
    collections::HashMap,
    io::{Read, Write},
    path::{Component, Path, PathBuf},
    process::Stdio,
    time::Duration,
};
use tokio::{
    io::{AsyncRead, AsyncReadExt},
    process::Command,
    sync::mpsc,
};

const SIZE: usize = 128 * 1024;
const INVALID: &str = "Invalid arguments, unsupported path or tool disabled";
const IO: &str = "Could not access a regular UTF-8 project file or directory";
const CHANGED: &str = "File changed or not read. Read the file again before editing.";
const DENIED: &str = "Action denied. Do not retry without permission.";
type Result<T> = std::result::Result<T, &'static str>;

#[derive(Deserialize)]
#[serde(
    tag = "name",
    content = "args",
    rename_all = "snake_case",
    deny_unknown_fields
)]
enum Action {
    ListDirectory {
        path: String,
    },
    ReadFile {
        path: String,
    },
    EditFile {
        path: String,
        old_text: String,
        new_text: String,
    },
    RunCommand {
        command: Vec<String>,
    },
}

pub(super) struct Workspace {
    root: Dir,
    pub names: Vec<&'static str>,
    deny: GlobSet,
    reads: HashMap<PathBuf, [u8; 32]>,
}

impl Workspace {
    pub fn new(
        spec: &SessionSpec,
        access: &am_proto::ApiAccess,
    ) -> std::result::Result<Self, Event> {
        let policy = spec.policy.as_ref();
        let mut builder = GlobSetBuilder::new();
        let bad_policy = || failure("Unsupported project file policy");
        if let Some(policy) = policy {
            for glob in &policy.denied_context_globs {
                builder.add(
                    GlobBuilder::new(glob)
                        .case_insensitive(true)
                        .build()
                        .map_err(|_| bad_policy())?,
                );
            }
        }
        let deny = builder.build().map_err(|_| bad_policy())?;
        let root = Dir::open_ambient_dir(&spec.worktree, cap_std::ambient_authority())
            .map_err(|_| failure("Working folder is unavailable"))?;
        let names = ["list_directory", "read_file", "edit_file", "run_command"]
            .into_iter()
            .filter(|name| {
                let allowed = if *name == "run_command" {
                    access.commands
                } else {
                    access.files
                };
                if !allowed {
                    return false;
                }
                if spec.permission == PermissionPolicy::ReadOnly
                    && matches!(*name, "edit_file" | "run_command")
                {
                    return false;
                }
                if *name == "run_command" && (!deny.is_empty() || spec.approver.is_none()) {
                    return false;
                }
                policy.is_none_or(|p| {
                    let matches = |rule: &String| rule == "*" || rule.eq_ignore_ascii_case(name);
                    !p.denied_tools.iter().any(matches)
                        && (p.allowed_tools.is_empty() || p.allowed_tools.iter().any(matches))
                })
            })
            .collect();
        Ok(Self {
            root,
            names,
            deny,
            reads: HashMap::new(),
        })
    }

    fn path(&self, name: &str, create: bool) -> Result<PathBuf> {
        if name == "." {
            return Ok(PathBuf::from("."));
        }
        if name.is_empty()
            || name.len() > 1024
            || name.contains(['\\', ':', '~'])
            || name.chars().any(char::is_control)
        {
            return Err(INVALID);
        }
        let mut path = PathBuf::new();
        for part in Path::new(name).components() {
            let Component::Normal(value) = part else {
                return Err(INVALID);
            };
            let s = value.to_string_lossy().to_ascii_lowercase();
            let base = s.split('.').next().unwrap_or_default();
            if s.starts_with('.')
                || s.ends_with([' ', '.'])
                || s.ends_with(".pem")
                || s.ends_with(".key")
                || matches!(
                    s.as_str(),
                    "creds.md" | "credentials" | "id_rsa" | "id_ed25519" | "secrets.json"
                )
                || matches!(base, "con" | "nul" | "aux" | "prn" | "conin$" | "conout$")
                || (base.len() == 4
                    && (base.starts_with("com") || base.starts_with("lpt"))
                    && base.as_bytes()[3].is_ascii_digit())
            {
                return Err(INVALID);
            }
            path.push(value);
            if self.deny.is_match(&path) || self.deny.is_match(value) {
                return Err(DENIED);
            }
            match self.root.symlink_metadata(&path) {
                Ok(meta) if meta.is_symlink() || !(meta.is_file() || meta.is_dir()) => {
                    return Err(INVALID)
                }
                Err(e)
                    if !(create
                        && e.kind() == std::io::ErrorKind::NotFound
                        && path == Path::new(name)) =>
                {
                    return Err(IO)
                }
                _ => {}
            }
        }
        if path.as_os_str().is_empty() {
            return Err(INVALID);
        }
        Ok(path)
    }

    fn read(&self, path: &Path) -> Result<String> {
        let f = self.root.open(path).map_err(|_| IO)?;
        if !f
            .metadata()
            .is_ok_and(|m| m.is_file() && m.len() <= SIZE as u64)
        {
            return Err(IO);
        }
        let mut text = String::new();
        f.take(SIZE as u64 + 1)
            .read_to_string(&mut text)
            .map_err(|_| IO)?;
        if text.len() > SIZE || text.contains('\0') {
            return Err(IO);
        }
        Ok(text)
    }

    fn edit(&mut self, path: &Path, old: &str, new: &str) -> Result<ChangeKind> {
        if new.len() > SIZE || new.contains('\0') || old == new {
            return Err(INVALID);
        }
        let create = old.is_empty();
        let original = if create {
            String::new()
        } else {
            self.read(path)?
        };
        let replacement = if create {
            new.to_owned()
        } else {
            let hash: [u8; 32] = Sha256::digest(original.as_bytes()).into();
            if self.reads.get(path) != Some(&hash) {
                return Err(CHANGED);
            }
            if original.find(old).is_none() || original.find(old) != original.rfind(old) {
                return Err(
                    "old_text must match exactly once. Read the file and use more context.",
                );
            }
            original.replacen(old, new, 1)
        };
        if replacement.len() > SIZE {
            return Err("File too large");
        }
        let dir = &self.root;
        let temp = path.with_file_name(format!(".iaw-{}.tmp", am_proto::new_id()));
        let mut file = dir
            .open_with(&temp, OpenOptions::new().write(true).create_new(true))
            .map_err(|_| IO)?;
        let result = (|| {
            if !create {
                let permissions = dir.metadata(path).map_err(|_| IO)?.permissions();
                if permissions.readonly() {
                    return Err(DENIED);
                }
                file.set_permissions(permissions).map_err(|_| IO)?;
            }
            file.write_all(replacement.as_bytes()).map_err(|_| IO)?;
            file.sync_all().map_err(|_| IO)?;
            drop(file);
            if create {
                // Refuse to overwrite any existing target, including an empty file.
                dir.hard_link(&temp, dir, path)
                    .map_err(|_| "Cannot create file. Check whether it already exists.")?;
                Ok(ChangeKind::Created)
            } else {
                if self.read(path)? != original {
                    return Err(CHANGED);
                }
                dir.rename(&temp, dir, path).map_err(|_| IO)?;
                Ok(ChangeKind::Modified)
            }
        })();
        if create || result.is_err() {
            let _ = dir.remove_file(&temp);
        }
        let change = result?;
        self.reads.insert(
            path.to_owned(),
            Sha256::digest(replacement.as_bytes()).into(),
        );
        Ok(change)
    }

    fn list(&self, path: &Path) -> Result<String> {
        let mut entries = vec![];
        for entry in self
            .root
            .read_dir(path)
            .map_err(|_| IO)?
            .take(1000)
            .flatten()
        {
            let name = entry.file_name().to_string_lossy().into_owned();
            let rel = path.join(&name).to_string_lossy().replace('\\', "/");
            if self.path(rel.trim_start_matches("./"), false).is_ok() {
                entries.push(if entry.file_type().is_ok_and(|t| t.is_dir()) {
                    format!("{name}/")
                } else {
                    name
                });
            }
        }
        entries.sort();
        Ok(entries.join("\n").chars().take(16384).collect())
    }

    async fn execute(
        &mut self,
        spec: &SessionSpec,
        call: &Call,
        tx: &mpsc::Sender<Event>,
    ) -> Result<(bool, String)> {
        if !self.names.contains(&call.name.as_str()) {
            return Err(INVALID);
        }
        let action: Action = serde_json::from_value(json!({"name":call.name,"args":call.args}))
            .map_err(|_| INVALID)?;
        let (kind, command) = match &action {
            Action::RunCommand { command } => {
                if command.is_empty()
                    || command[0].is_empty()
                    || command.len() > 128
                    || command.iter().any(|a| a.chars().any(char::is_control))
                    || command.iter().map(String::len).sum::<usize>() > 8192
                {
                    return Err(INVALID);
                }
                (ApprovalKind::Command, Some(command.clone()))
            }
            Action::EditFile { .. } => (ApprovalKind::FileChange, None),
            _ => (ApprovalKind::Tool, None),
        };
        if spec.permission == PermissionPolicy::Ask || kind == ApprovalKind::Command {
            let decision = spec
                .approver
                .as_ref()
                .ok_or(DENIED)?
                .ask(ApprovalAsk {
                    kind,
                    tool_name: call.name.clone(),
                    command,
                    cwd: Some(spec.worktree.display().to_string()),
                    input: call.args.clone(),
                    reason: Some(
                        if kind == ApprovalKind::Command {
                            "Runs on the host. Output is sent to this API provider."
                        } else {
                            "Project data is shared with this API provider."
                        }
                        .into(),
                    ),
                })
                .await;
            if decision == ApprovalDecision::Abort {
                return Err("Aborted by user");
            }
            if !decision.is_allow() {
                return Err(DENIED);
            }
        }
        match action {
            Action::ListDirectory { path } => {
                self.list(&self.path(&path, false)?).map(|s| (true, s))
            }
            Action::ReadFile { path } => {
                let path = self.path(&path, false)?;
                let text = self.read(&path)?;
                self.reads
                    .insert(path, Sha256::digest(text.as_bytes()).into());
                Ok((true, text))
            }
            Action::EditFile {
                path,
                old_text,
                new_text,
            } => {
                let path = self.path(&path, old_text.is_empty())?;
                let change = self.edit(&path, &old_text, &new_text)?;
                tx.send(Event::FileChanged { path, change })
                    .await
                    .map_err(|_| "Session ended")?;
                Ok((true, "Edit saved".into()))
            }
            Action::RunCommand { command } => run(spec, &command).await,
        }
    }

    pub async fn invoke(
        &mut self,
        spec: &SessionSpec,
        call: Call,
        tx: &mpsc::Sender<Event>,
    ) -> std::result::Result<(String, bool, String), Event> {
        let id = Some(am_proto::new_id());
        let input = if call.name == "run_command" {
            json!({"command":call.args["command"]})
        } else {
            json!({"path":call.args["path"]})
        };
        tx.send(Event::ToolUse {
            call_id: id.clone(),
            name: call.name.clone(),
            input,
        })
        .await
        .map_err(|_| failure("Session ended"))?;
        let result = self.execute(spec, &call, tx).await;
        let ok = matches!(result, Ok((true, _)));
        let summary = match &result {
            Ok((true, _)) => format!("{} succeeded", call.name),
            Ok((false, _)) => format!("{} failed", call.name),
            Err(e) => format!("{}: {e}", call.name),
        };
        tx.send(Event::ToolResult {
            call_id: id,
            ok,
            summary,
        })
        .await
        .map_err(|_| failure("Session ended"))?;
        if matches!(result, Err("Aborted by user")) {
            return Err(failure("Aborted by user"));
        }
        Ok((
            call.id,
            ok,
            result.map(|(_, text)| text).unwrap_or_else(str::to_owned),
        ))
    }
}

// Drop runs on cancellation as well as a timeout. End the command group, not just the shell.
struct Running(AsyncGroupChild, bool);
impl Drop for Running {
    fn drop(&mut self) {
        if !self.1 {
            let _ = self.0.start_kill();
        }
    }
}
async fn output(mut pipe: impl AsyncRead + Unpin) -> std::io::Result<String> {
    let mut buffer = [0; 4096];
    let mut out = Vec::new();
    let mut truncated = false;
    loop {
        let n = pipe.read(&mut buffer).await?;
        if n == 0 {
            break;
        }
        let keep = n.min(16384 - out.len());
        out.extend_from_slice(&buffer[..keep]);
        truncated |= keep < n;
    }
    let mut text = String::from_utf8_lossy(&out).into_owned();
    if truncated {
        text.push_str("\n[output truncated]");
    }
    Ok(text)
}

async fn run(spec: &SessionSpec, argv: &[String]) -> Result<(bool, String)> {
    let mut cmd = Command::new(&argv[0]);
    cmd.args(&argv[1..])
        .current_dir(&spec.worktree)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .env_clear()
        .kill_on_drop(true);
    #[cfg(windows)]
    cmd.creation_flags(0x08000000);
    for key in [
        "PATH",
        "SystemRoot",
        "ComSpec",
        "PATHEXT",
        "TEMP",
        "TMP",
        "TMPDIR",
        "HOME",
        "USERPROFILE",
        "LANG",
        "LOCALAPPDATA",
        "APPDATA",
        "CARGO_HOME",
        "RUSTUP_HOME",
    ] {
        if spec.policy.as_ref().is_some_and(|p| {
            !p.env_allowlist.is_empty() && !p.env_allowlist.iter().any(|k| k == key)
        }) {
            continue;
        }
        if let Some(v) = std::env::var_os(key) {
            cmd.env(key, v);
        }
    }
    let mut child = Running(
        cmd.group()
            .kill_on_drop(true)
            .spawn()
            .map_err(|_| "Failed to start command")?,
        false,
    );
    let stdout = child.0.inner().stdout.take().ok_or(IO)?;
    let stderr = child.0.inner().stderr.take().ok_or(IO)?;
    let (status, out, err) = tokio::time::timeout(Duration::from_secs(60), async {
        tokio::try_join!(child.0.wait(), output(stdout), output(stderr))
    })
    .await
    .map_err(|_| "Command timed out")?
    .map_err(|_| "Command failed")?;
    child.1 = true;
    Ok((status.success(), format!("{status}\n{out}\n{err}")))
}

#[cfg(test)]
mod tests;
