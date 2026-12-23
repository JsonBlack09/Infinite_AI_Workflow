//! The daemon as a process: one per data folder, and none without its client.

use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::time::{Duration, Instant};

use am_daemon::instance::ALREADY_RUNNING;

struct Folder(PathBuf);

impl Drop for Folder {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

fn start(folder: &Path, name: &str) -> Child {
    Command::new(env!("CARGO_BIN_EXE_am-daemon"))
        .env("OCTOAI_INFINITE_DATA_DIR", folder)
        .env("OCTOAI_INFINITE_DAEMON_PORT", "0")
        .env("OCTOAI_INFINITE_STOP_WITH_PARENT", "1")
        .env("OCTOAI_INFINITE_INSTANCE", name)
        .env("OCTOAI_INFINITE_HOST_VERSION", "1.2.3")
        .stdin(Stdio::piped())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .unwrap()
}

fn wait<T>(what: &str, mut ready: impl FnMut() -> Option<T>) -> T {
    let deadline = Instant::now() + Duration::from_secs(30);
    while Instant::now() < deadline {
        if let Some(value) = ready() {
            return value;
        }
        std::thread::sleep(Duration::from_millis(20));
    }
    panic!("{what} took too long");
}

/// The address that the daemon called `name` has published.
fn endpoint(folder: &Path, name: &str) -> serde_json::Value {
    wait("the start", || {
        let text = std::fs::read_to_string(folder.join("daemon.json")).ok()?;
        let endpoint: serde_json::Value = serde_json::from_str(&text).ok()?;
        (endpoint["instance"] == name).then_some(endpoint)
    })
}

fn exit_code(child: &mut Child) -> Option<i32> {
    wait("the end", || child.try_wait().unwrap()).code()
}

#[test]
fn a_second_daemon_steps_back_and_a_lonely_one_ends() {
    let folder =
        Folder(std::env::temp_dir().join(format!("octoai-infinite-one-{}", am_proto::new_id())));
    std::fs::create_dir_all(&folder.0).unwrap();
    let mut first = start(&folder.0, "first");
    let address = endpoint(&folder.0, "first");
    assert_eq!(address["version"], "1.2.3");
    assert_eq!(address["pid"], first.id());

    let mut second = start(&folder.0, "second");
    assert_eq!(exit_code(&mut second), Some(ALREADY_RUNNING));
    assert_eq!(endpoint(&folder.0, "first"), address);

    // The client is gone, so its end of the input closes.
    drop(first.stdin.take());
    assert_eq!(exit_code(&mut first), Some(0));

    let mut third = start(&folder.0, "third");
    endpoint(&folder.0, "third");
    drop(third.stdin.take());
    assert_eq!(exit_code(&mut third), Some(0));
}
