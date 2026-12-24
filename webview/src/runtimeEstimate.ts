import { t } from "../../src/i18n";
import type { ProviderAccountStatus, RotationStrategy, UsageForecast } from "./types";
import { preparePool, WEEK, type Workload } from "./runtimeRates";

const EPS = 1e-8;
type Prepared = ReturnType<typeof preparePool>;

/** Advance all running chats to the next reset, switch or pause together. */
function simulate(prepared: Prepared, current: string, strategy: RotationStrategy,
  factor?: (fit: UsageForecast) => number) {
  const positions = [...prepared.positions];
  const pool = prepared.pool.map(a => ({ ...a, limits: a.limits.map(w => ({
    ...w, burn: 0, values: w.rates.map(r => r.value * (r.fit && factor ? factor(r.fit) : 1)),
  })) }));
  if (!pool.length) return null;
  let hours = 0;
  let pauseStart: number | null = null;
  let resumeAt: number | null = null;
  let currentHours: number | null = null;
  const available = (i: number) => pool[i].availableAt <= hours + EPS
    && pool[i].limits.every(w => w.remaining > EPS);
  const weekly = (i: number) => pool[i].limits.find(w => w.length === WEEK)?.remaining ?? -1;
  const successor = (index: number) => {
    let next = -1;
    for (let offset = 1; offset <= pool.length; offset++) {
      const i = (index + offset) % pool.length;
      if (!available(i)) continue;
      if (next < 0 || weekly(i) > weekly(next)) next = i;
      if (strategy === "in_order") break;
    }
    return next;
  };
  const result = () => ({
    hours: pauseStart ?? hours, currentHours, count: pool.length,
    provisional: prepared.provisional, partial: prepared.partial,
    pauseHours: resumeAt == null || pauseStart == null ? null : resumeAt - pauseStart,
    nextHours: resumeAt != null && hours > resumeAt ? hours - resumeAt : null,
    capped: hours >= WEEK - EPS,
  });
  while (hours < WEEK - EPS) {
    for (const account of pool) {
      for (const w of account.limits) {
        w.burn = 0;
        if (w.reset <= hours + EPS) {
          w.remaining = 100;
          w.reset = 0;
        }
      }
    }
    if (!available(0) && pool[0].id === current && currentHours === null) currentHours = hours;
    if (!pool.some((_, i) => available(i))) {
      if (pauseStart !== null) return result();
      pauseStart = hours;
      // Each account needs all its blocking limits to clear.
      const resume = Math.min(...pool.map(a => Math.max(a.availableAt,
        ...a.limits.filter(w => w.remaining <= EPS).map(w => w.reset))));
      if (resume <= hours + EPS || !Number.isFinite(resume)) return result();
      resumeAt = resume;
      if (resume >= WEEK - EPS) return result();
      hours = resume;
      continue;
    }
    for (const [chat, previous] of positions.entries()) {
      if (!available(previous) || hours === resumeAt) positions[chat] = successor(previous);
      const limits = pool[positions[chat]].limits;
      if (!limits.some(w => w.values[chat] > 0)) return hours ? result() : null;
      for (const w of limits) {
        if (w.reset === 0) w.reset = hours + w.length;
        w.burn += w.values[chat];
      }
    }
    let step = WEEK - hours;
    for (const account of pool) {
      for (const w of account.limits) {
        if (w.burn > 0) step = Math.min(step, w.reset - hours, w.remaining / w.burn);
      }
    }
    if (!(step > 0) || hours + step === hours) return null;
    for (const account of pool) {
      for (const w of account.limits) w.remaining = Math.max(0, w.remaining - step * w.burn);
    }
    hours += step;
  }
  return result();
}

/** Replay empirical prediction errors through the full rotation simulation.
 * A fixed seed keeps the interval steady on rerender. One workload shock
 * affects both windows and follows a chat when it switches accounts. */
function runtimeRange(prepared: Prepared, current: string, strategy: RotationStrategy, expected: number) {
  if (expected <= 0 || prepared.level < 2 || prepared.checks < 8) return null;
  let seed = 1349;
  const errors = new Map<UsageForecast, number[]>();
  const times = [];
  for (let trial = 0; trial < 128; trial++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const quantile = seed / 2 ** 32;
    const result = simulate(prepared, current, strategy, fit => {
      if (!errors.has(fit)) errors.set(fit, [...fit.ratios].sort((a, b) => a - b));
      const ratios = errors.get(fit)!;
      return Math.max(0.1, ratios[Math.floor(quantile * ratios.length)]);
    });
    if (result) times.push(result.hours);
  }
  if (times.length < 100) return null;
  times.sort((a, b) => a - b);
  const low = Math.min(expected, times[Math.floor(times.length * 0.1)]);
  const high = Math.max(expected, times[Math.floor(times.length * 0.9)]);
  return high - low > 1 / 60 ? { low, high } : null;
}

export function runtimeForecast(accounts: ProviderAccountStatus[], current: ProviderAccountStatus,
  rotate: boolean, strategy: RotationStrategy, now = Date.now(),
  workload: Workload = { active: 0, chats: [{ account: current.id }] }, includeRange = true) {
  const prepared = preparePool(accounts, current, rotate, now, workload);
  const timeline = simulate(prepared, current.id, strategy);
  // A slow short window can refill forever while weekly usage is still
  // rounded to zero. Missing rates cannot support a week-long lower bound.
  const estimate = timeline?.partial && timeline.hours >= WEEK - EPS ? null : timeline;
  const range = estimate && includeRange ? runtimeRange(prepared, current.id, strategy, estimate.hours) : null;
  return { ...prepared, estimate, range };
}

export function estimateRuntime(...args: Parameters<typeof runtimeForecast>) {
  return runtimeForecast(...args).estimate;
}

export function formatRuntime(hours: number): string {
  if (hours >= WEEK - EPS) return t("168h+");
  if (hours <= 0) return t("0h");
  const total = Math.round(hours * 60);
  if (total < 1) return t("<1m");
  const h = Math.floor(total / 60), m = total % 60;
  return "≈ " + [h ? h + t("h") : "", m ? m + t("m") : ""].filter(Boolean).join(" ");
}
