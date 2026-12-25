//! Read usage by turn. The ledger session id covers the whole rotation chain.
use crate::{AppCore, CoreError};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Debug, Default, Clone, Serialize, Deserialize)]
pub struct ChatStatistics {
    pub id: String,
    pub input: Option<i64>,
    pub output: Option<i64>,
    pub partial: bool,
    pub active_ms: i64,
    pub estimated_time: bool,
    pub messages: i64,
    pub tools: i64,
    pub files: i64,
    pub model: Option<String>,
}

#[derive(sqlx::FromRow)]
struct Run {
    thread_id: String,
    id: String,
    model: Option<String>,
    input: Option<i64>,
    output: Option<i64>,
    active_ms: Option<i64>,
    elapsed: i64,
}

impl AppCore {
    pub async fn chat_statistics(
        &self,
        ids: &[String],
        tokens_only: bool,
    ) -> Result<Vec<ChatStatistics>, CoreError> {
        let ids = serde_json::to_string(ids).map_err(|e| CoreError::Other(e.to_string()))?;
        let pool = &self.db.pool;
        // Never join messages to the ledger. A single tool can generate many
        // messages, and a turn can have any number of independent usage deltas.
        let mut rows = BTreeMap::new();
        let targets: Vec<String> = sqlx::query_scalar(
            "SELECT id FROM agent_threads WHERE id IN (SELECT value FROM json_each(?))",
        )
        .bind(&ids)
        .fetch_all(pool)
        .await
        .map_err(am_db::DbError::from)?;
        for id in targets {
            rows.insert(
                id.clone(),
                ChatStatistics {
                    id,
                    ..Default::default()
                },
            );
        }
        let runs = sqlx::query_as::<_,Run>(
            "SELECT t.thread_id,t.id,t.model,SUM(u.input_tokens) AS input,SUM(u.output_tokens) AS output,
             CASE WHEN NOT ?1 THEN
               (SELECT json_extract(m.content_json,'$.data.active_ms') FROM agent_thread_messages m
                WHERE m.turn_id=t.id AND m.type='session_ended' AND json_valid(m.content_json) LIMIT 1)
             END AS active_ms,
             CAST(ROUND((julianday(COALESCE(t.ended_at,CASE WHEN t.status='running' THEN 'now' END))-julianday(t.started_at))*86400000) AS INTEGER) AS elapsed
             FROM agent_turns t LEFT JOIN usage_ledger u ON u.run_id=t.id
             WHERE t.thread_id IN (SELECT value FROM json_each(?2))
             GROUP BY t.id ORDER BY t.started_at,t.rowid")
            .bind(tokens_only).bind(&ids).fetch_all(pool).await.map_err(am_db::DbError::from)?;
        for run in runs {
            let Some(row) = rows.get_mut(&run.thread_id) else {
                continue;
            };
            if let (Some(input), Some(output)) = (run.input, run.output) {
                *row.input.get_or_insert(0) += input;
                *row.output.get_or_insert(0) += output;
            } else {
                row.partial = true;
            }
            if tokens_only {
                continue;
            }
            row.model = run.model;
            // Old turns have timestamps but no measurement of approval waits.
            let active = run
                .active_ms
                .or_else(|| self.account_usage.activity.elapsed_ms(&run.id));
            row.estimated_time |= active.is_none();
            row.active_ms += active.unwrap_or(run.elapsed).max(0);
        }
        if !tokens_only {
            let counts: Vec<(String, i64, i64, i64)> = sqlx::query_as(
                "WITH relevant AS (
                    SELECT m.thread_id,m.type,CASE WHEN m.type='file_changed' AND json_valid(content_json)
                    THEN json_extract(content_json,'$.text') END AS label
                    FROM agent_thread_messages m JOIN agent_threads a ON a.id=m.thread_id
                    WHERE m.thread_id IN (SELECT value FROM json_each(?))
                    AND m.type IN ('user_message','tool_use','file_changed')
                    AND CASE WHEN m.type='user_message' AND json_valid(content_json) THEN
                        NOT COALESCE(json_extract(content_json,'$.data.continuation_echo'),
                         a.continued_from IS NOT NULL
                         AND EXISTS (SELECT 1 FROM agent_threads p JOIN agent_thread_messages x ON x.id=p.active_request_id
                                     WHERE p.id=a.continued_from AND x.type='user_message'
                                     AND json_extract(x.content_json,'$.text')=json_extract(m.content_json,'$.text')
                                     AND json_extract(x.content_json,'$.client_message_id') IS json_extract(m.content_json,'$.client_message_id'))
                         AND m.rowid=(SELECT min(x.rowid) FROM agent_thread_messages x
                                      WHERE x.thread_id=m.thread_id AND x.type='user_message'),0)
                    ELSE 1 END)
                 SELECT thread_id, SUM(type='user_message'),SUM(type='tool_use'),
                    COUNT(DISTINCT substr(label,instr(label,' ')+1))
                 FROM relevant GROUP BY thread_id",
            )
            .bind(&ids)
            .fetch_all(pool)
            .await
            .map_err(am_db::DbError::from)?;
            for (id, messages, tools, files) in counts {
                if let Some(row) = rows.get_mut(&id) {
                    row.messages = messages;
                    row.tools = tools;
                    row.files = files;
                }
            }
        }
        Ok(rows.into_values().collect())
    }
}

#[cfg(test)]
mod tests {
    #[tokio::test]
    async fn usage_is_per_turn_even_when_chats_share_a_budget() {
        let core = crate::test_core().await;
        sqlx::raw_sql(r#"
          INSERT INTO agent_threads(id,title,status,created_at,updated_at) VALUES
          ('a','Same','done','1','1'),('b','Same','done','1','1'),('other','Hidden','done','1','1');
          INSERT INTO agent_turns(id,thread_id,agent_kind,status,permission,started_at,ended_at) VALUES
          ('t1','a','codex','completed','read_only','2026-01-01 11:00:00','2026-01-01 11:01:00'),
          ('t2','b','codex','completed','read_only','2026-01-01 12:00:00','2026-01-01 12:00:05'),
          ('t3','b','codex','failed','read_only','2026-01-01 13:00:00','2026-01-01 13:00:01');
          INSERT INTO usage_ledger(id,ts,session_id,run_id,input_tokens,output_tokens) VALUES
          ('u1','1','a','t1',11,3),('u2','2','a','t1',5,1),('u3','3','a','t2',7,2);
          INSERT INTO agent_thread_messages(id,thread_id,turn_id,role,type,content_json,ts) VALUES
          ('1','a','t1','user','user_message','{}','1'),
          ('2','a','t1','tool','tool_use','{}','1'),
          ('3','a','t1','app','file_changed','{"text":"Created file one"}','1'),
          ('4','a','t1','app','file_changed','{"text":"Edited file one"}','1'),
          ('5','a','t1','system','session_ended','{"data":{"active_ms":3000}}','1');
        "#).execute(&core.db.pool).await.unwrap();
        let ids = ["a".to_owned(), "b".to_owned(), "a".to_owned()];
        let all = core.chat_statistics(&ids, false).await.unwrap();
        assert_eq!(all.len(), 2);
        let a = &all[0];
        assert_eq!((a.input, a.output, a.partial), (Some(16), Some(4), false));
        assert_eq!((a.messages, a.tools, a.files, a.active_ms), (1, 1, 1, 3000));
        let b = &all[1];
        assert_eq!(
            (b.input, b.output, b.partial, b.active_ms),
            (Some(7), Some(2), true, 6000)
        );
        assert!(b.estimated_time);
        let compact = core.chat_statistics(&ids, true).await.unwrap();
        assert_eq!((compact[0].input, compact[0].tools), (Some(16), 0));
    }
}
