//! One place that decides what the error text of a provider means for a run.
//!
//! The order matters. "Your access token could not be refreshed" must not be
//! read as a network problem, and a refused account must not wait for a limit
//! that never resets.

use am_proto::{AccountProblemKind, AgentKind};

use crate::limits::detect_usage_limit;
use crate::network::{detect_network_error, summarize};
use crate::NormalizedEvent;

const MAX_MESSAGE_CHARS: usize = 2000;

/// The provider no longer accepts the stored sign-in. Only complete phrases of
/// the CLIs are listed: tools and MCP servers have sign-ins of their own, and
/// their errors must never take a working account out of rotation.
const CODEX_SIGN_IN: &[&str] = &[
    "your access token could not be refreshed",
    "your authentication session could not be refreshed",
    "your authentication token has been invalidated",
    "provided authentication token is expired",
    "could not parse your authentication token",
    "this account needs to sign in again",
    "incorrect api key provided",
    "unexpected status 401 unauthorized",
];
const CLAUDE_SIGN_IN: &[&str] = &[
    "please run /login",
    "failed to authenticate: oauth",
    "failed to authenticate: this login",
    "failed to authenticate: your claude.ai login",
    "failed to authenticate. api error: 401",
    "oauth token revoked",
    "oauth token has been revoked",
    "oauth token has expired",
    "oauth access token has expired",
    "invalid api key",
];

/// The sign-in is fine, but the provider does not serve this account.
const CODEX_BLOCKED: &[&str] = &[
    "deactivated_workspace",
    "account_deactivated",
    "account has been deactivated",
];
const CLAUDE_BLOCKED: &[&str] = &[
    "this organization can't receive replies from claude",
    "this organization has been disabled",
    "your account has been disabled",
    "your organization does not have access to claude",
    "your account does not have access to claude",
];

/// Trouble of the provider that passes by itself, in the words of the CLIs.
const TEMPORARY: &[&str] = &[
    "stream disconnected before completion",
    "experiencing high demand",
    "experiencing high load",
    "model is at capacity",
    "capacity is unavailable",
    "capacity unavailable",
    "server overloaded",
    "overloaded_error",
    "overloaded errors",
    "api error: overloaded",
    "internal server error",
    "bad gateway",
    "service unavailable",
    "gateway timeout",
    "temporarily limiting requests",
    "api is temporarily unavailable",
    "stream idle timeout",
    "agent loop died",
];

/// The event for a provider's error text, or `None` when there is no text.
pub(crate) fn failure_event(agent: AgentKind, message: &str) -> Option<NormalizedEvent> {
    let message = message.trim();
    if message.is_empty() {
        return None;
    }
    if let Some((reason, message)) = detect_account_rejection(agent, message) {
        return Some(NormalizedEvent::AccountRejected { reason, message });
    }
    // Claude Code uses these words to say that the account is not the problem.
    if !message.contains("not your usage limit") {
        if let Some(reset_at) = detect_usage_limit(message) {
            return Some(NormalizedEvent::UsageLimitReached { reset_at });
        }
    }
    if let Some(message) = detect_network_error(message) {
        return Some(NormalizedEvent::NetworkUnavailable { message });
    }
    Some(NormalizedEvent::Error {
        message: summarize(message, MAX_MESSAGE_CHARS),
        retryable: passes_by_itself(message),
    })
}

/// Some CLIs also send the final provider diagnostic as an assistant reply.
/// Only used to classify text on an already interrupted turn.
pub fn is_provider_notice(agent: AgentKind, text: &str) -> bool {
    let lower = text.trim().to_ascii_lowercase();
    lower.starts_with("api error:")
        || lower.starts_with("you've hit your limit")
        || matches!(
            failure_event(agent, text),
            Some(
                NormalizedEvent::UsageLimitReached { .. }
                    | NormalizedEvent::AccountRejected { .. }
                    | NormalizedEvent::NetworkUnavailable { .. }
                    | NormalizedEvent::Error {
                        retryable: true,
                        ..
                    }
            )
        )
}

/// The event for a CLI that ended without a result and without a word.
pub(crate) fn unexplained_end(agent: AgentKind, how: &str) -> NormalizedEvent {
    NormalizedEvent::Error {
        message: format!("{} ended unexpectedly ({how}).", agent.label()),
        retryable: true,
    }
}

/// Whether the same request is worth another try after a while.
fn passes_by_itself(text: &str) -> bool {
    let lower = text.to_lowercase();
    // An answer that was cut on purpose would be cut again.
    if lower.contains("content_filter") {
        return false;
    }
    TEMPORARY.iter().any(|phrase| lower.contains(phrase))
        || ["status ", "status: ", "api error: "].iter().any(|before| {
            lower.match_indices(before).any(|(at, _)| {
                let digits: String = lower[at + before.len()..]
                    .chars()
                    .take_while(char::is_ascii_digit)
                    .collect();
                digits.parse().is_ok_and(is_temporary_status)
            })
        })
}

/// HTTP answers that can be different after a while. A proxy or a VPN that is
/// off for a moment makes the provider answer with 403.
pub(crate) fn is_temporary_status(status: u64) -> bool {
    matches!(status, 403 | 408 | 409 | 425 | 429 | 500..=599)
}

/// Whether the provider refuses the account itself, with the line that says so.
/// The text of a crashed CLI can hold pages of other output around that line.
fn detect_account_rejection(agent: AgentKind, text: &str) -> Option<(AccountProblemKind, String)> {
    let (sign_in, blocked) = match agent {
        AgentKind::ClaudeCode => (CLAUDE_SIGN_IN, CLAUDE_BLOCKED),
        _ => (CODEX_SIGN_IN, CODEX_BLOCKED),
    };
    text.lines().find_map(|line| {
        let lower = line.to_lowercase().replace('\u{2019}', "'");
        let says = |phrases: &[&str]| phrases.iter().any(|phrase| lower.contains(phrase));
        // An organization that is switched off can also answer with 401.
        let reason = if says(blocked) {
            AccountProblemKind::Blocked
        } else if says(sign_in) {
            AccountProblemKind::SignIn
        } else {
            return None;
        };
        Some((reason, summarize(line.trim(), MAX_MESSAGE_CHARS)))
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn rejection(agent: AgentKind, text: &str) -> Option<AccountProblemKind> {
        match failure_event(agent, text) {
            Some(NormalizedEvent::AccountRejected { reason, .. }) => Some(reason),
            _ => None,
        }
    }

    #[test]
    fn codex_sign_ins_that_stopped_working_are_recognised() {
        for text in [
            "Your access token could not be refreshed because your refresh token was revoked. Please log out and sign in again.",
            "Your access token could not be refreshed because your refresh token has expired. Please log out and sign in again.",
            "Your access token could not be refreshed because your refresh token was already used. Please log out and sign in again.",
            "Your access token could not be refreshed because you have since logged out or signed in to another account. Please sign in again.",
            "Your access token could not be refreshed. Please log out and sign in again.",
            "unexpected status 401 Unauthorized: Your authentication token has been invalidated. Please try signing in again.",
        ] {
            assert_eq!(rejection(AgentKind::Codex, text), Some(AccountProblemKind::SignIn), "{text}");
        }
        assert_eq!(
            rejection(
                AgentKind::Codex,
                r#"unexpected status 402 Payment Required: {"detail":{"code":"deactivated_workspace"}}"#
            ),
            Some(AccountProblemKind::Blocked)
        );
    }

    #[test]
    fn claude_sign_ins_and_blocked_organizations_are_told_apart() {
        for text in [
            "Not logged in \u{b7} Please run /login",
            "OAuth token revoked \u{b7} Please run /login",
            "Login expired \u{b7} Please run /login",
            "Failed to authenticate: OAuth session expired and could not be refreshed",
            "Failed to authenticate. API Error: 401 {\"type\":\"error\"}",
        ] {
            assert_eq!(
                rejection(AgentKind::ClaudeCode, text),
                Some(AccountProblemKind::SignIn),
                "{text}"
            );
        }
        for text in [
            "API Error: This organization can't receive replies from Claude right now. An Admin of this organization can find the next step in the Anthropic Verification Portal",
            "API Error: This organization can\u{2019}t receive replies from Claude right now.",
            "This organization has been disabled.",
        ] {
            assert_eq!(
                rejection(AgentKind::ClaudeCode, text),
                Some(AccountProblemKind::Blocked),
                "{text}"
            );
        }
    }

    #[test]
    fn other_failures_leave_the_account_in_rotation() {
        for text in [
            "This content was flagged for possible cybersecurity risk.",
            "stream disconnected before completion: Incomplete response returned, reason: content_filter",
            "unexpected status 400 Bad Request: request 5031 is too large",
            "MCP server figma: OAuth token has expired, sign in to figma again",
            "The model `gpt-9` does not exist or you do not have access to it.",
        ] {
            assert!(
                matches!(
                    failure_event(AgentKind::Codex, text),
                    Some(NormalizedEvent::Error {
                        retryable: false,
                        ..
                    })
                ),
                "{text}"
            );
        }
        assert!(matches!(
            failure_event(
                AgentKind::Codex,
                "You've hit your usage limit. Try again later."
            ),
            Some(NormalizedEvent::UsageLimitReached { reset_at: None })
        ));
        assert!(matches!(
            failure_event(AgentKind::Codex, "error sending request for url"),
            Some(NormalizedEvent::NetworkUnavailable { .. })
        ));
        assert!(failure_event(AgentKind::Codex, " \n ").is_none());
    }

    #[test]
    fn trouble_of_the_provider_is_worth_another_try() {
        for (agent, text) in [
            (AgentKind::Codex, "stream disconnected before completion: idle timeout waiting for SSE"),
            (AgentKind::Codex, "exceeded retry limit, last status: 503 Service Unavailable, request id: 429a"),
            (AgentKind::Codex, "We\u{2019}re currently experiencing high demand, which may cause temporary errors."),
            (AgentKind::Codex, "Selected model is at capacity. Please try a different model."),
            (AgentKind::Codex, "unexpected status 403 Forbidden: <html>"),
            (AgentKind::Codex, "internal error; agent loop died unexpectedly"),
            (AgentKind::ClaudeCode, "API Error: 529 {\"type\":\"error\"}"),
            (AgentKind::ClaudeCode, "API Error: Repeated 529 Overloaded errors"),
            (AgentKind::ClaudeCode, "API Error: Server is temporarily limiting requests (not your usage limit)"),
            (AgentKind::ClaudeCode, "API Error: 500 {\"type\":\"error\",\"error\":{\"type\":\"api_error\",\"message\":\"Internal server error\"}}"),
        ] {
            assert!(
                matches!(
                    failure_event(agent, text),
                    Some(NormalizedEvent::Error { retryable: true, .. })
                ),
                "{text}"
            );
        }
        // A lost connection waits for the network instead.
        assert!(matches!(
            failure_event(
                AgentKind::Codex,
                "stream disconnected before completion: error sending request for url"
            ),
            Some(NormalizedEvent::NetworkUnavailable { .. })
        ));
    }

    #[test]
    fn only_the_line_about_the_account_is_kept_from_a_long_output() {
        let text = format!(
            "{}\nERROR Your access token could not be refreshed. Please log out and sign in again.\n{}",
            "loading tools\n".repeat(200),
            "connection reset\n".repeat(200)
        );
        let Some(NormalizedEvent::AccountRejected { message, .. }) =
            failure_event(AgentKind::Codex, &text)
        else {
            panic!("the refusal must win over the network lines");
        };
        assert_eq!(
            message,
            "ERROR Your access token could not be refreshed. Please log out and sign in again."
        );
    }
}
