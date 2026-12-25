//! Read only a matching local session's last reported counters. Never import
//! a transcript into the app database or change a running task's budget.
use crate::AppCore;
use cap_std::fs::Dir;
use chrono::DateTime;
use serde::Deserialize;
use std::collections::BTreeMap;
use std::io::{Read, Seek, SeekFrom};
use std::path::Path;

type Totals = BTreeMap<String, (i64, i64)>;

pub(super) async fn read_totals(core: &AppCore, missing: &[&str]) -> Totals {
    if missing.is_empty() {
        return Totals::new();
    }
    // Even when the UI requests one chat, exclude native sessions that
    // belong to more than one chat. Their totals cannot be split safely.
    let records = sqlx::query_as::<_, (String, Option<String>, String)>(
        "SELECT t.agent_session_id, a.provider_account_id, MIN(t.started_at)
         FROM agent_turns t JOIN agent_threads a ON a.id=t.thread_id
         WHERE t.agent_kind='codex' AND t.agent_session_id IN (SELECT value FROM json_each(?))
         GROUP BY t.agent_session_id HAVING COUNT(DISTINCT t.thread_id)=1",
    )
    .bind(serde_json::json!(missing).to_string())
    .fetch_all(&core.db.pool)
    .await
    .unwrap_or_default();
    let mut profiles = BTreeMap::new();
    for (id, account, started) in records {
        if let Some(home) = core.codex_history_home(account.as_deref()) {
            profiles
                .entry(home)
                .or_insert_with(Vec::new)
                .push((id, started));
        }
    }
    tokio::task::spawn_blocking(move || {
        let mut totals = Totals::new();
        for (home, sessions) in profiles {
            let Ok(root) = Dir::open_ambient_dir(home, cap_std::ambient_authority()) else {
                continue;
            };
            for (id, started) in sessions {
                if let Some(tokens) = session_total(&root, &id, &started) {
                    totals.insert(id, tokens);
                }
            }
        }
        totals
    })
    .await
    .unwrap_or_default()
}

fn session_total(root: &Dir, id: &str, started: &str) -> Option<(i64, i64)> {
    if id.len() != 36 || !id.bytes().all(|c| c.is_ascii_hexdigit() || c == b'-') {
        return None;
    }
    // The app stores UTC timestamps. The CLI partitions rollouts by local date.
    let day = DateTime::parse_from_rfc3339(started).ok()?.date_naive();
    let dates = [Some(day), day.pred_opt(), day.succ_opt()];
    let folders = dates
        .into_iter()
        .flatten()
        .map(|d| d.format("sessions/%Y/%m/%d").to_string())
        .chain(std::iter::once("archived_sessions".to_owned()));
    let suffix = format!("-{id}.jsonl");
    for folder in folders {
        let Ok(entries) = root.read_dir(&folder) else {
            continue;
        };
        for entry in entries.flatten() {
            let name = entry.file_name();
            let Some(name) = name.to_str() else { continue };
            if name.starts_with("rollout-")
                && name.ends_with(&suffix)
                && entry.file_type().ok()?.is_file()
            {
                let mut file = root.open(Path::new(&folder).join(name)).ok()?;
                return last_report(&mut file);
            }
        }
    }
    None
}

fn last_report(file: &mut (impl Read + Seek)) -> Option<(i64, i64)> {
    let size = file.seek(SeekFrom::End(0)).ok()?;
    // Most reports are in the last few KiB. Bound work for huge tool
    // results and ignore incomplete lines while the CLI is still writing.
    for limit in [16384, 262144, 1048576] {
        let offset = size.saturating_sub(limit);
        file.seek(SeekFrom::Start(offset)).ok()?;
        let mut bytes = vec![0; (size - offset) as usize];
        file.read_exact(&mut bytes).ok()?;
        let mut lines = bytes.split(|&b| b == b'\n');
        if offset != 0 {
            lines.next();
        }
        for line in lines.rev() {
            if memchr::memmem::find(line, b"\"token_count\"").is_none() {
                continue;
            }
            if let Some(counts) = report(line) {
                return Some(counts);
            }
        }
        if offset == 0 {
            break;
        }
    }
    None
}

// Deserialize just the two counters, not message content, tool inputs or
// quota data. Cached input and reasoning are already included in these.
fn report(line: &[u8]) -> Option<(i64, i64)> {
    #[derive(Deserialize)]
    struct Event<'a> {
        r#type: &'a str,
        #[serde(borrow)]
        payload: Payload<'a>,
    }
    #[derive(Deserialize)]
    struct Payload<'a> {
        r#type: &'a str,
        info: Info,
    }
    #[derive(Deserialize)]
    struct Info {
        total_token_usage: Counts,
    }
    #[derive(Deserialize)]
    struct Counts {
        input_tokens: i64,
        output_tokens: i64,
        total_tokens: i64,
    }
    let event: Event = serde_json::from_slice(line).ok()?;
    if event.r#type != "event_msg" || event.payload.r#type != "token_count" {
        return None;
    }
    let counts = event.payload.info.total_token_usage;
    let (input, output) = (counts.input_tokens, counts.output_tokens);
    (input >= 0 && output >= 0 && input.checked_add(output)? == counts.total_tokens)
        .then_some((input, output))
}
