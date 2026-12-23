//! Short-lived question cards. Only the editor for this thread can answer.
use std::sync::{Arc, Mutex};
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
        let reply = tokio::time::timeout(Duration::from_secs(900), rx)
            .await
            .ok()?
            .ok()?;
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
            .filter_map(|q| {
                let values = answers.get(&q.id)?;
                let question: String = q.question.trim().chars().take(180).collect();
                let answer: String = values.join(", ").chars().take(480).collect();
                Some(format!("Clarification {question:?} — {answer:?}"))
            })
            .collect::<Vec<_>>();
        if !choices.is_empty() {
            let event = am_proto::AgentThreadEvent {
                id: new_id(),
                thread_id,
                turn_id: turn,
                role: "system".into(),
                kind: "question_answered".into(),
                text: Some(choices.join("\n")),
                data: serde_json::Value::Null,
                client_message_id: None,
                ts: am_proto::now(),
            };
            if let Err(err) =
                am_db::repos::agent_thread_message::insert(&waiter.core.db.pool, &event).await
            {
                tracing::warn!(%err, "could not save public clarification");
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

    pub(crate) fn post_message_questions(
        &self,
        event: &am_proto::AgentThreadEvent,
        questions: &[UserQuestion],
    ) -> bool {
        let mut pending = self.questions.lock().unwrap();
        if questions.is_empty()
            || pending
                .iter()
                .any(|p| p.turn == event.turn_id && same_questions(&p.request.questions, questions))
        {
            return false;
        }
        pending.push(Pending {
            request: QuestionRequest {
                id: event.id.clone(),
                thread_id: event.thread_id.clone(),
                questions: questions.to_vec(),
            },
            turn: event.turn_id.clone(),
            tx: None,
        });
        drop(pending);
        self.events.publish(AppEvent::QuestionsChanged {
            thread_id: event.thread_id.clone(),
        });
        true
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
                    {"id":"format", "question":"Format?", "multiSelect":true},
                    {"id":"private", "question":"Private field?", "isSecret":true}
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
        let answers = QuestionAnswers::from([
            ("format".into(), vec!["PDF".into(), "CSV".into()]),
            ("private".into(), vec!["DONT_STORE".into()]),
        ]);
        pool.core
            .answer_questions(&chat.id, &id, answers.clone())
            .await
            .unwrap();
        assert_eq!(pending.await.unwrap(), Some(answers));
        let saved = pool.core.list_thread_events(&chat.id).await.unwrap();
        assert!(!format!("{saved:?}").contains("DONT_STORE"));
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
    async fn message_questions_expire_on_a_new_turn_or_provider_failure() {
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
        pool.settled(&chat, TaskStatus::Failed).await;
        assert!(pool.core.pending_questions().is_empty());
    }
}
