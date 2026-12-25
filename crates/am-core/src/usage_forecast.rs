//! Quota is shared by concurrent runs. Integrate their actual running time
//! once per account, then fit each window on its own reporting cadence.
use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use std::time::Instant;

use am_proto::{ProviderUsageWindow, UsageForecast};
use serde::{Deserialize, Serialize};

const DAY: i64 = 86_400;
const RETENTION: i64 = 14 * DAY;
const BLOCK: f64 = 600.0;
const MAX_PROFILES: usize = 8;

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
struct Profile {
    model: Option<String>,
    reasoning: Option<String>,
    mixed: bool,
}

#[derive(Clone, Debug, Default)]
pub(crate) struct Interval {
    profile: Option<Profile>,
    active: f64,
    work: f64,
}

#[derive(Default)]
struct Meter {
    runs: HashMap<String, (Profile, usize)>,
    active_ms: HashMap<String, f64>,
    last: Option<Instant>,
    pending: [Interval; 2],
    baseline: [Option<Instant>; 2],
}

impl Meter {
    fn advance(&mut self, now: Instant) {
        let Some(last) = self.last.replace(now) else {
            return;
        };
        let seconds = now.duration_since(last).as_secs_f64();
        if seconds == 0.0 {
            return;
        }
        for (id, (_, waits)) in &self.runs {
            if *waits == 0 {
                if let Some(ms) = self.active_ms.get_mut(id) {
                    *ms += seconds * 1000.0;
                }
            }
        }
        let mut active = self.runs.values().filter(|(_, waits)| *waits == 0);
        let Some((first, _)) = active.next() else {
            return;
        };
        let mut count = 1;
        let mut mixed = false;
        for (profile, _) in active {
            count += 1;
            mixed |= profile != first;
        }
        for span in &mut self.pending {
            // The final sample often precedes process exit by milliseconds.
            // Do not label the next model as mixed because of that tail.
            if span.active < 1.0 && seconds >= 1.0 {
                span.profile = None;
            }
            let profile = span.profile.get_or_insert_with(|| first.clone());
            if mixed || profile != first {
                *profile = Profile {
                    mixed: true,
                    ..Default::default()
                };
            }
            span.active += seconds;
            span.work += seconds * f64::from(count);
        }
    }

    fn sample(&mut self, index: usize, now: Instant) -> Option<Interval> {
        self.advance(now);
        let span = std::mem::take(&mut self.pending[index]);
        let elapsed = now
            .duration_since(self.baseline[index].replace(now)?)
            .as_secs_f64();
        // Never bridge a daemon restart, a long unobserved gap (sleep), or
        // an idle stretch in which another client may have spent the quota.
        (span.active > 0.0 && elapsed - span.active < 180.0 && elapsed <= 1800.0).then_some(span)
    }
}

#[derive(Default)]
pub(crate) struct Activity(Mutex<HashMap<String, Meter>>);

/// Scope guards also cover aborted futures and overlapping user prompts.
pub(crate) struct Guard {
    activity: Arc<Activity>,
    account: String,
    turn: String,
    waiting: bool,
}

impl Drop for Guard {
    fn drop(&mut self) {
        let mut meters = self.activity.0.lock().unwrap();
        let Some(meter) = meters.get_mut(&self.account) else {
            return;
        };
        meter.advance(Instant::now());
        if self.waiting {
            if let Some((_, waits)) = meter.runs.get_mut(&self.turn) {
                *waits -= 1;
            }
        } else {
            meter.runs.remove(&self.turn);
            meter.active_ms.remove(&self.turn);
        }
    }
}

impl Activity {
    pub(crate) fn elapsed_ms(&self, turn: &str) -> Option<i64> {
        let mut meters = self.0.lock().unwrap();
        let meter = meters.values_mut().find(|m| m.runs.contains_key(turn))?;
        meter.advance(Instant::now());
        Some(meter.active_ms[turn].round() as i64)
    }

    pub(crate) fn begin(
        self: &Arc<Self>,
        account: &str,
        turn: &str,
        model: Option<String>,
        reasoning: Option<String>,
    ) -> Guard {
        let mut meters = self.0.lock().unwrap();
        let meter = meters.entry(account.into()).or_default();
        meter.advance(Instant::now());
        meter.active_ms.insert(turn.into(), 0.0);
        meter.runs.insert(
            turn.into(),
            (
                Profile {
                    model,
                    reasoning,
                    mixed: false,
                },
                0,
            ),
        );
        Guard {
            activity: self.clone(),
            account: account.into(),
            turn: turn.into(),
            waiting: false,
        }
    }

    pub(crate) fn wait(self: &Arc<Self>, turn: &str) -> Option<Guard> {
        let mut meters = self.0.lock().unwrap();
        let (account, meter) = meters.iter_mut().find(|(_, m)| m.runs.contains_key(turn))?;
        meter.advance(Instant::now());
        meter.runs.get_mut(turn)?.1 += 1;
        Some(Guard {
            activity: self.clone(),
            account: account.clone(),
            turn: turn.into(),
            waiting: true,
        })
    }

    pub(crate) fn sample(&self, account: &str, index: usize) -> Option<Interval> {
        self.0
            .lock()
            .unwrap()
            .entry(account.into())
            .or_default()
            .sample(index, Instant::now())
    }

    pub(crate) fn forget(&self, account: &str) {
        self.0.lock().unwrap().remove(account);
    }
}

/// Ten active minutes per block bounds storage independently of event rate.
/// Store differences so neither idle time nor resets need interpolation.
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
struct Block {
    start: i64,
    end: i64,
    active: f64,
    work: f64,
    used: f64,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
struct Check {
    start: i64,
    predicted: f64,
    correction: f64,
    work: f64,
    used: f64,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
struct Series {
    profile: Profile,
    blocks: Vec<Block>,
    check: Option<Check>,
    // Time, actual / raw prediction, actual / corrected prediction.
    scores: Vec<(i64, f64, f64)>,
}

impl Series {
    fn prune(&mut self, now: i64) -> bool {
        let before = (self.blocks.len(), self.scores.len(), self.check.is_some());
        let valid = |time| (now - RETENTION..=now).contains(&time);
        self.blocks.retain(|b| valid(b.start) && valid(b.end));
        self.scores.retain(|s| valid(s.0));
        self.check = self.check.take().filter(|c| valid(c.start));
        before != (self.blocks.len(), self.scores.len(), self.check.is_some())
    }

    fn push(&mut self, at: i64, span: Interval, used: f64) {
        if self
            .blocks
            .last()
            .is_none_or(|b| b.active >= BLOCK || at - b.start > 3600)
        {
            self.blocks.push(Block {
                start: at - span.active.round() as i64,
                ..Default::default()
            });
        }
        let block = self.blocks.last_mut().unwrap();
        block.end = at;
        block.active += span.active;
        block.work += span.work;
        block.used += used;

        // Score only future observations, never the data used for fitting.
        // Set the horizon from the prediction, not from when quota ticks:
        // stopping on an observed tick biases slow weekly rates upwards.
        if let Some(check) = self.check.as_mut() {
            check.work += span.work;
            check.used += used;
            let expected = check.predicted * check.work / 3600.0;
            if check.work >= BLOCK && expected >= 3.0 {
                let ratio = check.used / expected;
                self.scores
                    .push((check.start, ratio, ratio / check.correction));
                if self.scores.len() > 24 {
                    self.scores.remove(0);
                }
                self.check = None;
            }
        }
        if self.check.is_none() {
            let fit = self.fit();
            if let Some(rate) = fit.percent_per_hour {
                self.check = Some(Check {
                    start: at,
                    predicted: rate / fit.correction,
                    correction: fit.correction,
                    work: 0.0,
                    used: 0.0,
                });
            }
        }
    }

    fn fit(&self) -> UsageForecast {
        let latest = self.blocks.last().unwrap().end;
        let active = self.blocks.iter().map(|b| b.active).sum::<f64>();
        let used = self.blocks.iter().map(|b| b.used).sum::<f64>();
        // Rounded weekly windows may move only once an hour. Lengthen both
        // filters until several percentage points fit in their horizon.
        let half_life = (5.0 * active / used.max(1.0)).clamp(1200.0, 21600.0);
        let (mut x, mut y, mut age) = (0.0, 0.0, 0.0);
        let (mut sw, mut sx, mut sy, mut sxx, mut sxy) = (0.0, 0.0, 0.0, 0.0, 0.0);
        let (mut smooth_used, mut smooth_work) = (0.0, 0.0);
        for b in self.blocks.iter().rev() {
            let recency = (-((latest - b.end) as f64) / (2 * DAY) as f64).exp2();
            let decay = recency * (-(age + b.active / 2.0) / half_life).exp2();
            smooth_used += decay * b.used;
            smooth_work += decay * b.work;
            // Weighted least squares on cumulative consumption vs chat-hours.
            // Weight both endpoints by duration so frequent reports don't win.
            let weight = recency * b.active * (-age / (2.0 * half_life)).exp2();
            for (t, value) in [(x, y), (x + b.work / 3600.0, y + b.used)] {
                sw += weight;
                sx += weight * t;
                sy += weight * value;
                sxx += weight * t * t;
                sxy += weight * t * value;
            }
            x += b.work / 3600.0;
            y += b.used;
            age += b.active;
        }
        let slope = (sw * sxy - sx * sy) / (sw * sxx - sx * sx);
        let smooth = 3600.0 * smooth_used / smooth_work;
        // Damp errors and bound the feedback of a single unusual interval.
        let bias = self.scores.iter().fold(0.0, |avg, &(_, ratio, _)| {
            0.8 * avg + 0.2 * ratio.clamp(0.5, 2.0).ln()
        });
        let correction = bias.exp().clamp(0.8, 1.25);
        let rate = (0.65 * slope + 0.35 * smooth) * correction;
        UsageForecast {
            model: self.profile.model.clone(),
            reasoning: self.profile.reasoning.clone(),
            mixed: self.profile.mixed,
            active_seconds: active as u64,
            points_used: used,
            started_at: self.blocks[0].start,
            measured_at: latest,
            percent_per_hour: (active >= BLOCK && rate.is_finite() && rate > 0.0).then_some(rate),
            ratios: self.scores.iter().map(|s| s.2).collect(),
            correction,
        }
    }
}

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
pub(crate) struct History {
    profiles: Vec<Series>,
}

impl History {
    pub(crate) fn prune(&mut self, now: i64) -> bool {
        let mut changed = false;
        for series in &mut self.profiles {
            changed |= series.prune(now);
        }
        self.profiles.retain(|s| !s.blocks.is_empty());
        changed
    }

    pub(crate) fn observe(
        &mut self,
        at: i64,
        span: Option<Interval>,
        old: Option<&ProviderUsageWindow>,
        new: &ProviderUsageWindow,
    ) {
        let Some(old) = old else { return };
        if old.minutes != new.minutes {
            self.profiles.clear();
            return;
        }
        let Some(span) = span else { return };
        let delta = new.used_percent - old.used_percent;
        if old.reset_at != new.reset_at
            || old.reset_at.is_some_and(|r| r.timestamp() <= at)
            || old.used_percent >= 100.0
            || !(0.0..=100.0).contains(&delta)
        {
            return;
        }
        let Some(profile) = span.profile.clone() else {
            return;
        };
        let mut series = self
            .profiles
            .iter()
            .position(|s| s.profile == profile)
            .map(|i| self.profiles.remove(i))
            .unwrap_or_else(|| Series {
                profile,
                ..Default::default()
            });
        series.push(at, span, delta);
        self.profiles.insert(0, series);
        self.profiles.truncate(MAX_PROFILES);
    }

    pub(crate) fn attach(&self, window: &mut ProviderUsageWindow) {
        window.forecasts = self.profiles.iter().map(Series::fit).collect();
        window.percent_per_hour = window.forecasts.first().and_then(|f| f.percent_per_hour);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Duration;

    fn span(model: &str, seconds: f64, chats: u32) -> Interval {
        Interval {
            profile: Some(Profile {
                model: Some(model.into()),
                ..Default::default()
            }),
            active: seconds,
            work: seconds * f64::from(chats),
        }
    }

    fn window(used_percent: f64) -> ProviderUsageWindow {
        ProviderUsageWindow {
            used_percent,
            reset_at: None,
            minutes: Some(300),
            percent_per_hour: None,
            forecasts: vec![],
        }
    }

    #[test]
    fn clock_counts_active_union_and_parallel_work_per_window() {
        let t = Instant::now();
        let at = |s| t + Duration::from_secs(s);
        let mut meter = Meter::default();
        let run = (Profile::default(), 0);
        meter.runs.insert("first".into(), run.clone());
        meter.active_ms.insert("first".into(), 0.0);
        assert!(meter.sample(0, t).is_none());
        assert!(meter.sample(1, t).is_none());
        meter.advance(at(60));
        meter.runs.get_mut("first").unwrap().1 = 1;
        meter.advance(at(150)); // approval took 90 seconds
        meter.runs.insert("second".into(), run);
        let short = meter.sample(0, at(210)).unwrap();
        assert_eq!((short.active, short.work), (120.0, 120.0));
        meter.runs.get_mut("first").unwrap().1 = 0;
        let long = meter.sample(1, at(270)).unwrap();
        assert_eq!(meter.active_ms["first"], 120_000.0);
        assert_eq!((long.active, long.work), (180.0, 240.0));
        let short = meter.sample(0, at(270)).unwrap();
        assert_eq!((short.active, short.work), (60.0, 120.0));
        assert!(!short.profile.unwrap().mixed);
        meter.runs.get_mut("second").unwrap().0.reasoning = Some("high".into());
        assert!(meter.sample(0, at(330)).unwrap().profile.unwrap().mixed);
        meter.runs.clear();
        meter.advance(at(900));
        meter.runs.insert("again".into(), (Profile::default(), 0));
        assert!(meter.sample(0, at(990)).is_none());
    }

    #[test]
    fn concurrent_approval_guards_resume_only_after_the_last_answer() {
        let activity = Arc::new(Activity::default());
        let run = activity.begin("a", "turn", None, None);
        let one = activity.wait("turn").unwrap();
        let two = activity.wait("turn").unwrap();
        let waits = || activity.0.lock().unwrap()["a"].runs["turn"].1;
        assert_eq!(waits(), 2);
        drop(one);
        assert_eq!(waits(), 1);
        drop(two);
        assert_eq!(waits(), 0);
        drop(run);
        assert!(activity.wait("turn").is_none());
    }

    #[test]
    fn active_rates_survive_idle_refresh_restart_and_reset_but_not_expiry() {
        let mut history = History::default();
        let mut output = window(25.0);
        history.observe(
            300,
            Some(span("a", 300.0, 1)),
            Some(&window(0.0)),
            &window(2.5),
        );
        history.attach(&mut output);
        assert_eq!(output.percent_per_hour, None);
        history.observe(500, None, Some(&window(2.5)), &window(50.0));
        history.observe(
            800,
            Some(span("a", 300.0, 2)),
            Some(&window(50.0)),
            &window(55.0),
        );
        let mut restored: History =
            serde_json::from_str(&serde_json::to_string(&history).unwrap()).unwrap();
        restored.observe(
            900,
            Some(span("a", 100.0, 1)),
            Some(&window(55.0)),
            &window(0.0),
        );
        let mut reset = window(80.0);
        reset.reset_at = chrono::DateTime::from_timestamp(5000, 0);
        restored.observe(1000, Some(span("a", 100.0, 1)), Some(&window(0.0)), &reset);
        restored.attach(&mut output);
        assert_eq!(output.forecasts[0].active_seconds, 600);
        assert!((output.percent_per_hour.unwrap() - 30.0).abs() < 1e-8);
        restored.observe(
            1600,
            Some(span("b", 600.0, 1)),
            Some(&window(0.0)),
            &window(10.0),
        );
        restored.attach(&mut output);
        assert_eq!(output.forecasts.len(), 2);
        assert!((output.percent_per_hour.unwrap() - 60.0).abs() < 1e-8);
        restored.prune(RETENTION + 1);
        restored.attach(&mut output);
        assert_eq!(output.forecasts.len(), 1);
        restored.prune(RETENTION + 1601);
        restored.attach(&mut output);
        assert!(output.forecasts.is_empty());
        assert!(output.percent_per_hour.is_none());
    }

    #[test]
    fn forecasts_are_scored_out_of_sample_and_adapt_to_a_change_in_pace() {
        let mut series = Series::default();
        for i in 1..=6 {
            series.push(i * 600, span("a", 600.0, 1), 5.0);
        }
        let stable = series.fit();
        assert_eq!(stable.ratios.len(), 5);
        assert!(stable.ratios.iter().all(|r| (r - 1.0).abs() < 1e-8));
        assert!((stable.percent_per_hour.unwrap() - 30.0).abs() < 1e-8);
        series.push(4200, span("a", 600.0, 1), 6.25);
        let faster = series.fit();
        assert!((faster.ratios.last().unwrap() - 1.25).abs() < 1e-8);
        assert!(faster.correction > 1.0 && faster.correction < 1.25);
        assert!(faster.percent_per_hour.unwrap() > 30.0);
        for i in 8..=40 {
            series.push(i * 600, span("a", 600.0, 1), 10.0);
        }
        assert!((series.fit().percent_per_hour.unwrap() - 60.0).abs() < 2.0);
        assert_eq!(series.scores.len(), 24);
    }

    #[test]
    fn a_slow_rounded_weekly_quota_includes_plateaus_without_false_checks() {
        let mut series = Series::default();
        for i in 1..=24 {
            series.push(
                i * 600,
                span("a", 600.0, 1),
                if i % 6 == 0 { 1.0 } else { 0.0 },
            );
            if i < 6 {
                assert_eq!(series.fit().percent_per_hour, None);
            }
        }
        let fit = series.fit();
        assert!((fit.percent_per_hour.unwrap() - 1.0).abs() < 0.15);
        assert!(fit.ratios.len() <= 1);
    }
}
