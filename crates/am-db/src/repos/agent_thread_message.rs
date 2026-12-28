use am_proto::AgentThreadEvent;
use chrono::{DateTime, Utc};
use sqlx::SqlitePool;

use crate::DbError;

#[derive(sqlx::FromRow)]
struct MessageRow {
    id: String,
    thread_id: String,
    turn_id: String,
    role: String,
    #[sqlx(rename = "type")]
    kind: String,
    content_json: String,
    ts: DateTime<Utc>,
}

pub async fn insert(pool: &SqlitePool, ev: &AgentThreadEvent) -> Result<(), DbError> {
    let content = serde_json::json!({
        "text": ev.text,
        "data": ev.data,
        "client_message_id": ev.client_message_id,
    });
    let content_json = serde_json::to_string(&content).unwrap_or_else(|_| "{}".into());
    sqlx::query(
        "INSERT INTO agent_thread_messages (id, thread_id, turn_id, role, type, content_json, ts) \
         VALUES (?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(&ev.id)
    .bind(&ev.thread_id)
    .bind(&ev.turn_id)
    .bind(&ev.role)
    .bind(&ev.kind)
    .bind(&content_json)
    .bind(ev.ts)
    .execute(pool)
    .await?;
    Ok(())
}

/// Insert a transcript event or replace its mutable content. Streaming uses a
/// stable event id so many provider deltas remain one persisted chat message.
pub async fn upsert(pool: &SqlitePool, ev: &AgentThreadEvent) -> Result<(), DbError> {
    let content = serde_json::json!({
        "text": ev.text,
        "data": ev.data,
        "client_message_id": ev.client_message_id,
    });
    let content_json = serde_json::to_string(&content).unwrap_or_else(|_| "{}".into());
    sqlx::query(
        "INSERT INTO agent_thread_messages (id, thread_id, turn_id, role, type, content_json, ts) \
         VALUES (?, ?, ?, ?, ?, ?, ?) \
         ON CONFLICT(id) DO UPDATE SET content_json = excluded.content_json",
    )
    .bind(&ev.id)
    .bind(&ev.thread_id)
    .bind(&ev.turn_id)
    .bind(&ev.role)
    .bind(&ev.kind)
    .bind(&content_json)
    .bind(ev.ts)
    .execute(pool)
    .await?;
    Ok(())
}

/// The current request for continuity across provider/account sessions, without
/// loading the entire transcript just to recover its most recent user turn.
pub async fn latest_user_message(
    pool: &SqlitePool,
    thread_id: &str,
) -> Result<Option<AgentThreadEvent>, DbError> {
    let row = sqlx::query_as::<_, MessageRow>(
        "SELECT id, thread_id, turn_id, role, type, content_json, ts \
         FROM agent_thread_messages WHERE thread_id = ? AND role = 'user' \
         ORDER BY ts DESC, rowid DESC LIMIT 1",
    )
    .bind(thread_id)
    .fetch_optional(pool)
    .await?;
    Ok(row.map(row_to_event))
}

/// The request may live in a previous part. Resolve only the saved reference
/// within the same workspace, never the latest message of a sibling chat.
pub async fn active_request(pool: &SqlitePool, thread_id: &str) -> Result<Option<String>, DbError> {
    let text = sqlx::query_scalar(
        "SELECT json_extract(m.content_json, '$.text') FROM agent_threads t
         JOIN agent_thread_messages m ON m.id = t.active_request_id
         JOIN agent_threads source ON source.id = m.thread_id
         WHERE t.id = ? AND m.type = 'user_message'
           AND coalesce(source.workspace_thread_id, source.id) = coalesce(t.workspace_thread_id, t.id)",
    )
    .bind(thread_id)
    .fetch_optional(pool)
    .await?;
    Ok(text)
}

/// Only tool names from this request and its predecessors on the same branch.
/// A queued follow-up or a different chat in the same folder must not contribute.
pub async fn request_tools(pool: &SqlitePool, thread_id: &str) -> Result<Vec<String>, DbError> {
    Ok(sqlx::query_scalar(
        "WITH RECURSIVE parts(id, parent, request) AS (
           SELECT id, continued_from, active_request_id FROM agent_threads WHERE id = ?1
           UNION
           SELECT t.id, t.continued_from, p.request FROM agent_threads t
             JOIN parts p ON t.id = p.parent AND t.active_request_id = p.request
         )
         SELECT DISTINCT CASE WHEN m.type = 'file_changed' THEN 'edit_file'
                         ELSE lower(json_extract(m.content_json, '$.text')) END
           FROM parts p JOIN agent_thread_messages m ON m.thread_id = p.id
           JOIN agent_thread_messages start ON start.id = p.request
          WHERE m.rowid > start.rowid AND m.type IN ('tool_use', 'file_changed')
            AND (m.type = 'file_changed' OR json_extract(m.content_json, '$.text') IS NOT NULL)",
    )
    .bind(thread_id)
    .fetch_all(pool)
    .await?)
}

/// Whether a message of the user is part of the transcript.
pub async fn user_has_spoken(pool: &SqlitePool, thread_id: &str) -> Result<bool, DbError> {
    let found: bool = sqlx::query_scalar(
        "SELECT EXISTS (SELECT 1 FROM agent_thread_messages WHERE thread_id = ? AND role = 'user')",
    )
    .bind(thread_id)
    .fetch_one(pool)
    .await?;
    Ok(found)
}

pub async fn list_for_thread(
    pool: &SqlitePool,
    thread_id: &str,
) -> Result<Vec<AgentThreadEvent>, DbError> {
    let rows = sqlx::query_as::<_, MessageRow>(
        "SELECT id, thread_id, turn_id, role, type, content_json, ts \
         FROM agent_thread_messages WHERE thread_id = ? ORDER BY ts ASC, rowid ASC",
    )
    .bind(thread_id)
    .fetch_all(pool)
    .await?;

    Ok(rows.into_iter().map(row_to_event).collect())
}

/// The newest `limit` events of a thread, or the newest ones older than the
/// event `before`. Oldest first, in the same order as [`list_for_thread`].
pub async fn list_page_for_thread(
    pool: &SqlitePool,
    thread_id: &str,
    limit: u32,
    before: Option<&str>,
) -> Result<Vec<AgentThreadEvent>, DbError> {
    let mut rows = match before {
        None => {
            sqlx::query_as::<_, MessageRow>(
                "SELECT id, thread_id, turn_id, role, type, content_json, ts \
                 FROM agent_thread_messages WHERE thread_id = ?1 \
                 ORDER BY ts DESC, rowid DESC LIMIT ?2",
            )
            .bind(thread_id)
            .bind(limit)
            .fetch_all(pool)
            .await?
        }
        Some(before) => {
            sqlx::query_as::<_, MessageRow>(
                "SELECT id, thread_id, turn_id, role, type, content_json, ts \
                 FROM agent_thread_messages WHERE thread_id = ?1 \
                 AND (ts, rowid) < (SELECT ts, rowid FROM agent_thread_messages WHERE id = ?2) \
                 ORDER BY ts DESC, rowid DESC LIMIT ?3",
            )
            .bind(thread_id)
            .bind(before)
            .bind(limit)
            .fetch_all(pool)
            .await?
        }
    };
    rows.reverse();
    Ok(rows.into_iter().map(row_to_event).collect())
}

/// Public dialogue only. The local transcript stays authoritative. A snapshot
/// references the last included event rather than a mutable byte offset.
#[derive(sqlx::FromRow, Debug)]
pub struct DialogueLine {
    pub seq: i64,
    pub id: String,
    pub kind: String,
    pub text: String,
    pub steer: bool,
}

#[derive(sqlx::FromRow)]
pub struct Digest {
    pub through_seq: i64,
    pub digest: String,
}

// UNION also protects traversal from malformed parent cycles. Sharing a
// folder (or a workspace root) is not sufficient for membership in this path.
const BRANCH: &str = "WITH RECURSIVE chain(id, parent, root) AS (
    SELECT id, continued_from, coalesce(workspace_thread_id, id)
      FROM agent_threads WHERE id = ?1
    UNION
    SELECT t.id, t.continued_from, c.root
      FROM agent_threads t JOIN chain c ON t.id = c.parent
     WHERE coalesce(t.workspace_thread_id, t.id) = c.root
) ";

pub async fn dialogue_digest(pool: &SqlitePool, thread: &str) -> Result<Option<Digest>, DbError> {
    Ok(sqlx::query_as(&format!(
        "{BRANCH}
        SELECT m.rowid AS through_seq, d.digest FROM dialogue_memory d
          JOIN agent_thread_messages m ON m.id = d.through_id
         WHERE d.thread_id IN (SELECT id FROM chain) AND m.thread_id IN (SELECT id FROM chain)
         ORDER BY m.rowid DESC LIMIT 1"
    ))
    .bind(thread)
    .fetch_optional(pool)
    .await?)
}

/// Keep the entire most recent exchange outside model-generated memory.
pub async fn latest_exchange(pool: &SqlitePool, thread: &str) -> Result<Option<i64>, DbError> {
    Ok(sqlx::query_scalar(&format!(
        "{BRANCH}
        SELECT max(rowid) FROM agent_thread_messages
        WHERE thread_id IN (SELECT id FROM chain) AND type='user_message'
        AND NOT coalesce(json_extract(content_json,'$.data.steer'),0)
        AND NOT coalesce(json_extract(content_json,'$.data.continuation_echo'),0)"
    ))
    .bind(thread)
    .fetch_one(pool)
    .await?)
}

pub async fn save_dialogue_digest(
    pool: &SqlitePool,
    thread: &str,
    through: &str,
    digest: &str,
) -> Result<(), DbError> {
    // A late background response must never move the boundary backwards.
    sqlx::query(&format!("{BRANCH}
        INSERT INTO dialogue_memory(thread_id, through_id, digest)
        SELECT ?1, m.id, ?3 FROM agent_thread_messages m
         WHERE m.id = ?2 AND m.thread_id IN (SELECT id FROM chain)
        ON CONFLICT(thread_id) DO UPDATE SET through_id = excluded.through_id, digest = excluded.digest
        WHERE (SELECT rowid FROM agent_thread_messages WHERE id = excluded.through_id)
            > (SELECT rowid FROM agent_thread_messages WHERE id = dialogue_memory.through_id)"))
        .bind(thread).bind(through).bind(digest).execute(pool).await?;
    Ok(())
}

pub async fn dialogue_page(
    pool: &SqlitePool,
    thread: &str,
    after: i64,
    before: i64,
    newest_first: bool,
) -> Result<Vec<DialogueLine>, DbError> {
    let order = if newest_first { "DESC" } else { "ASC" };
    // These are public form answers only (see questions.rs). Never retrieve
    // raw tool payloads, private reasoning or historical attachment bodies.
    Ok(sqlx::query_as(&format!(
        "{BRANCH}, public AS (
          SELECT rowid AS seq, id, type AS kind,
                 CASE WHEN type='tool_use' THEN json_extract(content_json, '$.data.input.questions')
                      ELSE json_extract(content_json, '$.text') END AS body,
                 coalesce(json_extract(content_json, '$.data.steer'), 0) AS steer
            FROM agent_thread_messages
           WHERE thread_id IN (SELECT id FROM chain) AND rowid > ?2 AND rowid < ?3
             AND (type IN ('user_message','assistant_text','question_answered','question_asked')
               OR (type='tool_use' AND json_extract(content_json,'$.text')='request_user_input_async'
                   AND json_type(content_json,'$.data.input.questions')='array'))
             AND NOT coalesce(json_extract(content_json, '$.data.continuation_echo'), 0)
           ORDER BY rowid {order} LIMIT 64
        )
        SELECT seq, id, kind, steer,
               coalesce(CASE WHEN instr(body, '<octoai-attachments>') > 0
                   THEN substr(body, 1, instr(body, '<octoai-attachments>')-1)
                   ELSE body END, '') AS text
          FROM public ORDER BY seq {order}"
    ))
    .bind(thread)
    .bind(after)
    .bind(before)
    .fetch_all(pool)
    .await?)
}

/// Read a projection of the persistent event log. Never load command arguments,
/// tool output, form fields or hidden reasoning into a dialogue snapshot.
#[derive(sqlx::FromRow)]
pub struct WorkEvent {
    pub seq: i64,
    pub turn_id: String,
    pub kind: String,
    pub label: Option<String>,
    pub call: Option<String>,
    pub ok: Option<bool>,
    pub change_kind: Option<String>,
    pub plan: Option<String>,
    pub active: bool,
}

pub async fn work_page(
    pool: &SqlitePool,
    thread: &str,
    before: i64,
) -> Result<Vec<WorkEvent>, DbError> {
    Ok(sqlx::query_as(&format!(
        "{BRANCH}
        SELECT m.rowid AS seq, m.turn_id, m.type AS kind,
            CASE WHEN m.type IN ('tool_use','file_changed') THEN
                substr(json_extract(m.content_json,'$.text'),1,1024) END AS label,
            json_extract(m.content_json,'$.data.call_id') AS call,
            json_extract(m.content_json,'$.data.ok') AS ok,
            json_extract(m.content_json,'$.data.change') AS change_kind,
            CASE WHEN m.type='plan_updated' THEN json_extract(m.content_json,'$.data.steps')
                 WHEN m.type='tool_use' AND json_extract(m.content_json,'$.text')='TodoWrite'
                 THEN json_extract(m.content_json,'$.data.input.todos') END AS plan,
            coalesce(m.rowid > (SELECT r.rowid FROM agent_threads t
                JOIN agent_thread_messages r ON r.id=t.active_request_id WHERE t.id=?1),0) AS active
        FROM agent_thread_messages m
        WHERE m.thread_id IN (SELECT id FROM chain) AND m.rowid < ?2
          AND m.type IN ('tool_use','tool_result','file_changed','plan_updated')
        ORDER BY m.rowid DESC LIMIT 64"
    ))
    .bind(thread)
    .bind(before)
    .fetch_all(pool)
    .await?)
}

/// Keep separate windows so a burst of tool calls cannot evict the last
/// reported edits, public plan or assistant updates. Avoid fetching full logs.
pub async fn checkpoint_events(
    pool: &SqlitePool,
    turn_id: &str,
) -> Result<Vec<AgentThreadEvent>, DbError> {
    let rows = sqlx::query_as::<_, MessageRow>(
        r#"WITH tools AS (
              SELECT rowid AS seq FROM agent_thread_messages
              WHERE turn_id = ?1 AND type IN ('tool_use', 'tool_result')
              ORDER BY rowid DESC LIMIT 64
           ), edits AS (
              SELECT rowid AS seq FROM agent_thread_messages
              WHERE turn_id = ?1 AND type = 'file_changed' ORDER BY rowid DESC LIMIT 12
           ), replies AS (
              SELECT rowid AS seq FROM agent_thread_messages
              WHERE turn_id = ?1 AND type = 'assistant_text' ORDER BY rowid DESC LIMIT 3
           )
           SELECT id, thread_id, turn_id, role, type, ts,
             CASE
               WHEN type = 'assistant_text' THEN
                 json_object('text', substr(json_extract(content_json, '$.text'), -2400))
               WHEN type = 'user_message' THEN
                 json_object('text', substr(json_extract(content_json, '$.text'), 1, 2000),
                             'data', json_object('steer', content_json -> '$.data.steer'))
                 WHEN type = 'tool_result' THEN
                   json_remove(content_json, '$.data.summary')
                 WHEN type = 'autopilot' THEN
                   json_remove(content_json, '$.text')
               WHEN length(content_json) > 16384 THEN '{}'
               ELSE content_json
             END AS content_json
           FROM agent_thread_messages WHERE rowid IN (
             SELECT seq FROM tools UNION ALL SELECT seq FROM edits UNION ALL SELECT seq FROM replies
             UNION SELECT max(rowid) FROM agent_thread_messages
             WHERE turn_id = ?1 AND type = 'tool_use'
               AND json_extract(content_json, '$.text') IN ('TodoWrite', 'request_user_input_async')
             GROUP BY json_extract(content_json, '$.text')
             UNION SELECT max(rowid) FROM agent_thread_messages
               WHERE turn_id = ?1 AND type IN ('user_message', 'question_answered', 'plan_updated', 'usage_limit', 'error', 'autopilot')
             GROUP BY type
           ) ORDER BY rowid"#,
    )
    .bind(turn_id)
    .fetch_all(pool)
    .await?;
    Ok(rows.into_iter().map(row_to_event).collect())
}

pub async fn list_for_turn(
    pool: &SqlitePool,
    turn_id: &str,
) -> Result<Vec<AgentThreadEvent>, DbError> {
    let rows = sqlx::query_as::<_, MessageRow>(
        "SELECT id, thread_id, turn_id, role, type, content_json, ts \
         FROM agent_thread_messages WHERE turn_id = ? ORDER BY ts ASC, rowid ASC",
    )
    .bind(turn_id)
    .fetch_all(pool)
    .await?;

    Ok(rows.into_iter().map(row_to_event).collect())
}

fn row_to_event(r: MessageRow) -> AgentThreadEvent {
    let content: serde_json::Value =
        serde_json::from_str(&r.content_json).unwrap_or(serde_json::Value::Null);
    let text = content
        .get("text")
        .and_then(|t| t.as_str())
        .map(|s| s.to_string());
    let data = content
        .get("data")
        .cloned()
        .unwrap_or(serde_json::Value::Null);
    let client_message_id = content
        .get("client_message_id")
        .and_then(|id| id.as_str())
        .map(str::to_string)
        .or_else(|| {
            data.get("client_message_id")
                .and_then(|id| id.as_str())
                .map(str::to_string)
        });
    AgentThreadEvent {
        id: r.id,
        thread_id: r.thread_id,
        turn_id: r.turn_id,
        role: r.role,
        kind: r.kind,
        text,
        client_message_id,
        data,
        ts: r.ts,
    }
}
