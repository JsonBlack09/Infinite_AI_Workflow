use std::collections::{HashMap, HashSet};
use std::future::Future;
use std::pin::Pin;
use std::sync::Arc;

use am_proto::{QuestionAnswers, UserQuestion};
use serde_json::Value;
use tokio::task::JoinHandle;

use crate::ApprovalResponder;

/// Only advertise the form on transports that can actually return its answers.
/// Keep project and per-profile developer instructions intact.
pub(crate) fn question_guidance(tool: &str) -> String {
    format!(
        "When you need a clarification or choice from the user, or the user asks for a question form, use {tool} to show the interactive form and wait for the answer. Ask in the user's language with concise options when useful. Do not ask the same question in chat text, guess the answer or use a question to grant tool permissions. Skip the form when no user input is needed."
    )
}

type AnswerFuture = Pin<Box<dyn Future<Output = Option<QuestionAnswers>> + Send>>;
pub(super) type AskQuestions = dyn Fn(Vec<UserQuestion>) -> AnswerFuture + Send + Sync;

impl ApprovalResponder {
    pub(crate) fn waiting_for_input(&self) -> impl Drop + '_ {
        struct Waiting<'a>(&'a tokio::sync::watch::Sender<usize>);
        impl Drop for Waiting<'_> {
            fn drop(&mut self) {
                self.0.send_modify(|count| *count -= 1);
            }
        }
        self.input.send_modify(|count| *count += 1);
        Waiting(&self.input)
    }

    pub fn with_questions<F, Fut>(mut self, handler: F) -> Self
    where
        F: Fn(Vec<UserQuestion>) -> Fut + Send + Sync + 'static,
        Fut: Future<Output = Option<QuestionAnswers>> + Send + 'static,
    {
        self.questions = Some(Arc::new(move |questions| Box::pin(handler(questions))));
        self
    }

    pub(crate) fn supports_questions(&self) -> bool {
        self.questions.is_some()
    }

    pub fn skip_question_guidance(mut self, skip: bool) -> Self {
        self.skip_question_guidance = skip;
        self
    }

    pub(crate) fn wants_question_guidance(&self) -> bool {
        self.supports_questions() && !self.skip_question_guidance
    }

    pub(crate) async fn ask_questions(
        &self,
        input: &Value,
        claude: bool,
    ) -> Option<QuestionAnswers> {
        let ask = self.questions.as_ref()?;
        let mut questions: Vec<UserQuestion> =
            serde_json::from_value(input.get("questions")?.clone()).ok()?;
        let mut ids = HashSet::new();
        for (index, q) in questions.iter_mut().enumerate() {
            // Claude keys its answers by exact question text, Codex by id.
            if claude {
                q.id.clone_from(&q.question);
            }
            if q.id.trim().is_empty() || q.question.trim().is_empty() || !ids.insert(q.id.clone()) {
                return None;
            }
            if q.header.trim().is_empty() {
                q.header = format!("Question {}", index + 1);
            }
        }
        if questions.is_empty() {
            return None;
        }
        let _waiting = self.waiting_for_input();
        ask(questions).await
    }
}

/// Provider heartbeats and user input are independent. Exclude the union of
/// all outstanding prompts from the run limit, and restart the idle timer
/// once the last prompt is answered or withdrawn.
pub(crate) struct InputClock {
    count: tokio::sync::watch::Receiver<usize>,
    since: Option<tokio::time::Instant>,
}

impl InputClock {
    pub fn new(responder: Option<&ApprovalResponder>) -> Self {
        Self {
            count: responder
                .map(|r| r.input.subscribe())
                .unwrap_or_else(|| tokio::sync::watch::channel(0).1),
            since: None,
        }
    }

    pub fn running(&self) -> bool {
        self.since.is_none() && *self.count.borrow() == 0
    }

    pub async fn changed(&mut self) -> Option<std::time::Duration> {
        if self.count.changed().await.is_err() {
            return std::future::pending().await;
        }
        if *self.count.borrow_and_update() > 0 {
            self.since.get_or_insert_with(tokio::time::Instant::now);
            None
        } else {
            self.since.take().map(|start| start.elapsed())
        }
    }
}

/// Keep reading the provider while the user decides. Withdrawal, EOF and
/// Stop must drop the pending callback even if the user never opens the chat.
#[derive(Default)]
pub(crate) struct QuestionTasks(HashMap<String, JoinHandle<()>>);

impl QuestionTasks {
    pub fn start(&mut self, id: String, work: impl Future<Output = ()> + Send + 'static) {
        self.0.retain(|_, task| !task.is_finished());
        self.cancel(&id);
        self.0.insert(id, tokio::spawn(work));
    }

    pub fn cancel(&mut self, id: &str) {
        if let Some(task) = self.0.remove(id) {
            task.abort();
        }
    }
}

impl Drop for QuestionTasks {
    fn drop(&mut self) {
        for task in self.0.values() {
            task.abort();
        }
    }
}

#[tokio::test]
async fn overlapping_prompts_keep_provider_timers_suspended_until_the_last_withdrawal() {
    let responder = ApprovalResponder::new(|_| unreachable!());
    let mut timer = InputClock::new(Some(&responder));
    assert!(timer.running());
    let first = responder.waiting_for_input();
    assert_eq!(timer.changed().await, None);
    let second = responder.waiting_for_input();
    drop(first);
    assert_eq!(timer.changed().await, None);
    assert!(!timer.running());
    drop(second);
    assert!(timer.changed().await.is_some());
    assert!(timer.running());
}
