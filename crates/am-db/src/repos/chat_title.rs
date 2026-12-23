//! Chat titles are shared across account rotations without reordering history.
use crate::DbError;
use sqlx::{SqliteConnection, SqlitePool};

type Part = (String, String, bool);

fn split_part(title: &str, continued: bool) -> (&str, u32) {
    title
        .rsplit_once(" · ")
        .filter(|_| continued)
        .and_then(|(base, n)| n.parse().ok().map(|n| (base, n)))
        .unwrap_or((title, 1))
}

fn numbered(base: &str, part: u32) -> String {
    if part == 1 {
        return base.to_owned();
    }
    let suffix = format!(" · {part}");
    let mut budget = 200 - suffix.len();
    let mut title = String::new();
    for c in base.chars() {
        if c.len_utf16() > budget {
            break;
        }
        title.push(c);
        budget -= c.len_utf16();
    }
    title + &suffix
}

pub(super) fn continuation(title: &str, continued: bool) -> String {
    let (base, n) = split_part(title, continued);
    numbered(base, n.saturating_add(1))
}

pub(super) async fn rename(
    conn: &mut SqliteConnection,
    id: &str,
    title: &str,
) -> Result<(), DbError> {
    set_title(conn, id, true, title).await?;
    Ok(())
}

/// Check the pending flag under the same write lock as the update. A manual
/// rename wins even if a new message arrived while the chat was being edited.
async fn set_title(
    conn: &mut SqliteConnection,
    id: &str,
    explicit: bool,
    title: &str,
) -> Result<bool, DbError> {
    let parts: Vec<Part> = sqlx::query_as(
        "UPDATE agent_threads SET title_pending = 0, title_job = NULL \
         WHERE coalesce(workspace_thread_id, id) = \
           (SELECT coalesce(workspace_thread_id, id) FROM agent_threads WHERE id = ? AND (? OR title_pending = 1)) \
         RETURNING id, title, continued_from IS NOT NULL",
    ).bind(id).bind(explicit).fetch_all(&mut *conn).await?;
    let changed = !parts.is_empty();
    for (id, current, continued) in parts {
        let (_, part) = split_part(&current, continued);
        sqlx::query("UPDATE agent_threads SET title = ? WHERE id = ?")
            .bind(numbered(title, part))
            .bind(id)
            .execute(&mut *conn)
            .await?;
    }
    Ok(changed)
}

pub async fn pending(pool: &SqlitePool, id: &str) -> Result<bool, DbError> {
    Ok(
        sqlx::query_scalar("SELECT coalesce(title_pending, 0) FROM agent_threads WHERE id = ?")
            .bind(id)
            .fetch_optional(pool)
            .await?
            .unwrap_or(false),
    )
}

pub async fn assign(
    pool: &SqlitePool,
    id: &str,
    explicit: bool,
    title: &str,
) -> Result<bool, DbError> {
    let mut tx = pool.begin().await?;
    let changed = set_title(&mut tx, id, explicit, title).await?;
    tx.commit().await?;
    Ok(changed)
}

/// Read bounded excerpts from user messages only. The first useful request
/// may follow several greetings or be in an earlier, now archived part.
pub async fn first_request(
    pool: &SqlitePool,
    root: &str,
    clean: fn(&str) -> Option<String>,
) -> Result<Option<String>, DbError> {
    let mut offset = 0;
    loop {
        let batch: Vec<String> = sqlx::query_scalar(
            "SELECT substr(json_extract(m.content_json, '$.text'), 1, 4096) \
             FROM agent_thread_messages m JOIN agent_threads t ON t.id = m.thread_id \
             WHERE coalesce(t.workspace_thread_id, t.id) = ? AND m.role = 'user' AND m.type = 'user_message' \
               AND json_valid(m.content_json) AND json_type(m.content_json, '$.text') = 'text' \
             ORDER BY m.ts, m.rowid LIMIT 8 OFFSET ?",
        ).bind(root).bind(offset).fetch_all(pool).await?;
        if let Some(prompt) = batch.iter().find_map(|s| clean(s)) {
            return Ok(Some(prompt));
        }
        if batch.len() < 8 {
            return Ok(None);
        }
        offset += 8;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{repos::agent_thread, Db};
    use am_proto::{new_id, AgentThread, AgentThreadUpdate, NewAgentThread};

    async fn create(pool: &SqlitePool) -> AgentThread {
        agent_thread::create(
            pool,
            NewAgentThread {
                title: "New chat".into(),
                auto_title: true,
                rotate_accounts: Some(true),
                ..Default::default()
            },
        )
        .await
        .unwrap()
    }

    async fn next(pool: &SqlitePool, current: &AgentThread) -> AgentThread {
        let mut next = current.clone();
        next.id = new_id();
        next.continued_from = Some(current.id.clone());
        next.workspace_thread_id = Some(current.workspace_id().into());
        assert!(agent_thread::continue_chat(pool, current, &mut next)
            .await
            .unwrap());
        next
    }

    async fn get(pool: &SqlitePool, chat: &AgentThread) -> AgentThread {
        agent_thread::get(pool, &chat.id).await.unwrap().unwrap()
    }

    #[tokio::test]
    async fn one_name_follows_rotations_before_and_after_assignment() {
        let pool = Db::connect_in_memory().await.unwrap().pool;
        let first = create(&pool).await;
        let other = create(&pool).await;
        let second = next(&pool, &first).await;
        assert!(assign(&pool, &second.id, false, "Markdown · таблицы")
            .await
            .unwrap());
        assert!(!assign(&pool, &first.id, false, "Wrong").await.unwrap());
        assert_eq!(get(&pool, &first).await.title, "Markdown · таблицы");
        assert_eq!(get(&pool, &second).await.title, "Markdown · таблицы · 2");
        // Even a handoff started before the title was set uses the latest name.
        let third = next(&pool, &second).await;
        assert_eq!(third.title, "Markdown · таблицы · 3");
        assert!(!pending(&pool, &third.id).await.unwrap());
        assert!(pending(&pool, &other.id).await.unwrap());
        assert_eq!(get(&pool, &other).await.title, "New chat");
    }

    #[tokio::test]
    async fn manual_rename_blocks_auto_naming_and_survives_stale_saves() {
        let pool = Db::connect_in_memory().await.unwrap().pool;
        let first = create(&pool).await;
        let second = next(&pool, &first).await;
        let before = get(&pool, &first).await;
        agent_thread::update(
            &pool,
            &first.id,
            AgentThreadUpdate {
                title: Some("Моя задача".into()),
                ..Default::default()
            },
        )
        .await
        .unwrap();
        assert!(!assign(&pool, &second.id, false, "Wrong").await.unwrap());
        assert_eq!(get(&pool, &first).await.updated_at, before.updated_at);
        assert_eq!(
            agent_thread::save(&pool, &second).await.unwrap().title,
            "Моя задача · 2"
        );
    }

    #[tokio::test]
    async fn regeneration_from_archive_preserves_part_numbers_and_order() {
        let pool = Db::connect_in_memory().await.unwrap().pool;
        let first = create(&pool).await;
        assign(&pool, &first.id, false, "Old").await.unwrap();
        let second = next(&pool, &first).await;
        assert!(assign(&pool, &first.id, true, "Версия · 2").await.unwrap());
        assert_eq!(get(&pool, &first).await.title, "Версия · 2");
        let updated = get(&pool, &second).await;
        assert_eq!(updated.title, "Версия · 2 · 2");
        assert_eq!(updated.updated_at, second.updated_at);
    }

    #[test]
    fn part_suffix_fits_even_after_a_long_unicode_rename() {
        let title = numbered(&"🚀".repeat(100), 101);
        assert!(title.encode_utf16().count() <= 200);
        assert!(title.ends_with(" · 101"));
        assert_eq!(continuation("Версия · 2", false), "Версия · 2 · 2");
    }
}
