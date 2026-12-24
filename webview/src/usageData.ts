import { getLanguage, t } from "../../src/i18n";
import type { ProviderAccountStatus, ProviderUsage } from "./types";

const HOUR = 60;
const DAY = 24 * HOUR;

/** A window is called by its length: plans differ, and so do the windows. */
function windowNames(minutes: number): { short: string; label: string } {
  if (minutes === 7 * DAY) return { short: t("week"), label: t("Weekly limit") };
  if (minutes >= 28 * DAY && minutes <= 31 * DAY) return { short: t("month"), label: t("Monthly limit") };
  const [count, unit] = minutes < DAY ? [Math.max(1, Math.round(minutes / HOUR)), "hour"] : [Math.round(minutes / DAY), "day"];
  return { short: `${count}${t(unit[0])}`, label: t("{0}-{1} limit", count, t(unit)) };
}

export function usageWindows(usage?: ProviderUsage | null, now = Date.now()) {
  return (["five_hour", "weekly"] as const).flatMap((key) => {
    const window = usage?.[key];
    if (!window || !Number.isFinite(window.used_percent)) return [];
    const date = window.reset_at ? new Date(window.reset_at) : null;
    const reset = date && Number.isFinite(date.getTime()) ? date : null;
    // Nobody reports that a window has started anew. Its end was known before.
    const over = reset !== null && reset.getTime() <= now;
    const used = over ? 0 : Math.min(100, Math.max(0, window.used_percent));
    return [{ key, ...windowNames(window.minutes || (key === "five_hour" ? 5 * HOUR : 7 * DAY)), used, remaining: 100 - used, reset: over ? null : reset }];
  });
}

/** A provider may report a limit before its status changes. Both windows must
 * be usable again. Infinity means the provider hasn't given a reset time. */
export function limitedUntil(account: ProviderAccountStatus, now = Date.now()): number | null {
  const reported = account.availability === "limited" ? Date.parse(account.reset_at ?? "") : NaN;
  const resets = account.use_credits ? [] : usageWindows(account.usage, now)
    .filter(window => window.remaining === 0)
    .map(window => window.reset?.getTime() ?? (reported > now ? reported : Infinity));
  if (reported > now) resets.push(reported);
  if (resets.length) return Math.max(...resets);
  return account.availability === "limited" && !Number.isFinite(reported) ? Infinity : null;
}

/** A time of today as it is, another one with its day. */
export function shortTime(date: Date, now = new Date()): string {
  const day: Intl.DateTimeFormatOptions =
    date.toDateString() === now.toDateString() ? {}
      : Math.abs(date.getTime() - now.getTime()) < 6 * 86_400_000 ? { weekday: "short" }
        : { month: "short", day: "numeric" };
  return date.toLocaleString(getLanguage(), { ...day, hour: "numeric", minute: "2-digit" });
}

/** Everything a report says, for a tooltip or a card. */
export function usageText(usage?: ProviderUsage | null, now = Date.now()): string[] {
  return usageWindows(usage, now).map(({ label, remaining, reset }) =>
    t("{0}: {1}% left{2}", label, Math.round(remaining), reset ? t(", resets {0}", shortTime(reset, new Date(now))) : ""));
}
