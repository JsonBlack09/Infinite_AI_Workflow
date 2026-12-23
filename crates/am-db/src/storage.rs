use super::{matches_sql, Db, DbError};
use sqlx::sqlite::{SqliteConnectOptions, SqlitePoolOptions};
use sqlx::SqlitePool;
use std::{fs, io, path::Path};

const DATABASE: &str = "octoai-infinite.db";

impl Db {
    /// Called under the daemon's data directory lock. Keep the original file
    /// intact and publish the upgraded database only after SQLx validates it.
    pub async fn open_data_dir(dir: &Path) -> Result<Self, DbError> {
        let target = dir.join(DATABASE);
        if !target.try_exists()? {
            let mut previous = None;
            for entry in fs::read_dir(dir)? {
                let entry = entry?;
                let path = entry.path();
                if path.extension().is_none_or(|ext| ext != "db") || !entry.file_type()?.is_file() {
                    continue;
                }
                let Some(stem) = path.file_stem().and_then(|s| s.to_str()) else {
                    continue;
                };
                if stem.is_empty() || !stem.bytes().all(|c| c.is_ascii_lowercase()) {
                    continue;
                }
                let source = SqlitePoolOptions::new()
                    .max_connections(1)
                    .connect_with(SqliteConnectOptions::new().filename(&path).read_only(true))
                    .await?;
                if !has_table(&source, "_sqlx_migrations").await? {
                    continue;
                }
                if previous.is_some() {
                    return Err(io::Error::new(
                        io::ErrorKind::InvalidData,
                        "Cannot identify a unique compatible chat database",
                    )
                    .into());
                }
                previous = Some((source, stem.to_owned()));
            }
            if let Some((source, stem)) = previous {
                let stage = dir.join(format!("upgrade-{}.tmp", am_proto::new_id()));
                let result = upgrade_copy(&source, &stage, &stem).await;
                source.close().await;
                if let Err(error) = result {
                    let _ = fs::remove_file(&stage);
                    return Err(error);
                }
                fs::rename(stage, &target)?;
            }
        }
        Self::connect(&target).await
    }
}

async fn has_table(pool: &SqlitePool, name: &str) -> Result<bool, sqlx::Error> {
    sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name=?)")
        .bind(name)
        .fetch_one(pool)
        .await
}

async fn upgrade_copy(source: &SqlitePool, stage: &Path, stem: &str) -> Result<(), DbError> {
    // SQLite takes a consistent snapshot including committed WAL pages.
    sqlx::query("VACUUM INTO ?")
        .bind(stage.to_string_lossy().as_ref())
        .execute(source)
        .await?;
    let copy = SqlitePoolOptions::new()
        .max_connections(1)
        .connect_with(SqliteConnectOptions::new().filename(stage))
        .await?;
    let result = upgrade_schema(&copy, stem).await;
    copy.close().await;
    result
}

async fn upgrade_schema(copy: &SqlitePool, stem: &str) -> Result<(), DbError> {
    // Earlier builds used the database stem in the schema comment and the
    // attachment envelope. Reconstruct only those changes, then check the full
    // SQLx checksum before accepting either migration.
    let mut title = stem.to_owned();
    title[..1].make_ascii_uppercase();
    for migration in sqlx::migrate!("./migrations")
        .iter()
        .filter(|m| matches!(m.version, 1 | 37))
    {
        let stored: Option<Vec<u8>> = sqlx::query_scalar(
            "SELECT checksum FROM _sqlx_migrations WHERE version=? AND success=1",
        )
        .bind(migration.version)
        .fetch_optional(copy)
        .await?;
        if migration.version == 37 && stored.is_none() {
            continue;
        }
        let earlier = if migration.version == 1 {
            migration.sql.replacen("OctoAI-Infinite", &title, 1)
        } else {
            migration
                .sql
                .replace("octoai-attachments", &format!("{stem}-attachments"))
        };
        if !stored.is_some_and(|checksum| matches_sql(&earlier, &checksum)) {
            return Err(sqlx::migrate::MigrateError::VersionMismatch(migration.version).into());
        }
        sqlx::query("UPDATE _sqlx_migrations SET checksum=? WHERE version=?")
            .bind(migration.checksum.as_ref())
            .bind(migration.version)
            .execute(copy)
            .await?;
    }
    // Convert before running migration 37 on installations without a queue.
    for (table, column) in [
        ("queued_turns", "message"),
        ("agent_thread_messages", "content_json"),
        ("agent_threads", "objective"),
        ("chat_queue_items", "attachments"),
    ] {
        if has_table(copy, table).await? {
            sqlx::query(&format!(
                "UPDATE {table} SET {column}=replace(replace({column},?1,'<octoai-attachments>'),?2,'</octoai-attachments>')
                 WHERE instr({column},?1)>0 AND instr({column},?2)>0"
            )).bind(format!("<{stem}-attachments>")).bind(format!("</{stem}-attachments>"))
                .execute(copy).await?;
        }
    }
    // Do not keep two copies of each transcript index after the upgrade.
    for kind in ["messages", "events"] {
        sqlx::query(&format!(
            "DROP INDEX IF EXISTS idx_{stem}_fork_{kind}_thread_ts"
        ))
        .execute(copy)
        .await?;
    }
    Db::migrate(copy).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use sha2::{Digest, Sha384};

    #[tokio::test]
    async fn upgrades_once_including_wal_and_keeps_source_intact() {
        let dir = std::env::temp_dir().join(am_proto::new_id());
        fs::create_dir(&dir).unwrap();
        let old = Db::connect(&dir.join("previous.db")).await.unwrap();
        let old_tag = "<previous-attachments>[]</previous-attachments>";
        sqlx::query(
            "INSERT INTO agent_threads(id,title,status,created_at,updated_at,objective)
                    VALUES('chat','Test','paused','1','1',?)",
        )
        .bind(old_tag)
        .execute(&old.pool)
        .await
        .unwrap();
        // A filename alone must never suffice to import a different database.
        assert!(Db::open_data_dir(&dir).await.is_err());
        assert!(!dir.join(DATABASE).exists());
        for migration in sqlx::migrate!("./migrations")
            .iter()
            .filter(|m| matches!(m.version, 1 | 37))
        {
            let sql = migration
                .sql
                .replace("OctoAI-Infinite", "Previous")
                .replace("octoai-attachments", "previous-attachments")
                .replace("\r\n", "\n")
                .replace('\n', "\r\n");
            sqlx::query("UPDATE _sqlx_migrations SET checksum=? WHERE version=?")
                .bind(Sha384::digest(sql.as_bytes()).to_vec())
                .bind(migration.version)
                .execute(&old.pool)
                .await
                .unwrap();
        }
        let current = Db::open_data_dir(&dir).await.unwrap();
        for (pool, expected) in [
            (&old.pool, old_tag),
            (&current.pool, "<octoai-attachments>[]</octoai-attachments>"),
        ] {
            let text: String = sqlx::query_scalar("SELECT objective FROM agent_threads")
                .fetch_one(pool)
                .await
                .unwrap();
            assert_eq!(text, expected);
        }
        sqlx::query("UPDATE agent_threads SET title='Edited'")
            .execute(&current.pool)
            .await
            .unwrap();
        old.pool.close().await;
        current.pool.close().await;
        let next = Db::open_data_dir(&dir).await.unwrap();
        let title: String = sqlx::query_scalar("SELECT title FROM agent_threads")
            .fetch_one(&next.pool)
            .await
            .unwrap();
        assert_eq!(title, "Edited");
        next.pool.close().await;
        // Windows may keep the WAL handles until the SQLx workers exit.
        for _ in 0..50 {
            match fs::remove_dir_all(&dir) {
                Ok(()) => return,
                Err(e) if cfg!(windows) && e.raw_os_error() == Some(32) => {
                    tokio::time::sleep(std::time::Duration::from_millis(20)).await;
                }
                Err(e) => panic!("Failed to clean up test storage: {e}"),
            }
        }
        fs::remove_dir_all(dir).unwrap();
    }
}
