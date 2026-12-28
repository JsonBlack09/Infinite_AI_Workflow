//! Short-lived question cards. Only the editor for this thread can answer.
use std::sync::{Arc, Mutex};
#[cfg(test)]
use std::time::Duration;

use am_proto::{
    new_id, AgentKind, AppEvent, QuestionAnswers, QuestionRequest, TaskStatus, UserQuestion,
};
use tokio::sync::oneshot;

use crate::{AppCore, CoreError};

pub(crate) type QuestionRegistry = Arc<Mutex<Vec<Pending>>>;

pub(crate) struct Pending {
    request: QuestionRequest,
    turn: String,
    // A message with attached questions has no tool call waiting on a reply.
    tx: Option<oneshot::Sender<Reply>>,
}

enum Reply {
    User(QuestionAnswers),
    Skip(String),
}

// Dropping the provider task also withdraws its UI, including when a
// serverRequest/resolved notification arrives without a user decision.
struct Waiter {
    core: AppCore,
    id: String,
}

impl Drop for Waiter {
    fn drop(&mut self) {
        self.core.remove_questions(|p| p.request.id == self.id);
    }
}

/// Only public text displayed in the question card belongs to the dialogue.
/// IDs, private fields, schemas and tool payloads never enter this projection.
pub(crate) fn public_form(questions: &[UserQuestion]) -> String {
    let mut lines = Vec::new();
    for q in questions.iter().filter(|q| !q.is_secret) {
        lines.push(q.question.clone());
        for (index, option) in q.options.iter().flatten().enumerate() {
            let mut label = format!("{}. {}", index + 1, option.label);
            if !option.description.is_empty() {
                label.push_str(" — ");
                label.push_str(&option.description);
            }
            lines.push(label);
        }
    }
    lines.join("\n")
}

impl AppCore {
    pub(crate) async fn request_questions(
        self,
        thread_id: String,
        turn: String,
        questions: Vec<UserQuestion>,
    ) -> Option<QuestionAnswers> {
        // Serialize registration with switching Autopilot on while a form is arriving.
        let launch = self.sessions.lock_start(&thread_id).await;
        if let Ok(Some(pilot)) = self.autopilot(&thread_id).await {
            if pilot.config.active() && pilot.config.skip_questions {
                drop(launch);
                return self
                    .skipped_answers(&thread_id, &turn, &questions, &pilot.config.skip_prompt)
                    .await;
            }
        }
        let _waiting = self.account_usage.activity.wait(&turn);
        // The live tool can replace a form already attached to an assistant
        // message. Store one public copy before exposing the new request.
        let repeated = self.questions.lock().unwrap().iter().any(|p| {
            p.turn == turn && p.tx.is_none() && same_questions(&p.request.questions, &questions)
        });
        let form = public_form(&questions);
        if !repeated && !form.is_empty() {
            let event = am_proto::AgentThreadEvent {
                id: new_id(),
                thread_id: thread_id.clone(),
                turn_id: turn.clone(),
                role: "assistant".into(),
                kind: "question_asked".into(),
                text: Some(form),
                data: serde_json::Value::Null,
                client_message_id: None,
                ts: am_proto::now(),
            };
            if let Err(err) =
                am_db::repos::agent_thread_message::insert(&self.db.pool, &event).await
            {
                tracing::warn!(%err, "could not save public question");
            }
        }
        let id = new_id();
        let (tx, rx) = oneshot::channel();
        {
            let mut pending = self.questions.lock().unwrap();
            // A provider can repeat a message as a blocking request. The live tool
            // now owns that question and must receive the reply.
            pending.retain(|p| {
                p.turn != turn
                    || p.tx.is_some()
                    || !same_questions(&p.request.questions, &questions)
            });
            pending.push(Pending {
                request: QuestionRequest {
                    id: id.clone(),
                    thread_id: thread_id.clone(),
                    questions: questions.clone(),
                },
                turn: turn.clone(),
                tx: Some(tx),
            });
        }
        self.events.publish(AppEvent::QuestionsChanged {
            thread_id: thread_id.clone(),
        });
        drop(launch);
        let waiter = Waiter { core: self, id };
        // A timeout must not be interpreted by the provider as an answer.
        // Provider withdrawal and session teardown both drop this waiter.
        let reply = rx.await.ok()?;
        let answers = match reply {
            Reply::User(answers) => answers,
            Reply::Skip(prompt) => {
                return waiter
                    .core
                    .skipped_answers(&thread_id, &turn, &questions, &prompt)
                    .await
            }
        };
        // Unlike non-blocking forms (which arrive as user messages), the
        // blocking tool returns its answer directly to the running provider.
        // Save the public choices before it can move on or hit a limit.
        let choices = questions
            .iter()
            .filter(|q| !q.is_secret)
            .filter_map(|q| Some((q.question.trim(), answers.get(&q.id)?)))
            .collect::<Vec<_>>();
        if !choices.is_empty() {
            // Keep the text used by conversation memory and export. The editor
            // also needs individual values, including choices containing commas.
            let text = choices
                .iter()
                .map(|(question, values)| {
                    format!("Clarification {question:?} — {:?}", values.join(", "))
                })
                .collect::<Vec<_>>()
                .join("\n");
            let public_answers = choices
                .iter()
                .map(|(question, values)| serde_json::json!({"question": question, "values": values}))
                .collect::<Vec<_>>();
            let event = am_proto::AgentThreadEvent {
                id: new_id(),
                thread_id,
                turn_id: turn,
                role: "system".into(),
                kind: "question_answered".into(),
                text: Some(text),
                data: serde_json::json!({"answers": public_answers}),
                client_message_id: None,
                ts: am_proto::now(),
            };
            match am_db::repos::agent_thread_message::insert(&waiter.core.db.pool, &event).await {
                Ok(()) => waiter.core.publish_thread_message(event).await,
                Err(err) => tracing::warn!(%err, "could not save public clarification"),
            }
        }
        Some(answers)
    }

    pub fn pending_questions(&self) -> Vec<QuestionRequest> {
        self.questions
            .lock()
            .unwrap()
            .iter()
            .map(|p| p.request.clone())
            .collect()
    }

    /// There is one follow-up turn for all questions attached to the same
    /// provider response. Do not start it after only the first page.
    pub(crate) fn post_message_questions(
        &self,
        forms: Vec<(am_proto::AgentThreadEvent, Vec<UserQuestion>)>,
    ) {
        let Some((event, _)) = forms.first() else {
            return;
        };
        let mut questions = Vec::new();
        for (_, group) in &forms {
            for question in group {
                if questions
                    .iter()
                    .any(|q: &UserQuestion| q.question.trim() == question.question.trim())
                {
                    continue;
                }
                let mut question = question.clone();
                if forms.len() > 1 {
                    // The provider restarts its page numbers for each item.
                    let number = questions.len() + 1;
                    question.id = format!("q{number}");
                    question.header = format!("Question {number}");
                }
                questions.push(question);
            }
        }
        self.questions.lock().unwrap().push(Pending {
            request: QuestionRequest {
                id: event.id.clone(),
                thread_id: event.thread_id.clone(),
                questions,
            },
            turn: event.turn_id.clone(),
            tx: None,
        });
        self.events.publish(AppEvent::QuestionsChanged {
            thread_id: event.thread_id.clone(),
        });
    }

    pub async fn answer_questions(
        &self,
        thread_id: &str,
        id: &str,
        answers: QuestionAnswers,
    ) -> Result<(), CoreError> {
        let expired = || CoreError::Other("This question is no longer pending.".into());
        // Serialize with the next turn. It retires old message forms under
        // the same lock, so a late answer cannot reach a replacement run.
        let launch = self.sessions.lock_start(thread_id).await;
        let pending = {
            let mut pending = self.questions.lock().unwrap();
            let index = pending
                .iter()
                .position(|p| p.request.thread_id == thread_id && p.request.id == id)
                .ok_or_else(expired)?;
            let questions = &pending[index].request.questions;
            if answers.len() != questions.len()
                || !questions.iter().all(|q| {
                    answers.get(&q.id).is_some_and(|a| {
                        !a.is_empty()
                            && (q.multi_select || a.len() == 1)
                            && a.iter().all(|v| !v.trim().is_empty())
                    })
                })
            {
                return Err(CoreError::Other(
                    "Answer each question before continuing.".into(),
                ));
            }
            pending.remove(index)
        };
        self.events.publish(AppEvent::QuestionsChanged {
            thread_id: thread_id.into(),
        });
        if let Some(tx) = pending.tx {
            return tx.send(Reply::User(answers)).map_err(|_| expired());
        }

        let thread = self
            .get_agent_thread(thread_id)
            .await?
            .ok_or_else(expired)?;
        if thread.active_agent != Some(AgentKind::Codex)
            || !matches!(thread.status, TaskStatus::Running | TaskStatus::Review)
            || thread.handoff_state == "continued"
        {
            return Err(expired());
        }
        // Send only the user's answers, never a copy of the model's prompt.
        let questions = &pending.request.questions;
        let message = questions
            .iter()
            .enumerate()
            .map(|(index, q)| {
                let value = answers[&q.id][0].trim();
                if questions.len() == 1 {
                    value.to_string()
                } else {
                    format!("{}. {value}", index + 1)
                }
            })
            .collect::<Vec<_>>()
            .join("\n");
        self.send_thread_message_locked(
            thread_id,
            AgentKind::Codex,
            crate::agent_thread::parse_permission(&thread.permission),
            message,
            Some(new_id()),
            Some(pending.turn),
            true,
            launch,
        )
        .await
        .map(|_| ())
    }

    async fn skipped_answers(
        &self,
        id: &str,
        turn: &str,
        questions: &[UserQuestion],
        prompt: &str,
    ) -> Option<QuestionAnswers> {
        // A provider expects an answer keyed by the original id for every field.
        // Never put a synthetic value in a credential field or the user's history.
        if questions.iter().any(|q| q.is_secret) {
            self.pilot_event(id, turn, "secret", "Private input unavailable")
                .await;
            return None;
        }
        self.pilot_event(id, turn, "skip", prompt).await;
        Some(
            questions
                .iter()
                .map(|q| (q.id.clone(), vec![prompt.to_owned()]))
                .collect(),
        )
    }

    pub(crate) fn skip_pending_questions(&self, id: &str, prompt: &str) -> Option<String> {
        let mut pending = self.questions.lock().unwrap();
        let mut background = None;
        let mut removed = false;
        for index in (0..pending.len()).rev() {
            if pending[index].request.thread_id != id {
                continue;
            }
            let item = pending.remove(index);
            removed = true;
            if let Some(tx) = item.tx {
                let _ = tx.send(Reply::Skip(prompt.into()));
            } else {
                background = Some(item.turn);
            }
        }
        drop(pending);
        if removed {
            self.events.publish(AppEvent::QuestionsChanged {
                thread_id: id.into(),
            });
        }
        background
    }

    pub(crate) fn cancel_session_questions(&self, turn: &str) {
        self.remove_questions(|p| p.turn == turn && p.tx.is_some());
    }

    pub(crate) fn dismiss_message_questions(&self, thread_id: &str) {
        self.remove_questions(|p| p.request.thread_id == thread_id && p.tx.is_none());
    }

    /// Validate under the launch lock so a stale click cannot stop a later
    /// task. Keep live senders parked until the provider has shut down:
    /// dropping one now would let it run on with an empty answer.
    pub async fn dismiss_questions(&self, thread_id: &str, id: &str) -> Result<(), CoreError> {
        let _launch = self.sessions.lock_start(thread_id).await;
        if !self
            .questions
            .lock()
            .unwrap()
            .iter()
            .any(|p| p.request.thread_id == thread_id && p.request.id == id)
        {
            return Ok(());
        }
        if self.sessions.cancel(thread_id).await {
            return Ok(());
        }
        // A question attached to a message outlives its provider process.
        let mut thread = self
            .get_agent_thread(thread_id)
            .await?
            .ok_or(CoreError::NotFound)?;
        self.stop_pilot(thread_id, "stopped").await?;
        self.hold_queue(thread_id, "Stopped").await?;
        self.retries.forget(thread_id);
        thread.status = TaskStatus::Paused;
        thread.limit_reset_at = None;
        thread.handoff_state = "none".into();
        let saved = am_db::repos::agent_thread::save(&self.db.pool, &thread).await?;
        self.remove_questions(|p| p.request.thread_id == thread_id);
        self.events.publish(AppEvent::AgentThreadUpdated(saved));
        Ok(())
    }

    fn remove_questions(&self, matches: impl Fn(&Pending) -> bool) {
        self.questions.lock().unwrap().retain(|p| {
            if !matches(p) {
                return true;
            }
            self.events.publish(AppEvent::QuestionsChanged {
                thread_id: p.request.thread_id.clone(),
            });
            false
        });
    }
}

fn same_questions(left: &[UserQuestion], right: &[UserQuestion]) -> bool {
    left.iter()
        .map(|q| q.question.trim())
        .eq(right.iter().map(|q| q.question.trim()))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::agents::testing::Pool;
    use am_agents::NormalizedEvent;
    use serde_json::json;

    fn form() -> NormalizedEvent {
        NormalizedEvent::AsyncQuestions {
            item_id: "card".into(),
            questions: serde_json::from_value(json!([
                {"id":"q1", "question":"Which?", "options":[{"label":"API"},{"label":"UI"}]},
                {"id":"q2", "question":"Anything else?"}
            ]))
            .unwrap(),
        }
    }

    #[tokio::test]
    async fn only_public_form_choices_reach_the_next_agent() {
        let pool = Pool::new(&[("Only", AgentKind::Codex)]).await;
        let chat = pool.chat().await;
        pool.send(&chat, Some("Create the report")).await.unwrap();
        pool.settled(&chat, TaskStatus::Review).await;
        let turn = pool
            .core
            .list_thread_turns(&chat.id)
            .await
            .unwrap()
            .remove(0);
        let pending = tokio::spawn(
            pool.core.clone().request_questions(
                chat.id.clone(),
                turn.id.clone(),
                serde_json::from_value(json!([
                    {"id":"format", "question":"Format?", "multiSelect":true, "options":[{"label":"PDF","description":"Printing"},{"label":"CSV"}]},
                    {"id":"private", "question":"Private field?", "isSecret":true, "options":[{"label":"SECRET_OPTION"}]}
                ]))
                .unwrap(),
            ),
        );
        let id = tokio::time::timeout(std::time::Duration::from_secs(2), async {
            loop {
                if let Some(q) = pool.core.pending_questions().pop() {
                    break q.id;
                }
                tokio::task::yield_now().await;
            }
        })
        .await
        .unwrap();
        let before = pool.core.chat_context(&chat.id).await.unwrap();
        assert!(
            before.contains("awaiting_choice")
                && before.contains("1. PDF — Printing")
                && before.contains("2. CSV"),
            "{before}"
        );
        assert!(!before.contains("Private field?") && !before.contains("SECRET_OPTION"));
        let answers = QuestionAnswers::from([
            ("format".into(), vec!["PDF".into(), "CSV".into()]),
            ("private".into(), vec!["DONT_STORE".into()]),
        ]);
        let mut events = pool.core.events.subscribe();
        pool.core
            .answer_questions(&chat.id, &id, answers.clone())
            .await
            .unwrap();
        assert_eq!(pending.await.unwrap(), Some(answers));
        let saved = pool.core.list_thread_events(&chat.id).await.unwrap();
        assert!(!format!("{saved:?}").contains("DONT_STORE"));
        assert!(!format!("{saved:?}").contains("SECRET_OPTION"));
        let mut live = Vec::new();
        while let Ok(message) = events.try_recv() {
            if let AppEvent::AgentThreadEvent(event) = message.event {
                if event.kind == "question_answered" {
                    live.push(event);
                }
            }
        }
        assert_eq!(live.len(), 1);
        assert_eq!(
            live[0].data,
            json!({"answers": [{"question":"Format?", "values":["PDF","CSV"]}]})
        );
        let stored = saved.iter().find(|e| e.id == live[0].id).unwrap();
        assert_eq!(stored.data, live[0].data);
        assert_eq!(stored.text, live[0].text);
        pool.send(&chat, Some("Finish it")).await.unwrap();
        pool.settled(&chat, TaskStatus::Review).await;
        let runs = pool.codex.started();
        let prompt = &runs[1].prompt;
        assert!(
            prompt.contains("Format?") && prompt.contains("PDF, CSV"),
            "{prompt}"
        );
        assert!(!prompt.contains("DONT_STORE") && !prompt.contains("Private field?"));
    }

    #[tokio::test]
    async fn message_questions_survive_completion_and_answer_in_order_once() {
        let pool = Pool::new(&[("Only", AgentKind::Codex)]).await;
        let chat = pool.chat().await;
        pool.codex.next_run_reports(vec![form(), form()]);
        pool.send(&chat, Some("Choose")).await.unwrap();
        pool.settled(&chat, TaskStatus::Review).await;
        let pending = pool.core.pending_questions();
        assert_eq!(pending.len(), 1);
        let draft = pool.core.chat_context(&chat.id).await.unwrap();
        assert_eq!(draft.matches("Which?").count(), 1, "{draft}");
        assert!(draft.contains("API") && draft.contains("UI"), "{draft}");
        assert!(!draft.contains("Work state"), "{draft}");
        let id = &pending[0].id;
        let answers = QuestionAnswers::from([
            ("q2".into(), vec!["Use dark mode".into()]),
            ("q1".into(), vec!["UI".into()]),
        ]);
        assert!(pool
            .core
            .answer_questions("other", id, answers.clone())
            .await
            .is_err());
        assert!(pool
            .core
            .answer_questions(&chat.id, id, QuestionAnswers::new())
            .await
            .is_err());
        pool.core
            .answer_questions(&chat.id, id, answers.clone())
            .await
            .unwrap();
        pool.settled(&chat, TaskStatus::Review).await;
        assert!(pool.core.pending_questions().is_empty());
        assert!(pool
            .core
            .answer_questions(&chat.id, id, answers)
            .await
            .is_err());
        let runs = pool.codex.started();
        assert_eq!(runs.len(), 2);
        assert!(runs[1].prompt.contains("1. UI\n2. Use dark mode"));
    }

    #[tokio::test]
    async fn closing_live_prompt_interrupts_before_releasing_any_answer() {
        let pool = Pool::new(&[("Only", AgentKind::Codex)]).await;
        let chat = pool.chat().await;
        let (cancel, stopped) = oneshot::channel();
        pool.core
            .sessions
            .register(&chat.id, am_agents::SessionControl::new(cancel))
            .await;
        let task = tokio::spawn(pool.core.clone().request_questions(
            chat.id.clone(),
            "live".into(),
            serde_json::from_value(json!([{"id":"q", "question":"Name?"}])).unwrap(),
        ));
        let id = tokio::time::timeout(Duration::from_secs(2), async {
            loop {
                if let Some(q) = pool.core.pending_questions().first() {
                    break q.id.clone();
                }
                tokio::task::yield_now().await;
            }
        })
        .await
        .unwrap();
        pool.core.dismiss_questions(&chat.id, &id).await.unwrap();
        tokio::time::timeout(Duration::from_secs(2), stopped)
            .await
            .unwrap()
            .unwrap();
        assert!(!task.is_finished());
        assert!(pool.core.sessions.finish(&chat.id).await);
        pool.core.cancel_session_approvals("live").await;
        assert_eq!(task.await.unwrap(), None);
        let (cancel, mut replacement) = oneshot::channel();
        pool.core
            .sessions
            .register(&chat.id, am_agents::SessionControl::new(cancel))
            .await;
        pool.core.dismiss_questions(&chat.id, &id).await.unwrap();
        assert!(matches!(
            replacement.try_recv(),
            Err(oneshot::error::TryRecvError::Empty)
        ));
        assert!(!pool.core.sessions.finish(&chat.id).await);
    }

    #[tokio::test]
    async fn dismissal_is_scoped_and_never_sends_answers_or_starts_a_turn() {
        let pool = Pool::new(&[("Only", AgentKind::Codex)]).await;
        let chat = pool.chat().await;
        pool.codex.next_run_reports(vec![form()]);
        pool.send(&chat, Some("Choose")).await.unwrap();
        pool.settled(&chat, TaskStatus::Review).await;
        let message = pool.core.pending_questions().remove(0);
        let waiting = tokio::spawn(pool.core.clone().request_questions(
            chat.id.clone(),
            "turn".into(),
            serde_json::from_value(json!([{"id":"q", "question":"Name?"}])).unwrap(),
        ));
        let live = tokio::time::timeout(Duration::from_secs(2), async {
            loop {
                if let Some(q) = pool.core.pending_questions().get(1) {
                    break q.id.clone();
                }
                tokio::task::yield_now().await;
            }
        })
        .await
        .unwrap();
        pool.core.dismiss_questions("other", &live).await.unwrap();
        assert_eq!(pool.core.pending_questions().len(), 2);
        pool.core.dismiss_questions(&chat.id, &live).await.unwrap();
        pool.core.dismiss_questions(&chat.id, &live).await.unwrap();
        assert_eq!(waiting.await.unwrap(), None);
        assert_eq!(
            pool.core
                .get_agent_thread(&chat.id)
                .await
                .unwrap()
                .unwrap()
                .status,
            TaskStatus::Paused
        );
        pool.core
            .dismiss_questions(&chat.id, &message.id)
            .await
            .unwrap();
        assert!(pool.core.pending_questions().is_empty());
        assert_eq!(pool.codex.started().len(), 1);
        let events = pool.core.list_thread_events(&chat.id).await.unwrap();
        assert!(!events.iter().any(|e| e.kind == "question_answered"));
    }

    #[tokio::test]
    async fn a_late_limit_waits_for_the_open_choice_in_the_same_chat() {
        let pool = Pool::new(&[("Only", AgentKind::Codex), ("Next", AgentKind::ClaudeCode)]).await;
        let mut chat = pool.chat().await;
        chat.rotate_accounts = Some(true);
        am_db::repos::agent_thread::save(&pool.core.db.pool, &chat)
            .await
            .unwrap();
        pool.codex.next_run_fails_with(vec![
            form(),
            NormalizedEvent::UsageLimitReached {
                reset_at: Some(am_proto::now() + chrono::Duration::hours(1)),
            },
        ]);
        pool.send(&chat, Some("Discuss alternatives"))
            .await
            .unwrap();
        pool.settled(&chat, TaskStatus::Review).await;
        assert_eq!(pool.core.pending_questions().len(), 1);
        pool.core.run_thread_queued_continuations().await.unwrap();
        assert!(pool.claude.started().is_empty());
        let draft = pool.core.chat_context(&chat.id).await.unwrap();
        assert!(draft.contains("awaiting_choice") && draft.contains("Which?"));
        assert!(!draft.contains("Work state"));
    }

    #[tokio::test]
    async fn message_questions_expire_on_a_new_turn_but_survive_provider_exit() {
        let pool = Pool::new(&[("Only", AgentKind::Codex)]).await;
        let chat = pool.chat().await;
        pool.codex.next_run_reports(vec![form()]);
        pool.send(&chat, Some("Choose")).await.unwrap();
        pool.settled(&chat, TaskStatus::Review).await;
        assert_eq!(pool.core.pending_questions().len(), 1);
        pool.send(&chat, Some("Skip it")).await.unwrap();
        pool.settled(&chat, TaskStatus::Review).await;
        assert!(pool.core.pending_questions().is_empty());
        pool.codex.next_run_fails_with(vec![form()]);
        pool.send(&chat, Some("Try again")).await.unwrap();
        pool.settled(&chat, TaskStatus::Review).await;
        assert_eq!(pool.core.pending_questions().len(), 1);
    }
}
