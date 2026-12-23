use chrono::{
    DateTime, Datelike, Duration, Month, NaiveDate, NaiveDateTime, NaiveTime, Utc, Weekday,
};

pub(crate) fn detect_usage_limit(text: &str) -> Option<Option<DateTime<Utc>>> {
    if !looks_like_limit(text) {
        return None;
    }
    Some(parse_reset_at(text))
}

fn looks_like_limit(text: &str) -> bool {
    let lower = text.to_lowercase();
    lower.contains("usage limit")
        || lower.contains("rate limit")
        || lower.contains("limit reached")
        || lower.contains("spend limit")
        || lower.contains("too many requests")
        || lower.contains("quota")
        || has_status_429(&lower)
}

/// The HTTP status 429 as a word of its own. The same digits inside an id, an
/// address or a longer number say nothing about limits.
fn has_status_429(text: &str) -> bool {
    text.match_indices("429").any(|(at, digits)| {
        let is_part_of_a_word =
            |c: Option<char>| c.is_some_and(|c| c.is_ascii_alphanumeric() || "-_/.%".contains(c));
        let after = &text[at + digits.len()..];
        // A sentence may end right after the number.
        let after = after.strip_prefix('.').map_or(after, |rest| {
            if rest.starts_with(|c: char| c.is_ascii_alphanumeric()) {
                after
            } else {
                rest
            }
        });
        !is_part_of_a_word(text[..at].chars().next_back())
            && !is_part_of_a_word(after.chars().next())
    })
}

fn parse_reset_at(text: &str) -> Option<DateTime<Utc>> {
    parse_rfc3339(text)
        .or_else(|| parse_relative(text))
        .or_else(|| parse_epoch_seconds(text))
        .or_else(|| parse_clock_time(text))
}

fn parse_rfc3339(text: &str) -> Option<DateTime<Utc>> {
    for raw in text.split_whitespace() {
        let token = raw
            .trim_matches(|c: char| {
                !(c.is_ascii_alphanumeric() || matches!(c, '-' | ':' | '.' | '+' | 'T' | 'Z'))
            })
            .trim_end_matches([',', '.', ';', ')', ']', '}']);
        if let Ok(dt) = DateTime::parse_from_rfc3339(token) {
            return Some(dt.with_timezone(&Utc));
        }
    }
    None
}

fn parse_relative(text: &str) -> Option<DateTime<Utc>> {
    let lower = text.to_lowercase();
    for marker in [
        "try again in",
        "retry in",
        "retry after",
        "resets in",
        "reset in",
        "available in",
    ] {
        if let Some(idx) = lower.find(marker) {
            let after = &lower[idx + marker.len()..];
            if let Some(duration) = parse_duration(after) {
                return Some(Utc::now() + duration);
            }
        }
    }
    None
}

/// Parse `1 hour`, `30 minutes`, `90s`, and compounds like `1 hour 30 minutes`
/// or `1h30m`.
fn parse_duration(input: &str) -> Option<Duration> {
    let mut rest = input.trim_start();
    let mut total: Option<Duration> = None;
    for _ in 0..3 {
        let digits: String = rest.chars().take_while(|c| c.is_ascii_digit()).collect();
        if digits.is_empty() {
            break;
        }
        let amount = digits.parse::<i64>().ok()?;
        rest = rest[digits.len()..].trim_start();
        let unit_len = rest
            .find(|c: char| !c.is_ascii_alphabetic())
            .unwrap_or(rest.len());
        let unit = &rest[..unit_len];
        let piece = if unit.starts_with("sec") || unit == "s" {
            Duration::seconds(amount)
        } else if unit.starts_with("min") || unit == "m" {
            Duration::minutes(amount)
        } else if unit.starts_with("hour") || unit.starts_with("hr") || unit == "h" {
            Duration::hours(amount)
        } else if unit.starts_with("day") || unit == "d" {
            Duration::days(amount)
        } else {
            break;
        };
        total = Some(total.unwrap_or_else(Duration::zero) + piece);
        rest = rest[unit_len..]
            .trim_start()
            .trim_start_matches("and")
            .trim_start();
    }
    total
}

/// A 10-digit unix timestamp in the message (e.g. `resets at 1751522400`),
/// bounded to the plausible near future so version strings don't match.
fn parse_epoch_seconds(text: &str) -> Option<DateTime<Utc>> {
    let now = Utc::now();
    for raw in text.split(|c: char| !c.is_ascii_digit()) {
        if raw.len() != 10 {
            continue;
        }
        let Ok(secs) = raw.parse::<i64>() else {
            continue;
        };
        let Some(candidate) = DateTime::from_timestamp(secs, 0) else {
            continue;
        };
        // Sanity window: a limit reset lands between now and 8 days out.
        if candidate > now && candidate < now + Duration::days(8) {
            return Some(candidate);
        }
    }
    None
}

/// The farthest a reset can plausibly lie ahead: a month plus some slack.
const MAX_RESET_DAYS: i64 = 40;

/// Local times the CLIs actually emit. Codex prints "Try again at 2:30 PM" for a
/// reset today and "try again at Dec 22nd, 2026 12:43 AM" for a later one, Claude
/// Code "Your limit will reset at 7pm (America/Chicago)" or "resets Oct 14, 10am".
/// The CLI runs on this host, so all of them are in this machine's local time.
fn parse_clock_time(text: &str) -> Option<DateTime<Utc>> {
    use chrono::{Local, TimeZone};

    let moment = parse_local_moment(text, Local::now().naive_local())?;
    Local
        .from_local_datetime(&moment)
        .earliest()
        .map(|dt| dt.with_timezone(&Utc))
}

fn parse_local_moment(text: &str, now: NaiveDateTime) -> Option<NaiveDateTime> {
    let lower = text.to_lowercase();
    ["reset", "again", "available"]
        .iter()
        .flat_map(|marker| lower.match_indices(marker))
        .find_map(|(idx, marker)| {
            let rest = lower[idx + marker.len()..].trim_start_matches('s');
            let rest = rest.strip_prefix(':').unwrap_or(rest);
            moment_after(skip_word(skip_word(rest, "on"), "at"), now)
        })
}

/// Drop `word` and the blanks and commas around it from the start of `input`.
fn skip_word<'a>(input: &'a str, word: &str) -> &'a str {
    let blank = |c: char| c.is_whitespace() || c == ',';
    let input = input.trim_start_matches(blank);
    match input.strip_prefix(word) {
        Some(rest) if rest.starts_with(blank) => rest.trim_start_matches(blank),
        _ => input,
    }
}

fn take_number(input: &str) -> Option<(u32, &str)> {
    let end = input
        .find(|c: char| !c.is_ascii_digit())
        .unwrap_or(input.len());
    Some((input[..end].parse().ok()?, &input[end..]))
}

/// `[weekday] [month day[suffix][, year]] [at] time`
fn moment_after(input: &str, now: NaiveDateTime) -> Option<NaiveDateTime> {
    let end = input
        .find(|c: char| !c.is_ascii_alphabetic())
        .unwrap_or(input.len());
    let (word, rest) = (&input[..end], &input[end..]);
    if let Ok(weekday) = word.parse::<Weekday>() {
        let (time, margin) = parse_time(skip_word(rest, "at"))?;
        let ahead = (7 + weekday.num_days_from_monday() - now.weekday().num_days_from_monday()) % 7;
        let moment = (now.date() + Duration::days(ahead.into())).and_time(time) + margin;
        return Some(if moment <= now {
            moment + Duration::days(7)
        } else {
            moment
        });
    }
    if word.is_empty() {
        let (time, margin) = parse_time(input)?;
        let moment = now.date().and_time(time) + margin;
        return Some(if moment > now {
            moment
        } else if now - moment < JUST_PASSED {
            now + Duration::minutes(1)
        } else {
            moment + Duration::days(1)
        });
    }

    let month = if word == "sept" { "sep" } else { word }
        .parse::<Month>()
        .ok()?
        .number_from_month();
    let (day, rest) = take_number(rest.trim_start())?;
    let rest = ["st", "nd", "rd", "th"]
        .iter()
        .find_map(|suffix| rest.strip_prefix(suffix))
        .unwrap_or(rest);
    let rest = skip_word(rest, "at");
    let (year, rest) = match take_number(rest) {
        Some((year, rest)) if (2000..=2200).contains(&year) => (Some(year as i32), rest),
        _ => (None, rest),
    };
    let (time, margin) = parse_time(skip_word(rest, "at"))?;
    let on = |year: i32| Some(NaiveDate::from_ymd_opt(year, month, day)?.and_time(time) + margin);
    let moment = match year {
        Some(year) => on(year)?,
        // Without a year it is the next such date.
        None => on(now.year())
            .filter(|moment| *moment > now - JUST_PASSED)
            .or_else(|| on(now.year() + 1))?,
    };
    if moment > now && moment <= now + Duration::days(MAX_RESET_DAYS) {
        Some(moment)
    } else if moment <= now && now - moment < JUST_PASSED {
        Some(now + Duration::minutes(1))
    } else {
        None
    }
}

/// A reset that lies this little in the past is about to take effect. Reading it
/// as the same time tomorrow would leave the account unused for a whole day.
const JUST_PASSED: Duration = Duration::minutes(10);

/// A time like "7pm", "2:30 PM" or "19:30", and how far the real moment can lie
/// behind it: minutes are printed without their seconds.
fn parse_time(input: &str) -> Option<(NaiveTime, Duration)> {
    let (hour, rest) = take_number(input)?;
    let (minute, suffix) = match rest.strip_prefix(':') {
        Some(rest) => {
            let (minute, rest) = take_number(rest)?;
            (Some(minute), rest.trim_start())
        }
        None => (None, rest.trim_start()),
    };
    let hour = match (suffix.get(..2), hour) {
        (Some("am"), 12) => 0,
        (Some("pm"), 1..=11) => hour + 12,
        (Some("am"), 1..=11) | (Some("pm"), 12) => hour,
        // A bare number without am, pm or minutes is too ambiguous.
        _ if minute.is_some() => hour,
        _ => return None,
    };
    let margin = Duration::minutes(if minute.is_some() { 1 } else { 0 });
    Some((
        NaiveTime::from_hms_opt(hour, minute.unwrap_or(0), 0)?,
        margin,
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_limit_without_reset_time() {
        assert!(matches!(
            detect_usage_limit("Rate limit reached. Try again later."),
            Some(None)
        ));
    }

    #[test]
    fn the_status_429_counts_only_as_a_word_of_its_own() {
        for text in [
            "API Error: 429 Too Many",
            "status=429",
            "The server answered 429.",
            "HTTP 429: slow down",
            "(429)",
        ] {
            assert!(detect_usage_limit(text).is_some(), "{text}");
        }
        for text in [
            "Request id 7f429ab1 failed",
            "see https://example.com/issues/1429",
            "worker 429-a stopped",
            "took 14.29 seconds, 4290 bytes",
            "version 1.429.0 is not supported",
        ] {
            assert!(detect_usage_limit(text).is_none(), "{text}");
        }
    }

    #[test]
    fn detects_monthly_spend_limit() {
        assert!(matches!(
            detect_usage_limit(
                "You've hit your monthly spend limit · raise it at claude.ai/settings/usage"
            ),
            Some(None)
        ));
    }

    #[test]
    fn parses_rfc3339_reset_time() {
        let reset =
            detect_usage_limit("Usage limit reached. Try again after 2026-06-24T12:30:00Z.");

        assert_eq!(
            reset.flatten().map(|dt| dt.to_rfc3339()),
            Some("2026-06-24T12:30:00+00:00".to_string())
        );
    }

    #[test]
    fn parses_relative_reset_time() {
        let before = Utc::now() + Duration::minutes(29);
        let reset = detect_usage_limit("Too many requests. Retry in 30 minutes.")
            .flatten()
            .unwrap();
        let after = Utc::now() + Duration::minutes(31);

        assert!(reset >= before);
        assert!(reset <= after);
    }

    #[test]
    fn parses_compound_and_retry_after_durations() {
        // Codex-style "retry after".
        let reset = detect_usage_limit("Rate limit exceeded, retry after 90s")
            .flatten()
            .unwrap();
        assert!(reset <= Utc::now() + Duration::seconds(95));

        // Compound duration.
        let reset = detect_usage_limit("Usage limit reached. Try again in 1 hour 30 minutes.")
            .flatten()
            .unwrap();
        let expected = Utc::now() + Duration::minutes(90);
        assert!((reset - expected).num_seconds().abs() < 10);
    }

    #[test]
    fn parses_epoch_reset_timestamp() {
        let target = Utc::now() + Duration::hours(3);
        let message = format!(
            "429 too many requests; quota resets at {}",
            target.timestamp()
        );
        let reset = detect_usage_limit(&message).flatten().unwrap();
        assert_eq!(reset.timestamp(), target.timestamp());
    }

    #[test]
    fn epoch_parsing_ignores_past_and_far_future_numbers() {
        // A past timestamp (e.g. a build id) must not be treated as a reset.
        let message = "usage limit hit, request id 1500000000".to_string();
        assert_eq!(detect_usage_limit(&message), Some(None));
    }

    #[test]
    fn parses_claude_style_clock_reset() {
        // "Your limit will reset at 7pm (America/Chicago)." — the clock is
        // interpreted in host-local time and always lands in the future.
        let reset = detect_usage_limit(
            "You've reached your usage limit. Your limit will reset at 7pm (America/Chicago).",
        )
        .flatten()
        .expect("clock time parsed");
        assert!(reset > Utc::now());
        assert!(reset <= Utc::now() + Duration::days(1));
    }

    #[test]
    fn parses_codex_style_clock_reset_with_minutes() {
        let text = "You've hit your usage limit. Try again at 2:30 pm.";
        assert!(detect_usage_limit(text)
            .flatten()
            .is_some_and(|t| t > Utc::now()));
        assert_eq!(
            parse_local_moment(text, local("2026-12-22 14:25:29")),
            Some(local("2026-12-22 14:31:00"))
        );
        // A reset that just passed retries one minute from now, including seconds.
        assert_eq!(
            parse_local_moment(text, local("2026-12-22 14:33:29")),
            Some(local("2026-12-22 14:34:29"))
        );
    }

    #[test]
    fn bare_ambiguous_numbers_do_not_parse_as_clock() {
        // "at 3" with no am/pm or minutes is too ambiguous to schedule on.
        assert_eq!(
            detect_usage_limit("quota exceeded, docs at 3 for details"),
            Some(None)
        );
    }

    fn local(text: &str) -> NaiveDateTime {
        NaiveDateTime::parse_from_str(text, "%Y-%m-%d %H:%M:%S").unwrap()
    }

    #[test]
    fn parses_the_dated_reset_codex_prints_for_another_day() {
        let message = |at: &str| {
            format!(
                "You've hit your usage limit. Upgrade to Pro (https://chatgpt.com/explore/pro), \
                 visit https://chatgpt.com/settings/usage to purchase more credits or try again at {at}."
            )
        };
        let now = local("2026-12-21 22:15:30");
        let parse = |at: &str| parse_local_moment(&message(at), now);
        assert_eq!(
            parse("Dec 22nd, 2026 12:43 AM"),
            Some(local("2026-12-22 00:44:00")),
            "the seconds are missing in the text, so wait for the end of that minute"
        );
        assert_eq!(
            parse("Dec 27th, 2026 3:05 PM"),
            Some(local("2026-12-27 15:06:00"))
        );
        assert_eq!(
            parse("Jan 1st, 2027 12:00 PM"),
            Some(local("2027-01-01 12:01:00"))
        );
        assert_eq!(parse("Dec 3rd, 2026 9:00 AM"), None, "long past");
        assert_eq!(parse("Feb 31st, 2027 9:00 AM"), None, "no such day");
        assert_eq!(parse("Dec 22nd, 2031 9:00 AM"), None, "not plausible");
        assert!(detect_usage_limit(&message("Dec 22nd, 2026 12:43 AM")).is_some());
    }

    #[test]
    fn parses_dates_without_a_year_and_weekdays() {
        let now = local("2026-12-29 10:00:00");
        let parse = |text: &str| parse_local_moment(text, now);
        assert_eq!(
            parse("Weekly limit reached, resets Jan 2, 10am"),
            Some(local("2027-01-02 10:00:00"))
        );
        assert_eq!(
            parse("You've hit your weekly limit. Resets Dec 31 at 4:30pm (Europe/Berlin)"),
            Some(local("2026-12-31 16:31:00"))
        );
        // 2026-12-29 is a Tuesday.
        assert_eq!(
            parse("resets Thu 12:00am"),
            Some(local("2026-12-31 00:01:00"))
        );
        assert_eq!(
            parse("resets tuesday at 9am"),
            Some(local("2027-01-05 09:00:00"))
        );
        assert_eq!(
            parse("5-hour limit reached, resets 3pm"),
            Some(local("2026-12-29 15:00:00"))
        );
        assert_eq!(parse("The quota resets monthly"), None);
    }

    #[test]
    fn a_reset_that_has_just_passed_is_not_moved_to_tomorrow() {
        // Retrying a moment too early repeats the same text.
        let now = local("2026-12-22 00:45:10");
        let soon = Some(local("2026-12-22 00:46:10"));
        assert_eq!(parse_local_moment("Try again at 12:43 AM.", now), soon);
        assert_eq!(
            parse_local_moment("try again at Dec 22nd, 2026 12:43 AM.", now),
            soon
        );
        assert_eq!(
            parse_local_moment("Try again at 11:00 PM.", now),
            Some(local("2026-12-22 23:01:00"))
        );
        assert_eq!(
            parse_local_moment("Try again at 12:10 AM.", now),
            Some(local("2026-12-23 00:11:00"))
        );
    }
}
