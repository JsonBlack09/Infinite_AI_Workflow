use sqlx::SqlitePool;

use crate::DbError;

/// Read a key/value setting, if present.
pub async fn get(pool: &SqlitePool, key: &str) -> Result<Option<String>, DbError> {
    let row: Option<(String,)> = sqlx::query_as("SELECT value FROM settings WHERE key = ?")
        .bind(key)
        .fetch_optional(pool)
        .await?;
    Ok(row.map(|r| r.0))
}

/// All settings whose key starts with `prefix`, with the rest of the key.
pub async fn list_prefixed(
    pool: &SqlitePool,
    prefix: &str,
) -> Result<Vec<(String, String)>, DbError> {
    Ok(sqlx::query_as(
        "SELECT substr(key, length(?1) + 1), value FROM settings \
         WHERE substr(key, 1, length(?1)) = ?1",
    )
    .bind(prefix)
    .fetch_all(pool)
    .await?)
}

pub async fn delete(pool: &SqlitePool, key: &str) -> Result<(), DbError> {
    sqlx::query("DELETE FROM settings WHERE key = ?")
        .bind(key)
        .execute(pool)
        .await?;
    Ok(())
}

/// Upsert a key/value setting.
pub async fn set(pool: &SqlitePool, key: &str, value: &str) -> Result<(), DbError> {
    sqlx::query(
        "INSERT INTO settings (key, value) VALUES (?, ?) \
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    )
    .bind(key)
    .bind(value)
    .execute(pool)
    .await?;
    Ok(())
}
