//! Deterministic chat names from the user's own text. No agent or model is involved.
use crate::{AppCore, CoreError};
use am_db::repos::chat_title as titles;
use am_proto::AppEvent;

const MAX_CHARS: usize = 64;
const MAX_WORDS: usize = 9;

/// Use the same bounded excerpt at creation and when regenerating from history.
/// Attachment payloads and fenced code are never title candidates.
pub(crate) fn local_title(text: &str) -> Option<String> {
    let excerpt: String = text
        .split("<octoai-attachments>")
        .next()?
        .chars()
        .take(4096)
        .collect();
    let mut fence = None;
    for line in excerpt.lines().map(str::trim) {
        if let Some(marker) = fence {
            if line.starts_with(marker) {
                fence = None;
            }
            continue;
        }
        fence = ["```", "~~~"]
            .into_iter()
            .find(|marker| line.starts_with(marker));
        if fence.is_some() || line.starts_with("Attached file ") {
            continue;
        }
        let line = line.trim_start_matches(['#', '>', ' ', '-', '*', '•']);
        let line = line.strip_prefix("1. ").unwrap_or(line);
        if let Some(title) = subject(&line.replace(['*', '`'], "")) {
            return Some(title);
        }
    }
    None
}

fn subject(line: &str) -> Option<String> {
    let words = line
        .split_whitespace()
        .map(|w| w.trim_matches(['"', '«', '»', '“', '”']))
        .filter(|w| w.chars().any(char::is_alphanumeric) && !w.contains("://"))
        .collect::<Vec<_>>();
    // Split only at word boundaries so versions, filenames and .NET survive.
    words
        .split_inclusive(|w| w.ends_with(['.', '!', '?', ';', '…', '。', '！', '？']))
        .find_map(phrase)
}

const LEAD_INS: &[&str] = &[
    "привет",
    "здравствуй",
    "здравствуйте",
    "пожалуйста",
    "так",
    "ну",
    "давай",
    "нужно",
    "надо",
    "можешь",
    "спасибо",
    "hi",
    "hello",
    "hey",
    "please",
    "thanks",
];
const CONNECTORS: &[&str] = &[
    "в",
    "во",
    "на",
    "по",
    "и",
    "с",
    "со",
    "из",
    "к",
    "о",
    "у",
    "а",
    "или",
    "для",
    "от",
    "без",
    "при",
    "чтобы",
    "что",
    "the",
    "a",
    "an",
    "of",
    "to",
    "in",
    "on",
    "with",
    "and",
    "or",
    "for",
    "from",
];

fn phrase(mut rest: &[&str]) -> Option<String> {
    let lower = rest.iter().map(|w| w.to_lowercase()).collect::<Vec<_>>();
    let punctuation = [
        '.', '!', '?', ',', ':', ';', '…', '。', '！', '？', '"', '»', '”',
    ];
    let normalized = lower
        .iter()
        .map(|w| w.trim_end_matches(punctuation))
        .collect::<Vec<_>>();
    let mut keys = normalized.as_slice();
    // Strip conversational lead-ins, even when several are combined.
    while let Some(first) = keys.first() {
        let skip = match keys {
            ["мне", "нужно", "чтобы", "ты", ..]
            | ["я", "хочу", "чтобы", "ты", ..]
            | ["не", "мог", "бы", "ты", ..]
            | ["i", "want", "you", "to", ..] => 4,
            ["сделай", "по", "умолчанию", "чтобы", ..] => 4,
            ["сделай", "так", "чтобы", ..]
            | ["мне", "нужно", "чтобы", ..]
            | ["можешь", "ли", "ты", ..]
            | ["i", "need", "to", ..] => 3,
            ["мне", "нужно" | "надо", ..]
            | ["давай", "лучше", ..]
            | ["добрый", "день" | "вечер", ..]
            | ["доброе", "утро", ..]
            | ["можешь", "ты", ..]
            | ["can" | "could" | "would", "you", ..]
            | ["thank", "you", ..] => 2,
            ["нужно" | "хочу" | "сделай", "чтобы", ..] => 2,
            _ if LEAD_INS.contains(first) => 1,
            _ => break,
        };
        keys = &keys[skip..];
        rest = &rest[skip..];
    }
    match keys {
        []
        | ["ок" | "ok" | "okay" | "да" | "нет" | "продолжай" | "продолжи" | "дальше" | "делай"
        | "одобряю" | "continue" | "yes" | "no" | "start"]
        | ["как", "дела"]
        | ["how", "are", "you"]
        | ["сделай" | "добавь" | "помоги"]
        | ["go", "on" | "ahead"]
        | ["do", "it"] => return None,
        // Keep a verb when removing it would leave e.g. "кнопку копирования".
        ["добавь" | "добавить" | "реализуй" | "реализовать" | "сделай" | "сделать", noun, ..]
            if !noun.ends_with(['у', 'ю'])
                && !matches!(*noun, "чтобы" | "так" | "это" | "в" | "для") =>
        {
            rest = &rest[1..]
        }
        ["add" | "implement" | "build" | "create", "a" | "an" | "the", _, ..] => rest = &rest[2..],
        ["add" | "implement" | "build" | "create", _, ..] => rest = &rest[1..],
        _ => {}
    }
    let mut title = Vec::new();
    let mut len = 0;
    for &word in rest.iter().take(MAX_WORDS) {
        let short = word.trim_end_matches(punctuation);
        len += short.chars().count() + usize::from(!title.is_empty());
        if len > MAX_CHARS {
            if title.is_empty() {
                return Some(short.chars().take(MAX_CHARS - 1).chain(['…']).collect());
            }
            break;
        }
        title.push(short);
        if short != word && title.len() >= 2 {
            break;
        }
    }
    while title.len() > 1 && CONNECTORS.contains(&title.last()?.to_lowercase().as_str()) {
        title.pop();
    }
    // Preserve the case of identifiers, filenames and technical names.
    let first = title.first()?;
    let mut chars = first.chars();
    let initial = chars.next()?;
    if initial.is_lowercase() && chars.as_str().chars().all(char::is_lowercase) {
        let capitalized = initial.to_uppercase().collect::<String>() + chars.as_str();
        title[0] = &capitalized;
        return Some(title.join(" ").chars().take(MAX_CHARS).collect());
    }
    Some(title.join(" "))
}

impl AppCore {
    pub(crate) async fn maybe_name_chat(&self, id: &str) {
        if let Err(error) = self.name_chat(id, false).await {
            tracing::warn!(%error, "could not set chat title");
        }
    }

    pub async fn regenerate_chat_title(&self, id: &str) -> Result<(), CoreError> {
        self.name_chat(id, true).await
    }

    async fn name_chat(&self, id: &str, explicit: bool) -> Result<(), CoreError> {
        let pool = &self.db.pool;
        if !explicit && !titles::pending(pool, id).await? {
            return Ok(());
        }
        let thread = self
            .get_agent_thread(id)
            .await?
            .ok_or(CoreError::NotFound)?;
        let title = titles::first_request(pool, thread.workspace_id(), local_title)
            .await?
            .or_else(|| local_title(&thread.objective));
        let Some(title) = title else {
            if explicit {
                return Err(CoreError::Other(
                    "Send a specific request before naming this chat.".into(),
                ));
            }
            return Ok(());
        };
        if titles::assign(pool, id, explicit, &title).await? {
            if let Some(thread) = self.get_agent_thread(id).await? {
                self.events.publish(AppEvent::AgentThreadUpdated(thread));
            }
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use am_proto::{new_id, now, AgentKind, AgentThreadEvent, NewAgentThread};

    #[test]
    fn ignore_greetings_acknowledgements_code_and_attachments() {
        for input in [
            "Привет!",
            "Добрый день.",
            "Продолжай.",
            "Привет, как дела?",
            "Hey! How are you?",
            "ок",
            "одобряю",
            "делай",
            "Hey, please continue",
            "📁",
            "Attached file image.png: ./image.png",
            "<octoai-attachments>payload",
            "```ts\nconst n = 3;\n```",
            "https://example.test",
        ] {
            assert!(local_title(input).is_none(), "{input}");
        }
    }

    #[test]
    fn extract_a_short_subject_without_losing_technical_terms() {
        for (request, title) in [
            (
                "Привет, добавь поиск по истории чатов. Проверь результат.",
                "Поиск по истории чатов",
            ),
            (
                "Привет! Можешь ли ты добавить копирование кода?\n<octoai-attachments>secret",
                "Копирование кода",
            ),
            (
                "давай лучше локальный алгоритм, тратить квоту нейросетей нельзя зря",
                "Локальный алгоритм",
            ),
            (
                "Добрый день!\n- Добавь кнопку копирования.",
                "Добавь кнопку копирования",
            ),
            (
                "```rs\nlet x = 1;\n```\n### **Сборка** `am-core`",
                "Сборка am-core",
            ),
            (
                "Hello! Could you please add a filter for C# and C++?",
                "Filter for C# and C++",
            ),
            (
                "1. Fix .NET 9.0.1 in `app.csproj`.",
                "Fix .NET 9.0.1 in app.csproj",
            ),
            (
                "исправь поиск по всем предыдущим частям одного чата и сделай сортировку",
                "Исправь поиск по всем предыдущим частям одного чата",
            ),
        ] {
            assert_eq!(local_title(request).as_deref(), Some(title), "{request}");
        }
        assert_eq!(
            local_title("Мне нужно, чтобы поиск работал быстрее.").as_deref(),
            Some("Поиск работал быстрее")
        );
        assert_eq!(local_title("Сделай по умолчанию, чтобы список выполняемых команд был свёрнут, сейчас он развёрнут.").as_deref(), Some("Список выполняемых команд был свёрнут"));
        assert_eq!(
            local_title(&"Я".repeat(3000)).unwrap().chars().count(),
            MAX_CHARS
        );
    }

    #[tokio::test]
    async fn title_is_final_at_creation_without_an_account_or_a_turn() {
        let core = crate::test_core().await;
        for agent in [AgentKind::Codex, AgentKind::ClaudeCode] {
            let chat = core
                .create_agent_thread(NewAgentThread {
                    title: "New chat".into(),
                    preferred_agent: Some(agent),
                    objective: Some("Привет! Добавь поиск по истории чатов.".into()),
                    auto_title: true,
                    ..Default::default()
                })
                .await
                .unwrap();
            assert_eq!(chat.title, "Поиск по истории чатов");
            assert!(!titles::pending(&core.db.pool, &chat.id).await.unwrap());
            core.regenerate_chat_title(&chat.id).await.unwrap();
            assert!(core.list_thread_turns(&chat.id).await.unwrap().is_empty());
            assert!(core.list_thread_events(&chat.id).await.unwrap().is_empty());
        }
    }

    #[tokio::test]
    async fn first_specific_message_in_history_names_all_parts_without_an_extra_turn() {
        let core = crate::test_core().await;
        let pool = &core.db.pool;
        let chat = core
            .create_agent_thread(NewAgentThread {
                title: "New chat".into(),
                objective: Some("Привет".into()),
                auto_title: true,
                rotate_accounts: Some(true),
                ..Default::default()
            })
            .await
            .unwrap();
        core.name_chat(&chat.id, false).await.unwrap();
        assert!(titles::pending(pool, &chat.id).await.unwrap());
        let turn = new_id();
        sqlx::query("INSERT INTO agent_turns (id, thread_id, agent_kind, status, permission, started_at) VALUES (?, ?, 'codex', 'completed', 'read_only', ?)")
            .bind(&turn).bind(&chat.id).bind(now()).execute(pool).await.unwrap();
        for (role, text) in [
            ("assistant", "Проверю это сейчас."),
            ("user", "Привет!"),
            ("user", "продолжай"),
            ("user", "исправь поиск в чате."),
            ("user", "А теперь проверь сборку"),
        ] {
            am_db::repos::agent_thread_message::insert(
                pool,
                &AgentThreadEvent {
                    id: new_id(),
                    thread_id: chat.id.clone(),
                    turn_id: turn.clone(),
                    role: role.into(),
                    kind: if role == "user" {
                        "user_message"
                    } else {
                        "assistant_text"
                    }
                    .into(),
                    text: Some(text.into()),
                    data: serde_json::json!({}),
                    ts: now(),
                    client_message_id: None,
                },
            )
            .await
            .unwrap();
        }
        let mut child = chat.clone();
        child.id = new_id();
        child.continued_from = Some(chat.id.clone());
        child.workspace_thread_id = Some(chat.id.clone());
        am_db::repos::agent_thread::continue_chat(pool, &chat, &mut child)
            .await
            .unwrap();
        core.name_chat(&child.id, false).await.unwrap();
        assert_eq!(
            core.get_agent_thread(&child.id)
                .await
                .unwrap()
                .unwrap()
                .title,
            "Исправь поиск в чате · 2"
        );
        assert!(!titles::pending(pool, &chat.id).await.unwrap());
        core.regenerate_chat_title(&child.id).await.unwrap();
        assert_eq!(
            core.get_agent_thread(&chat.id)
                .await
                .unwrap()
                .unwrap()
                .title,
            "Исправь поиск в чате"
        );
        assert_eq!(core.list_thread_events(&chat.id).await.unwrap().len(), 5);
        assert!(core.list_thread_turns(&child.id).await.unwrap().is_empty());
    }
}
