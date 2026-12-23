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
        ask(questions).await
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
