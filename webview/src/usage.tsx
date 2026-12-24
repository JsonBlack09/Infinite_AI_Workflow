import { useLanguage } from "./language";
import { t } from "../../src/i18n";
import { Fragment, memo, useEffect, useMemo, useState } from "react";
import type { AgentStatus, AgentThread, ProviderAccountStatus, ProviderUsage, RotationStrategy } from "./types";
import { runtimeForecast, formatRuntime } from "./runtimeEstimate";
import { levels, runtimeWorkload } from "./runtimeRates";
import { rotationCounts } from "./accounts";
import { Icon, ProviderLogo } from "./icons";
import { Spinner } from "./loading";
import { shortTime, usageWindows } from "./usageData";

const duration = (hours: number) => formatRuntime(hours).replace("≈ ", "");

export const RuntimeEstimate = memo(function RuntimeEstimate({ accounts, current, rotate, strategy, threads = [], selected }: {
  accounts: ProviderAccountStatus[]; current: ProviderAccountStatus; rotate: boolean; strategy: RotationStrategy;
  threads?: AgentThread[]; selected?: AgentThread;
}) {
  useLanguage();
  const now = Date.now();
  const [expanded, setExpanded] = useState(false);
  const [revision, tick] = useState(0);
  useEffect(() => {
    const time = Date.now();
    const resets = (rotate ? accounts : [current]).flatMap(account => [
      Date.parse(account.reset_at ?? ""),
      Date.parse(account.usage?.five_hour?.reset_at ?? ""),
      Date.parse(account.usage?.weekly?.reset_at ?? ""),
    ]).filter(reset => reset > time);
    const delay = Math.min(60_000, Math.min(...resets) - time + 1);
    const timer = setTimeout(() => tick(n => n + 1), delay);
    return () => clearTimeout(timer);
  }, [accounts, current, rotate, revision]);
  const workload = runtimeWorkload(threads, selected, current, rotate);
  const { estimate, range, active, history, level, checks, consumption, partial, provisional, pool } =
    runtimeForecast(accounts, current, rotate, strategy, now, workload, expanded);
  const at = (hours: number) => shortTime(new Date(now + hours * 3_600_000), new Date(now));
  const pause = estimate?.pauseHours;
  const next = estimate?.nextHours;
  const paused = estimate?.hours === 0;
  const rotation = rotate ? rotationCounts(accounts, now) : null;
  const noPause = estimate?.capped && pause == null;
  const note = [
    !level ? t("Needs 10 active minutes and a quota change.") : "",
    !workload.active ? t("Assumes one chat when work resumes.") : "",
    partial && level ? t("Some limits are still unmeasured. The forecast may change as they report usage.") : "",
    provisional ? t("Uses a different model, reasoning level or plan as a guide.") : "",
    range ? t("Range based on past forecast errors.") : "",
    t("Excludes paid credits. Forecast capped at one week."),
  ].filter(Boolean).join(" ");
  return <div className="sidebar-runtime">
    <details className="runtime-details" onToggle={event => setExpanded(event.currentTarget.open)}>
      <summary title={expanded ? t("Hide forecast details") : t("Show forecast details")}>
        <span className="runtime-line">
          <span>{!estimate ? t("Quota forecast") : paused ? t("Quota available in") : noPause ? t("Quota will last") : t("Until a quota pause")}</span>
          <strong>{!estimate ? t("Measuring…") : paused ? pause == null ? t("Time unknown") : formatRuntime(pause) : formatRuntime(estimate.hours)}</strong>
        </span>
        {estimate && !paused && !noPause && <span className="runtime-line runtime-wait">
          <span>{t("Expected pause")}</span><b>{pause != null ? formatRuntime(pause) : t("Time unknown")}</b>
        </span>}
        <Icon name="down" />
      </summary>
      <dl className="forecast-summary">
        {estimate && pause != null && <>
          {!paused && <><dt>{t("Pause starts")}</dt><dd>≈ {at(estimate.hours)}</dd></>}
          <dt>{t("Quota available again")}</dt><dd>≈ {at(estimate.hours + pause)}</dd>
          {next != null && <><dt>{t("Work after the pause")}</dt><dd>{formatRuntime(next)}{estimate.capped && next < 168 ? "+" : ""}</dd></>}
        </>}
        {estimate?.currentHours != null && estimate.currentHours < estimate.hours && pool.length > 1 && !paused && <>
          <dt>{t("On this account alone")}</dt><dd>{formatRuntime(estimate.currentHours)}</dd>
        </>}
        {rotation ? <><dt>{t("In rotation")}</dt><dd>{rotation.ready} {t("of")} {rotation.total}</dd></>
          : <><dt>{t("Forecast for")}</dt><dd>{t("This account")}</dd></>}
        {level > 0 && <><dt>{t("Confidence")}</dt><dd>{t(levels[level])}</dd></>}
        {range && <><dt>{t("Time before pause")}</dt><dd>{duration(range.low)} – {duration(range.high)}</dd></>}
      </dl>
      <details className="forecast-data">
      <summary>{t("How this is calculated")}</summary>
      <p>{rotate ? t("Rotation includes all providers. The time estimate uses usage data from the current provider.") : t("We estimate when this account will reach a limit at the current usage rate.")}</p>
      <dl>
        {consumption.map(w => <Fragment key={w.label}>
          <dt>{w.label}</dt>
          <dd title={t(levels[w.level])}>{w.value ? (w.value < 0.1 ? "<0.1" : w.value.toFixed(1)) + t("%/h") : t("Measuring…")}</dd>
        </Fragment>)}
        <dt>{t("Active time")}</dt><dd>{duration(active / 3600)}</dd>
        <dt>{t("History")}</dt><dd>{history > 86400 ? Math.ceil(history / 86400) + t(" days") : duration(history / 3600)}</dd>
        <dt>{t("Active chats")}</dt><dd>{workload.active}</dd>
        <dt>{t("Forecast checks")}</dt><dd>{checks}</dd>
      </dl>
      <p>{note}</p>
      </details>
    </details>
  </div>;
});

export function UsageMeter({ limit }: { limit: ReturnType<typeof usageWindows>[number] }) {
  const { label, remaining, reset } = limit;
  const percent = Math.round(remaining);
  return <div className="usage-window">
    <div className="usage-window-heading">
      <span title={label}>{limit.short === t("week") ? t("Week") : limit.short === t("month") ? t("Month") : label}</span>
      <strong>{percent}% <small>{t("left")}</small></strong>
    </div>
    <div className={`usage-meter${remaining <= 10 ? " low" : ""}`} role="meter" aria-label={t("{0} remaining", label)}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={remaining} aria-valuetext={t("{0}% remaining", percent)}>
      <span style={{ width: `${remaining}%` }} />
    </div>
    <small className="usage-reset">{reset ? t("Resets {0}", shortTime(reset)) : t("Reset time not reported")}</small>
  </div>;
}

export const UsageMeters = memo(function UsageMeters({ usage, loading, empty = t("Limits unknown") }: {
  usage?: ProviderUsage | null; loading?: boolean; empty?: string;
}) {
  const language = useLanguage();
  // The sidebar can stay open through a reset without receiving another report.
  const [revision, setRevision] = useState(0);
  const windows = useMemo(() => usageWindows(usage), [usage, revision, language]);
  useEffect(() => {
    const reset = Math.min(...windows.map(item => item.reset?.getTime() ?? Infinity));
    if (!Number.isFinite(reset)) return;
    // A monthly window can exceed the browser's maximum timeout.
    const timer = setTimeout(() => setRevision(value => value + 1), Math.min(reset - Date.now(), 2_147_483_647));
    return () => clearTimeout(timer);
  }, [windows]);
  if (!windows.length) return <div className="usage-empty" role="status">
    {loading ? <><Spinner />{t("Checking usage")}</> : empty}
  </div>;
  return <div className="usage-windows">
    {windows.map(limit => <UsageMeter key={limit.key} limit={limit} />)}
  </div>;
});

export const UsageLimits = memo(function UsageLimits({ provider, agent, usage, account, loading = false, error = false }: {
  provider?: AgentStatus; agent: "codex" | "claude_code"; usage: ProviderUsage | null; account?: string; loading?: boolean; error?: boolean;
}) {
  useLanguage();
  return <section className="usage-panel" aria-label={t("{0} usage limits", agent === "codex" ? "Codex" : "Claude Code")}>
    <div className="usage-heading"><ProviderLogo agent={agent} /><strong>{agent === "codex" ? "Codex" : "Claude Code"}</strong><span>{t("Usage limits")}</span></div>
    {account && <p className="usage-account" title={account}>{account}</p>}
    <UsageMeters usage={usage} loading={loading}
      empty={error ? t("Couldn’t check usage") : !provider?.authenticated ? t("Sign in to check usage") : t("Usage not reported by this provider")} />
  </section>;
});
