//! What Codex knows about an account: how much of its limits is left and
//! whether it has earned resets of them. A run reports the limits of its own
//! account, an idle one is asked through a server without a conversation.

use std::future::Future;

use tokio::task::JoinHandle;

use super::*;
use crate::{AccountLimits, ProviderUsage, ProviderUsageWindow};

const READ_LIMITS: &str = "account/rateLimits/read";
/// Long enough for a slow network: the server may be refreshing the stored
/// sign-in, and stopping it then would sign the account out.
const LIMITS_DEADLINE: Duration = Duration::from_secs(45);
const RESET_DEADLINE: Duration = Duration::from_secs(15);
/// How long the server may take to end by itself.
const EXIT_GRACE: Duration = Duration::from_secs(10);

/// Asks for the limits of the account that `env` selects. The error is
/// `AccountRejected` when Codex can no longer use the stored sign-in.
pub(crate) async fn account_limits(
    env: &[(String, String)],
) -> Result<AccountLimits, NormalizedEvent> {
    verdict(ask(env, LIMITS_DEADLINE, read_limits).await)
}

/// Uses one earned reset of the limits. `false` when the account has none.
pub async fn redeem_codex_reset(env: &[(String, String)]) -> Result<bool, String> {
    ask(env, RESET_DEADLINE, redeem_reset).await
}

/// Starts a server that only answers one question about its account.
async fn ask<T, F>(
    env: &[(String, String)],
    deadline: Duration,
    question: impl FnOnce(Rpc) -> F,
) -> Result<T, String>
where
    F: Future<Output = Result<T, String>>,
{
    let args = ["app-server".to_string()];
    // A neutral directory: no project configuration applies to the question.
    let mut child = spawn_host_piped_stdin(BIN, &args, &std::env::temp_dir(), env)
        .await
        .map_err(|err| err.to_string())?;
    let (Some(stdin), Some(stdout)) = (child.take_stdin(), child.take_stdout()) else {
        return Err("codex app-server has no pipes".into());
    };
    drain_stderr(child.take_stderr());
    let mut link = Link::open(stdin, stdout);
    let answer = tokio::time::timeout(deadline, question(link.rpc.clone()))
        .await
        .unwrap_or_else(|_| Err("codex app-server did not answer in time".into()));
    // Without its input the server ends by itself, after it has stored a
    // sign-in that it refreshed for this question.
    link.close_input().await;
    if tokio::time::timeout(EXIT_GRACE, child.wait())
        .await
        .is_err()
    {
        child.kill_group();
        let _ = child.wait().await;
    }
    link.reader.abort();
    answer
}

/// The two directions of a server that has no conversation.
struct Link {
    rpc: Rpc,
    writer: JoinHandle<()>,
    reader: JoinHandle<()>,
}

impl Link {
    fn open(
        input: impl AsyncWrite + Send + Unpin + 'static,
        output: impl AsyncRead + Send + Unpin + 'static,
    ) -> Self {
        let (out_tx, out_rx) = mpsc::channel(8);
        let pending = PendingResponses::default();
        // Nobody listens to the events of a conversation that does not exist.
        let (events_tx, _) = mpsc::channel(1);
        let (terminal_tx, _) = oneshot::channel();
        Self {
            writer: tokio::spawn(writer(input, out_rx)),
            reader: tokio::spawn(reader(
                output,
                pending.clone(),
                events_tx,
                out_tx.clone(),
                ApprovalResponder::new(|_| Box::pin(async { ApprovalDecision::Deny })),
                terminal_tx,
                Arc::default(),
            )),
            rpc: Rpc {
                out_tx,
                pending,
                next_id: Arc::new(AtomicU64::new(1)),
            },
        }
    }

    async fn close_input(&mut self) {
        self.writer.abort();
        let _ = (&mut self.writer).await;
    }
}

/// `None` when the provider took the sign-in back for good.
async fn read_limits(rpc: Rpc) -> Result<Option<AccountLimits>, String> {
    rpc.initialize().await?;
    let mut answer = rpc.request(READ_LIMITS, json!({})).await;
    if answer
        .as_ref()
        .is_err_and(|message| message.contains("401 Unauthorized"))
    {
        // The stored access was withdrawn before its time, so it takes a new
        // one. An answer without an account means that Codex was refused one.
        // Any other trouble, such as a lost network, says nothing about that.
        let account = rpc
            .request("account/read", json!({ "refreshToken": true }))
            .await
            .unwrap_or_default();
        if account["requiresOpenaiAuth"] == true && account["account"].is_null() {
            return Ok(None);
        }
        answer = rpc.request(READ_LIMITS, json!({})).await;
    }
    match answer {
        // An API key is paid by use and has no such limits.
        Err(message) if message.contains("authentication required to read rate limits") => {
            Ok(Some(AccountLimits::default()))
        }
        answer => Ok(Some(parse_answer(&answer?))),
    }
}

fn verdict(
    answer: Result<Option<AccountLimits>, String>,
) -> Result<AccountLimits, NormalizedEvent> {
    match answer {
        Ok(Some(limits)) => Ok(limits),
        Ok(None) => Err(NormalizedEvent::AccountRejected {
            reason: AccountProblemKind::SignIn,
            message: "Codex could not renew the stored sign-in because it was revoked.".into(),
        }),
        Err(message) => Err(NormalizedEvent::Error {
            message,
            retryable: true,
        }),
    }
}

async fn redeem_reset(rpc: Rpc) -> Result<bool, String> {
    rpc.initialize().await?;
    let answer = rpc
        .request(
            "account/rateLimitResetCredit/consume",
            json!({ "idempotencyKey": am_proto::new_id() }),
        )
        .await?;
    Ok(matches!(
        answer.get("outcome").and_then(Value::as_str),
        Some("reset" | "alreadyRedeemed")
    ))
}

fn parse_answer(answer: &Value) -> AccountLimits {
    let limits = account_wide(answer);
    let has_credits = ["hasCredits", "unlimited"].iter().any(|name| {
        limits
            .and_then(|limits| limits.get("credits")?.get(*name)?.as_bool())
            .unwrap_or(false)
    });
    let reached = limits
        .and_then(|limits| limits.get("rateLimitReachedType"))
        .is_some_and(|kind| !kind.is_null());
    let allowed = answer.get("ordinaryUsageAllowed").and_then(Value::as_bool);
    AccountLimits {
        usage: parse_usage_windows(answer),
        usable: match allowed {
            Some(true) => Some(true),
            // Bought credits go on where the included usage ends.
            _ if has_credits => None,
            Some(false) => Some(false),
            None => reached.then_some(false),
        },
    }
}

/// The part of an answer or a notification that is about the whole account.
/// Limits with an id of their own belong to single models.
fn account_wide(value: &Value) -> Option<&Value> {
    let limits = value
        .pointer("/rateLimitsByLimitId/codex")
        .filter(|limits| limits.is_object())
        .or_else(|| value.get("rateLimits"))
        .unwrap_or(value);
    match limits.get("limitId").and_then(Value::as_str) {
        Some(id) if id != "codex" => None,
        _ => Some(limits),
    }
}

/// The limits a notification reports, if any. Codex leaves out what it was not
/// told, which does not mean that a window is gone.
pub(super) fn limit_report(value: &Value) -> Option<NormalizedEvent> {
    let usage = parse_usage_windows(value);
    (usage != ProviderUsage::default()).then(|| NormalizedEvent::QuotaReport {
        usage: Box::new(usage),
        final_sample: false,
    })
}

fn parse_usage_windows(value: &Value) -> ProviderUsage {
    let limits = account_wide(value);
    let window = |names: &[&str], matches: fn(&str, f64) -> bool| {
        find_window(limits?, names, matches).and_then(parse_window)
    };
    ProviderUsage {
        five_hour: window(&["5h", "five_hour"], |name, minutes| {
            name.contains("5h") || (1.0..=1_440.0).contains(&minutes)
        }),
        weekly: window(&["7d", "weekly"], |name, minutes| {
            name.contains("7d") || name.contains("week") || minutes >= 10_000.0
        }),
        checked_at: None,
    }
}

fn window_minutes(map: &serde_json::Map<String, Value>) -> Option<f64> {
    map.get("window_duration_mins")
        .or_else(|| map.get("windowDurationMins"))
        .and_then(Value::as_f64)
}

/// Finds a window by the key it is stored under, or by its name or length.
fn find_window<'a>(
    value: &'a Value,
    names: &[&str],
    matches: fn(&str, f64) -> bool,
) -> Option<&'a Value> {
    match value {
        Value::Object(map) => {
            if let Some(window) = names.iter().find_map(|name| map.get(*name)) {
                return Some(window);
            }
            let name = map
                .get("window")
                .or_else(|| map.get("duration"))
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_ascii_lowercase();
            if matches(&name, window_minutes(map).unwrap_or(0.0)) {
                return Some(value);
            }
            map.values()
                .find_map(|value| find_window(value, names, matches))
        }
        Value::Array(items) => items
            .iter()
            .find_map(|value| find_window(value, names, matches)),
        _ => None,
    }
}

fn parse_window(window: &Value) -> Option<ProviderUsageWindow> {
    let map = window.as_object()?;
    let number = |names: &[&str]| {
        names.iter().find_map(|name| {
            let value = map.get(*name)?;
            value
                .as_f64()
                .or_else(|| value.as_str().and_then(|text| text.parse().ok()))
        })
    };
    let used = number(&["used_percent", "usedPercent", "percent_used", "percentUsed"])
        .or_else(|| number(&["remaining_percent", "remainingPercent"]).map(|left| 100.0 - left))?;
    Some(ProviderUsageWindow {
        percent_per_hour: None,
        forecasts: vec![],
        used_percent: used.clamp(0.0, 100.0),
        reset_at: ["reset_at", "resetAt", "resets_at", "resetsAt"]
            .iter()
            .find_map(|name| map.get(*name))
            .and_then(parse_reset_at),
        minutes: window_minutes(map).map(|minutes| minutes as u32),
    })
}

fn parse_reset_at(value: &Value) -> Option<DateTime<Utc>> {
    if let Some(text) = value.as_str() {
        return DateTime::parse_from_rfc3339(text)
            .ok()
            .map(|value| value.with_timezone(&Utc));
    }
    let seconds = value.as_f64()?;
    let seconds = if seconds > 10_000_000_000.0 {
        seconds / 1_000.0
    } else {
        seconds
    };
    DateTime::from_timestamp(seconds as i64, 0)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Both windows as Codex 0.179 sends them, with the numbers of a real run.
    fn snapshot(five_hour: u32, weekly: u32) -> Value {
        json!({
            "limitId": "codex",
            "limitName": null,
            "primary": { "usedPercent": five_hour, "windowDurationMins": 300, "resetsAt": 1797914400_i64 },
            "secondary": { "usedPercent": weekly, "windowDurationMins": 10080, "resetsAt": 1798370069_i64 },
            "credits": { "hasCredits": false, "unlimited": false, "balance": "0" },
            "planType": "plus",
            "rateLimitReachedType": null
        })
    }

    fn used(value: &Value) -> (Option<f64>, Option<f64>) {
        let usage = parse_usage_windows(value);
        let percent =
            |window: Option<ProviderUsageWindow>| window.map(|window| window.used_percent);
        (percent(usage.five_hour), percent(usage.weekly))
    }

    #[test]
    fn both_windows_are_read_with_their_length_and_reset() {
        let usage = parse_usage_windows(&json!({ "rateLimits": snapshot(28, 98) }));
        let five_hour = usage.five_hour.unwrap();
        assert_eq!(five_hour.used_percent, 28.0);
        assert_eq!(five_hour.minutes, Some(300));
        assert_eq!(five_hour.reset_at, DateTime::from_timestamp(1797914400, 0));
        let weekly = usage.weekly.unwrap();
        assert_eq!(weekly.used_percent, 98.0);
        assert_eq!(weekly.minutes, Some(10_080));
        assert_eq!(weekly.reset_at, DateTime::from_timestamp(1798370069, 0));
    }

    #[test]
    fn a_window_that_is_not_mentioned_gives_no_number() {
        // Codex sends this right after an account has reached its limit.
        let sparse = json!({ "rateLimits": {
            "limitId": "premium", "primary": null, "secondary": null, "rateLimitReachedType": null
        }});
        assert!(limit_report(&sparse).is_none());
        assert_eq!(
            used(&json!({ "rateLimits": { "secondary": snapshot(0, 40)["secondary"] } })),
            (None, Some(40.0))
        );
        assert_eq!(
            used(&json!({ "primary": { "usedPercent": 18.5 } })),
            (None, None)
        );
    }

    #[test]
    fn the_limit_of_a_single_model_is_not_the_one_of_the_account() {
        let mut model = snapshot(100, 100);
        model["limitId"] = json!("codex_spark");
        assert!(limit_report(&json!({ "rateLimits": model })).is_none());
        assert_eq!(
            used(&json!({
                "rateLimits": model,
                "rateLimitsByLimitId": { "codex": snapshot(5, 6), "codex_spark": model }
            })),
            (Some(5.0), Some(6.0))
        );
    }

    #[test]
    fn older_shapes_are_still_understood() {
        assert_eq!(
            used(
                &json!({ "primary": { "window": "7d", "remainingPercent": 81.5, "resetAt": 1785000000_i64 } })
            ),
            (None, Some(18.5))
        );
        assert_eq!(
            used(
                &json!({ "limits": { "5h": { "used_percent": "12" }, "weekly": { "used_percent": 140 } } })
            ),
            (Some(12.0), Some(100.0))
        );
    }

    #[test]
    fn only_the_provider_decides_whether_an_account_can_be_used() {
        let usable = |allowed: Value, patch: Value| {
            let mut limits = snapshot(100, 40);
            for (key, value) in patch.as_object().unwrap() {
                limits[key] = value.clone();
            }
            parse_answer(&json!({ "rateLimits": limits, "ordinaryUsageAllowed": allowed })).usable
        };
        assert_eq!(usable(json!(true), json!({})), Some(true));
        assert_eq!(usable(json!(false), json!({})), Some(false));
        assert_eq!(usable(Value::Null, json!({})), None);
        assert_eq!(
            usable(
                Value::Null,
                json!({ "rateLimitReachedType": "rate_limit_reached" })
            ),
            Some(false)
        );
        let credits = json!({ "credits": { "hasCredits": true, "unlimited": false } });
        assert_eq!(usable(json!(false), credits), None);
        assert_eq!(parse_answer(&Value::Null), AccountLimits::default());
    }

    /// A server that answers the expected methods one after the other.
    fn server(script: Vec<(&'static str, Result<Value, &'static str>)>) -> (Link, JoinHandle<()>) {
        let (ours, theirs) = tokio::io::duplex(16 * 1024);
        let (output, input) = tokio::io::split(ours);
        let task = tokio::spawn(async move {
            let (requests, mut answers) = tokio::io::split(theirs);
            let mut requests = BufReader::new(requests).lines();
            for (method, answer) in script {
                let line = requests.next_line().await.unwrap().expect("a request");
                let request: Value = serde_json::from_str(&line).unwrap();
                assert_eq!(request["method"], method);
                let Some(id) = request.get("id") else {
                    continue;
                };
                let answer = match answer {
                    Ok(result) => json!({ "id": id, "result": result }),
                    Err(message) => {
                        json!({ "id": id, "error": { "code": -32603, "message": message } })
                    }
                };
                answers
                    .write_all(format!("{answer}\n").as_bytes())
                    .await
                    .unwrap();
            }
            assert!(requests.next_line().await.unwrap().is_none());
        });
        (Link::open(input, output), task)
    }

    const REFUSED: &str = "failed to fetch codex rate limits: GET https://example.test/usage failed: 401 Unauthorized; content-type=application/json; body={}";

    async fn answer(
        script: Vec<(&'static str, Result<Value, &'static str>)>,
    ) -> Result<AccountLimits, NormalizedEvent> {
        let mut all = vec![
            ("initialize", Ok(json!({}))),
            ("initialized", Ok(Value::Null)),
        ];
        all.extend(script);
        let (link, task) = server(all);
        let result = verdict(read_limits(link.rpc.clone()).await);
        finish(link, task).await;
        result
    }

    /// Ends the server and checks that it was asked everything it expected.
    async fn finish(mut link: Link, server: JoinHandle<()>) {
        link.close_input().await;
        link.reader.abort();
        let _ = (&mut link.reader).await;
        server.await.unwrap();
    }

    #[tokio::test]
    async fn a_withdrawn_access_is_renewed_before_the_account_counts_as_refused() {
        let limits = json!({ "rateLimits": snapshot(10, 20), "ordinaryUsageAllowed": true });
        let read = answer(vec![(READ_LIMITS, Ok(limits.clone()))])
            .await
            .unwrap();
        assert_eq!(read.usable, Some(true));

        let signed_in = json!({ "account": { "type": "chatgpt" }, "requiresOpenaiAuth": true });
        for account in [
            Ok(signed_in),
            Err("workspace routing discovery missing backend origin"),
        ] {
            let renewed = answer(vec![
                (READ_LIMITS, Err(REFUSED)),
                ("account/read", account),
                (READ_LIMITS, Ok(limits.clone())),
            ])
            .await
            .unwrap();
            assert_eq!(renewed.usage.five_hour.unwrap().used_percent, 10.0);
        }

        // What Codex 0.179 answers when its refresh token is refused.
        let signed_out = json!({ "account": null, "requiresOpenaiAuth": true });
        assert!(matches!(
            answer(vec![
                (READ_LIMITS, Err(REFUSED)),
                ("account/read", Ok(signed_out)),
            ])
            .await,
            Err(NormalizedEvent::AccountRejected {
                reason: AccountProblemKind::SignIn,
                ..
            })
        ));
    }

    #[tokio::test]
    async fn other_failures_say_nothing_about_the_account() {
        let signed_in = json!({ "account": { "type": "chatgpt" }, "requiresOpenaiAuth": true });
        for script in [
            vec![(
                READ_LIMITS,
                Err("failed to fetch codex rate limits: error sending request for url"),
            )],
            vec![(
                READ_LIMITS,
                Err("failed to fetch codex rate limits: GET https://example.test/usage failed: 503 Service Unavailable; content-type=text/html; body="),
            )],
            // The access is old, and the network fails while it is renewed.
            vec![
                (READ_LIMITS, Err(REFUSED)),
                ("account/read", Ok(signed_in)),
                (READ_LIMITS, Err(REFUSED)),
            ],
        ] {
            assert!(matches!(
                answer(script).await,
                Err(NormalizedEvent::Error { retryable: true, .. })
            ));
        }
        let key = "chatgpt authentication required to read rate limits";
        assert_eq!(
            answer(vec![(READ_LIMITS, Err(key))]).await.unwrap(),
            AccountLimits::default()
        );
    }

    #[tokio::test]
    async fn an_earned_reset_is_used_once() {
        for (outcome, redeemed) in [
            ("reset", true),
            ("alreadyRedeemed", true),
            ("noCredit", false),
        ] {
            let (link, task) = server(vec![
                ("initialize", Ok(json!({}))),
                ("initialized", Ok(Value::Null)),
                (
                    "account/rateLimitResetCredit/consume",
                    Ok(json!({ "outcome": outcome })),
                ),
            ]);
            assert_eq!(redeem_reset(link.rpc.clone()).await, Ok(redeemed));
            finish(link, task).await;
        }
    }
}
