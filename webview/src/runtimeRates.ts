import type { AgentThread, ProviderAccountStatus, UsageForecast } from "./types";
import { limitedUntil, usageWindows } from "./usageData";

export const HOUR = 3_600_000;
export const WEEK = 168;
type Load = { account: string; model?: string | null; reasoning?: string | null };
export type Workload = { active: number; chats: Load[] };

/** A quiet sidebar projects one future chat with the selected settings. */
export function runtimeWorkload(threads: AgentThread[], selected: AgentThread | undefined,
  current: ProviderAccountStatus, rotate: boolean): Workload {
  const running = threads.filter(t => t.status === "running" && !t.needs_answer && !t.needs_approval
    && !t.local_provider && (t.active_agent ?? t.preferred_agent) === current.agent);
  const chats = running.map(t => ({
    account: t.provider_account_id ?? t.pinned_account_id ?? current.id,
    model: t.model, reasoning: t.reasoning,
  })).filter(c => rotate || c.account === current.id);
  return { active: chats.length, chats: chats.length ? chats : [
    { account: current.id, model: selected?.model, reasoning: selected?.reasoning },
  ] };
}

export const levels = ["Measuring", "Preliminary", "Moderate", "Good", "High"];

export function confidence(fit: UsageForecast, now: number) {
  const { active_seconds: seconds, points_used: points, ratios } = fit;
  if (!fit.percent_per_hour || seconds < 600) return 0;
  if (fit.mixed || seconds < 900 || points < 5 || now - fit.measured_at * 1000 > 24 * HOUR) return 1;
  if (seconds < 1800 || points < 10) return 2;
  const recent = ratios.slice(-6);
  const rms = Math.sqrt(recent.reduce((sum, ratio) => sum + (ratio - 1) ** 2, 0) / Math.max(1, recent.length));
  if (recent.length >= 3 && rms > 0.35) return 2;
  return seconds >= 3600 && recent.length >= 4 && rms <= 0.15 ? 4 : 3;
}

function readings(account: ProviderAccountStatus, now: number) {
  const usage = account.usage;
  const checked = Date.parse(usage?.checked_at ?? "");
  return usageWindows(usage, now).map(({ key, label, used, remaining, reset }) => {
    const raw = usage![key]!;
    const length = raw.minutes && raw.minutes >= 1 ? raw.minutes / 60 : key === "five_hour" ? 5 : WEEK;
    const fits = (raw.forecasts ?? []).filter(f => {
      const age = now - f.measured_at * 1000;
      return age >= -60_000 && age < 14 * 24 * HOUR;
    });
    // Older daemons only report one rate and no measurement metadata.
    const legacy = !raw.forecasts && now - checked < 2 * HOUR ? raw.percent_per_hour : undefined;
    return { label, length, remaining, fits, legacy, account,
      reset: reset ? (reset.getTime() - now) / HOUR : used === 0 ? 0 : Infinity };
  });
}

type Reading = ReturnType<typeof readings>[number];
type Rate = { value: number; fit?: UsageForecast; level: number; approximate: boolean };

function selectRate(window: Reading, candidates: Reading[], chat: Load, now: number): Rate {
  let best: Rate = { value: 0, level: 0, approximate: false };
  let score = -1;
  for (const other of candidates) {
    if (other.length !== window.length) continue;
    const local = other.account.id === window.account.id;
    const samePlan = local || (!!window.account.plan && other.account.plan === window.account.plan);
    if (score < 0 && other.legacy && Number.isFinite(other.legacy) && other.legacy > 0) {
      best = { value: other.legacy, level: 1, approximate: !samePlan };
      score = 0;
    }
    for (const fit of other.fits) {
      const exact = !fit.mixed && (chat.model === undefined || (fit.model === chat.model && fit.reasoning === chat.reasoning));
      const value = fit.percent_per_hour ?? 0;
      if (!(value > 0 && Number.isFinite(value))) continue;
      const fresh = now - fit.measured_at * 1000 <= 2 * HOUR;
      // Prefer comparable plan and model, then recent and local readings.
      const rank = Number(samePlan) * 8 + Number(exact) * 4 + Number(fresh) * 2 + Number(local);
      if (rank < score || (rank === score && fit.measured_at <= (best.fit?.measured_at ?? 0))) continue;
      const approximate = !samePlan || !exact;
      const level = Math.min(confidence(fit, now), approximate ? 1 : local ? 4 : 2);
      best = { value, fit, level, approximate };
      score = rank;
    }
  }
  return best;
}

export function preparePool(accounts: ProviderAccountStatus[], current: ProviderAccountStatus,
  rotate: boolean, now: number, workload: Workload) {
  const seen = new Set<string>();
  const start = Math.max(0, accounts.findIndex(a => a.id === current.id));
  const ordered = rotate ? [...accounts.slice(start), ...accounts.slice(0, start)] : [current];
  let partial = false;
  const eligible = ordered.flatMap(account => {
    if (account.agent !== current.agent || !account.enabled || !account.installed
      || !account.authenticated || account.problem) return [];
    const identity = account.email?.trim().toLowerCase() || account.id;
    if (seen.has(identity)) return [];
    seen.add(identity);
    const windows = readings(account, now);
    if (!windows.length) { partial = true; return []; }
    const availableAt = ((limitedUntil(account, now) ?? now) - now) / HOUR;
    return [{ account, availableAt, windows }];
  });
  const candidates = eligible.flatMap(a => a.windows);
  const pool = eligible.map(({ account, availableAt, windows }) => ({
    id: account.id, availableAt,
    limits: windows.map(w => {
      const rates = workload.chats.map(chat => selectRate(w, candidates, chat, now));
      if (rates.some(r => !r.value)) partial = true;
      const reset = w.remaining === 0 && !Number.isFinite(w.reset) && availableAt > 0 ? availableAt : w.reset;
      return { label: w.label, length: w.length, remaining: w.remaining, reset, rates };
    }),
  }));
  const rates = pool.flatMap(a => a.limits.flatMap(w => w.rates));
  const measured = rates.filter(r => r.value > 0);
  const provisional = rates.some(r => r.approximate);
  const level = measured.length ? Math.min(partial ? 1 : 4, ...measured.map(r => r.level)) : 0;
  const samples = measured.flatMap(r => r.fit ? [r.fit] : []);
  const local = candidates.filter(w => w.account.id === current.id);
  const progress = local.flatMap(w => w.fits.filter(f => workload.chats.some(c =>
    c.model === undefined || (c.model === f.model && c.reasoning === f.reasoning))));
  const fits = samples.length ? samples : progress;
  const active = fits.length ? Math.min(...fits.map(f => f.active_seconds)) : 0;
  const history = fits.length ? Math.max(...fits.map(f => f.measured_at - f.started_at)) : 0;
  const checks = samples.length ? Math.min(...samples.map(f => f.ratios.length)) : 0;
  const consumption = pool[0]?.limits.map(w => ({
    label: w.label, value: w.rates.reduce((sum, r) => sum + r.value, 0),
    level: Math.min(...w.rates.map(r => r.level)),
  })) ?? [];
  const positions = workload.chats.map(c => Math.max(0, pool.findIndex(a => a.id === c.account)));
  const ready = eligible.filter(a => a.availableAt === 0 && a.windows.every(w => w.remaining > 0)).length;
  return { pool, positions, partial, provisional, level, active, history, checks, consumption, ready };
}
