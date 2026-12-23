//! One service per data folder, and none without its client.
//!
//! Two services on the same folder would continue the same chats at the same
//! time, in the same working copies and with the same single-use sign-ins.

use std::fs::{File, OpenOptions, TryLockError};
use std::io;
use std::path::Path;
use std::time::{Duration, Instant};

/// Exit code of a service that found another one on its data folder.
pub const ALREADY_RUNNING: i32 = 75;

/// The right to work with a data folder. The system takes it back when the
/// process ends, in whatever way that happens.
#[derive(Debug)]
pub struct InstanceLock {
    _file: File,
}

/// `None` when another service works with the folder. One that is about to end
/// gets some `patience`.
pub async fn lock_data_dir(
    data_dir: &Path,
    patience: Duration,
) -> io::Result<Option<InstanceLock>> {
    let file = OpenOptions::new()
        .create(true)
        .truncate(false)
        .write(true)
        .open(data_dir.join("daemon.lock"))?;
    let deadline = Instant::now() + patience;
    loop {
        match file.try_lock() {
            Ok(()) => return Ok(Some(InstanceLock { _file: file })),
            Err(TryLockError::Error(error)) => return Err(error),
            Err(TryLockError::WouldBlock) if Instant::now() >= deadline => return Ok(None),
            Err(TryLockError::WouldBlock) => tokio::time::sleep(Duration::from_millis(50)).await,
        }
    }
}

/// Ends this process as soon as its client is gone. The client keeps the other
/// end of the standard input, and never writes to it. Chats that were running
/// continue with the next service.
pub fn stop_with_parent() {
    std::thread::spawn(|| {
        let _ = io::copy(&mut io::stdin().lock(), &mut io::sink());
        std::process::exit(0);
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn only_one_service_works_with_a_folder() {
        let dir = std::env::temp_dir().join(format!("octoai-infinite-lock-{}", am_proto::new_id()));
        std::fs::create_dir_all(&dir).unwrap();
        let first = lock_data_dir(&dir, Duration::ZERO).await.unwrap();
        assert!(first.is_some());
        let second = lock_data_dir(&dir, Duration::ZERO).await.unwrap();
        assert!(second.is_none());

        // A service that starts while the old one ends takes over.
        let waiting = lock_data_dir(&dir, Duration::from_secs(10));
        let ending = async {
            tokio::time::sleep(Duration::from_millis(100)).await;
            drop(first);
        };
        let (third, ()) = tokio::join!(waiting, ending);
        assert!(third.unwrap().is_some());
        let _ = std::fs::remove_dir_all(&dir);
    }
}
