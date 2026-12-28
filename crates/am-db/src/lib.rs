//! SQLite persistence layer for Infinite AI Workflow (sqlx + runtime queries).
//!
//! Exposes a [`Db`] handle and a set of repository modules. The orchestrator
//! core depends on these functions rather than embedding SQL.

use std::path::Path;

use sha2::{Digest, Sha384};
use sqlx::sqlite::{SqliteConnectOptions, SqliteJournalMode, SqlitePoolOptions};
use sqlx::SqlitePool;

pub mod repos;
mod storage;

/// Errors surfaced by the persistence layer.
#[derive(Debug, thiserror::Error)]
pub enum DbError {
    #[error("storage error: {0}")]
    Storage(#[from] std::io::Error),
    #[error("database error: {0}")]
    Sqlx(#[from] sqlx::Error),
    #[error("migration error: {0}")]
    Migrate(#[from] sqlx::migrate::MigrateError),
    #[error("invalid stored enum value: {0}")]
    InvalidEnum(String),
    #[error("json error: {0}")]
    Serde(String),
    #[error("not found")]
    NotFound,
}

/// A connection pool plus the schema, ready to use.
#[derive(Clone)]
pub struct Db {
    pub pool: SqlitePool,
}

impl Db {
    /// Open (creating if needed) the SQLite database at `path`, applying all
    /// migrations. The parent directory must already exist.
    pub async fn connect(path: &Path) -> Result<Self, DbError> {
        // WAL lets readers proceed alongside the single writer; NORMAL sync is
        // durable-enough under WAL (a crash can lose the last transactions but
        // never corrupts). The busy timeout absorbs writer contention instead
        // of surfacing SQLITE_BUSY to hot paths, and the negative cache_size
        // is KiB of page cache per connection.
        let opts = SqliteConnectOptions::new()
            .filename(path)
            .create_if_missing(true)
            .foreign_keys(true)
            .journal_mode(SqliteJournalMode::Wal)
            .synchronous(sqlx::sqlite::SqliteSynchronous::Normal)
            .busy_timeout(std::time::Duration::from_secs(5))
            .pragma("cache_size", "-64000");

        let pool = SqlitePoolOptions::new()
            .max_connections(16)
            .connect_with(opts)
            .await?;

        Self::migrate(&pool).await?;
        Ok(Self { pool })
    }

    /// In-memory database for tests.
    pub async fn connect_in_memory() -> Result<Self, DbError> {
        let opts = SqliteConnectOptions::new()
            .in_memory(true)
            .foreign_keys(true);
        let pool = SqlitePoolOptions::new()
            .max_connections(1)
            .connect_with(opts)
            .await?;
        Self::migrate(&pool).await?;
        Ok(Self { pool })
    }

    async fn migrate(pool: &SqlitePool) -> Result<(), DbError> {
        let migrator = sqlx::migrate!("./migrations");
        reconcile_line_endings(pool, &migrator).await?;
        migrator.run(pool).await?;
        // Additive fork columns keep earlier builds able to open the database.
        if sqlx::query_scalar::<_, i64>(
            "SELECT count(*) FROM pragma_table_info('agent_threads') WHERE name='account_route'",
        )
        .fetch_one(pool)
        .await?
            == 0
        {
            sqlx::query("ALTER TABLE agent_threads ADD COLUMN account_route TEXT")
                .execute(pool)
                .await?;
        }
        ensure_fork_indexes(pool).await?;
        Ok(())
    }
}

/// Indexes this fork adds. They are deliberately not a migration: a migration
/// the upstream build does not know would stop it from opening the database, so
/// nobody could go back to it. An extra index is invisible to every version.
async fn ensure_fork_indexes(pool: &SqlitePool) -> Result<(), sqlx::Error> {
    sqlx::query("CREATE INDEX IF NOT EXISTS idx_usage_ledger_run ON usage_ledger(run_id)")
        .execute(pool)
        .await?;
    // Lets the newest page of a long transcript be read without sorting all of it.
    sqlx::query(
        "CREATE INDEX IF NOT EXISTS idx_octoai_infinite_fork_messages_thread_ts \
         ON agent_thread_messages(thread_id, ts)",
    )
    .execute(pool)
    .await?;
    // Finds the notices of one conversation. It fails if any stored payload is
    // not JSON. The query then reads the whole table, which is only slower.
    let _ = sqlx::query(
        "CREATE INDEX IF NOT EXISTS idx_octoai_infinite_fork_events_thread_ts \
         ON events(json_extract(payload_json, '$.thread_id'), ts)",
    )
    .execute(pool)
    .await;
    Ok(())
}

/// SQLx checksums migration bytes, including line endings. A database created
/// by a Windows build can therefore reject the same migration embedded by a
/// Unix build (or vice versa). Repair only checksums whose SQL is identical
/// after CRLF/LF normalization; real migration edits still fail validation.
async fn reconcile_line_endings(
    pool: &SqlitePool,
    migrator: &sqlx::migrate::Migrator,
) -> Result<(), sqlx::Error> {
    let table_exists: Option<(String,)> = sqlx::query_as(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = '_sqlx_migrations'",
    )
    .fetch_optional(pool)
    .await?;
    if table_exists.is_none() {
        return Ok(());
    }

    let applied: Vec<(i64, Vec<u8>)> =
        sqlx::query_as("SELECT version, checksum FROM _sqlx_migrations")
            .fetch_all(pool)
            .await?;
    for (version, stored) in applied {
        let Some(migration) = migrator.iter().find(|item| item.version == version) else {
            continue;
        };
        if stored == migration.checksum.as_ref() {
            continue;
        }
        if matches_sql(&migration.sql, &stored) {
            sqlx::query("UPDATE _sqlx_migrations SET checksum = ? WHERE version = ?")
                .bind(migration.checksum.as_ref())
                .bind(version)
                .execute(pool)
                .await?;
        }
    }
    Ok(())
}

fn matches_sql(sql: &str, stored: &[u8]) -> bool {
    let lf = sql.replace("\r\n", "\n").replace('\r', "\n");
    let crlf = lf.replace('\n', "\r\n");
    [lf.as_bytes(), crlf.as_bytes()]
        .iter()
        .any(|bytes| Sha384::digest(bytes).as_slice() == stored)
}

#[cfg(test)]
mod migration_tests {
    use super::*;

    #[tokio::test]
    async fn upgrade_recovers_followups_but_preserves_retries_and_remote_work() {
        let pool = SqlitePoolOptions::new()
            .max_connections(1)
            .connect_with(
                SqliteConnectOptions::new()
                    .in_memory(true)
                    .foreign_keys(true),
            )
            .await
            .unwrap();
        let migrations = sqlx::migrate!("./migrations");
        for migration in migrations.iter().filter(|m| m.version < 37) {
            sqlx::raw_sql(&migration.sql).execute(&pool).await.unwrap();
        }
        sqlx::raw_sql(r#"
            INSERT INTO agent_threads(id,title,status,created_at,updated_at)
            VALUES ('local','Local','paused','1','1'),('busy','Busy','running','1','1'),('remote','Remote','review','1','1');
            INSERT INTO agent_turns(id,thread_id,agent_kind,status,started_at) VALUES ('turn','busy','codex','running','1');
            INSERT INTO agent_thread_messages(id,thread_id,turn_id,role,type,content_json,ts)
            VALUES ('original','busy','turn','user','user_message','{"text":"start","client_message_id":"current"}','1');
            UPDATE agent_threads SET active_request_id='original' WHERE id='busy';
            INSERT INTO cloud_runs(id,thread_id,agent_kind,status,launched_at) VALUES ('run','remote','codex','running','1');
            INSERT INTO queued_turns(id,thread_id,agent_kind,message,created_at,client_message_id,echo_user_message) VALUES
                ('old','local','codex','later

<octoai-attachments>[{"name":"log.txt","mime":"text/plain","data":"eA=="}]</octoai-attachments>','1',NULL,1),
                ('next','local','codex','another','2','client-2',1),
                ('hidden','local','codex','retry','3',NULL,0),
                ('follow','busy','codex','future','4','client-3',1),
                ('retry','busy','codex','start','5','current',1),
                ('cloud','remote','codex','instruction','6',NULL,1);
            INSERT INTO events(id,kind,payload_json,ts) VALUES
                ('one','thread.message_queued','{"queue_id":"follow"}','1'),
                ('two','thread.message_queued','{"queue_id":"retry"}','2'),
                ('three','thread.message_queued','{"queue_id":"cloud"}','3');
        "#).execute(&pool).await.unwrap();
        let upgrade = migrations.iter().find(|m| m.version == 37).unwrap();
        sqlx::raw_sql(&upgrade.sql).execute(&pool).await.unwrap();
        let recovered: Vec<(String, String, String, bool)> = sqlx::query_as(
            "SELECT client_message_id,body,files,paused FROM chat_queue_items JOIN chat_queues USING(thread_id)
             ORDER BY thread_id,position",
        ).fetch_all(&pool).await.unwrap();
        assert_eq!(
            recovered,
            vec![
                ("client-3".into(), "future".into(), "".into(), true),
                ("old".into(), "later".into(), "log.txt".into(), true),
                ("client-2".into(), "another".into(), "".into(), true),
            ]
        );
        let retained: Vec<String> = sqlx::query_scalar("SELECT id FROM queued_turns ORDER BY id")
            .fetch_all(&pool)
            .await
            .unwrap();
        assert_eq!(retained, ["cloud", "hidden", "retry"]);
    }

    #[tokio::test]
    async fn repairs_only_line_ending_checksum_changes() {
        let pool = SqlitePoolOptions::new()
            .max_connections(1)
            .connect_with(SqliteConnectOptions::new().in_memory(true))
            .await
            .unwrap();
        let migrator = sqlx::migrate!("./migrations");
        migrator.run(&pool).await.unwrap();

        let migration = migrator.iter().find(|item| item.version == 21).unwrap();
        let crlf = migration
            .sql
            .replace("\r\n", "\n")
            .replace('\r', "\n")
            .replace('\n', "\r\n");
        let alternate = Sha384::digest(crlf.as_bytes()).to_vec();
        sqlx::query("UPDATE _sqlx_migrations SET checksum = ? WHERE version = 21")
            .bind(alternate)
            .execute(&pool)
            .await
            .unwrap();

        reconcile_line_endings(&pool, &migrator).await.unwrap();
        migrator.run(&pool).await.unwrap();
    }

    #[tokio::test]
    async fn preserves_real_migration_mismatches() {
        let pool = SqlitePoolOptions::new()
            .max_connections(1)
            .connect_with(SqliteConnectOptions::new().in_memory(true))
            .await
            .unwrap();
        let migrator = sqlx::migrate!("./migrations");
        migrator.run(&pool).await.unwrap();
        sqlx::query("UPDATE _sqlx_migrations SET checksum = X'010203' WHERE version = 21")
            .execute(&pool)
            .await
            .unwrap();

        reconcile_line_endings(&pool, &migrator).await.unwrap();
        assert!(migrator.run(&pool).await.is_err());
    }
}
