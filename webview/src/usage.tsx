import { Fragment, memo, useEffect, useMemo, useState } from "react";
import type { AgentStatus, AgentThread, ProviderAccountStatus, ProviderUsage, RotationStrategy } from "./types";
import { runtimeForecast, formatRuntime } from "./runtimeEstimate";
import { levels, runtimeWorkload } from "./runtimeRates";
import { Icon, ProviderLogo } from "./icons";
import { Spinner } from "./loading";
import { shortTime, usageWindows } from "./usageData";

const duration = (hours: number) => formatRuntime(hours).replace("≈ ", "");

export const RuntimeEstimate = memo(function RuntimeEstimate({ accounts, current, rotate, strategy, threads = [], selected }: {
  accounts: ProviderAccountStatus[]; current: ProviderAccountStatus; rotate: boolean; strategy: RotationStrategy;
  threads?: AgentThread[]; selected?: AgentThread;
}) {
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
  const { estimate, range, active, history, level, checks, consumption, partial, provisional, ready, pool } =
    runtimeForecast(accounts, current, rotate, strategy, now, workload, expanded);
  const at = (hours: number) => shortTime(new Date(now + hours * 3_600_000), new Date(now));
  const pause = estimate?.pauseHours;
  const next = estimate?.nextHours;
  const paused = estimate?.hours === 0;
  const scope = !rotate ? "This account" : pool.length
    ? `${pool.length} ${current.agent === "codex" ? "Codex" : "Claude"} account${pool.length === 1 ? "" : "s"}`
    : "Available accounts";
  const note = [
    !level ? "Needs 10 active minutes and a quota change." : "",
    !workload.active ? "Assumes one chat when work resumes." : "",
    partial && level ? "Some limits are still unmeasured. The forecast may change as they report usage." : "",
    provisional ? "Uses a different model, reasoning level or plan as a guide." : "",
    range ? "Range based on past forecast errors." : "",
    "Excludes paid credits. Forecast capped at one week.",
  ].filter(Boolean).join(" ");
  return <div className="sidebar-runtime">
    {!paused && <div><span>Continuous work</span><strong>{estimate ? formatRuntime(estimate.hours) : "Measuring…"}</strong></div>}
    {estimate && (pause != null || !estimate.capped) && <div className="runtime-next">
      <span className="runtime-pause">{paused ? "Paused" : "Pause"} <b>{pause != null ? formatRuntime(pause) : "· reset unknown"}</b></span>
      {pause != null && <span>
        <span aria-hidden="true">→ </span>Work <b>{next == null ? "unknown" : formatRuntime(next) + (estimate.capped ? "+" : "")}</b>
      </span>}
    </div>}
    <details className="runtime-details" onToggle={event => setExpanded(event.currentTarget.open)}>
      <summary title={expanded ? "Hide forecast details" : "Show forecast details"}>
        <span>{scope}</span>
        <span className="runtime-confidence">
          <span aria-hidden="true">{[1, 2, 3, 4].map(i => <i key={i} className={i <= level ? "filled" : ""} />)}</span>
          <span className="runtime-sr">Confidence </span>{levels[level]} <Icon name="down" />
        </span>
      </summary>
      <dl>
        {range && <><dt>Range</dt><dd>{duration(range.low)} – {duration(range.high)}</dd></>}
        {estimate && pause != null && <>
          {!paused && <><dt>Pause at</dt><dd>{at(estimate.hours)}</dd></>}
          <dt>Resume at</dt><dd>{at(estimate.hours + pause)}</dd>
        </>}
        {estimate?.currentHours != null && pool.length > 1 && !paused && <>
          <dt>Current account</dt><dd>{formatRuntime(estimate.currentHours)}</dd>
        </>}
        {consumption.map(w => <Fragment key={w.label}>
          <dt>{w.label}</dt>
          <dd title={levels[w.level]}>{w.value ? (w.value < 0.1 ? "<0.1" : w.value.toFixed(1)) + "%/h" : "Measuring…"}</dd>
        </Fragment>)}
        <dt>Active time</dt><dd>{duration(active / 3600)}</dd>
        <dt>History</dt><dd>{history > 86400 ? Math.ceil(history / 86400) + " days" : duration(history / 3600)}</dd>
        <dt>Active chats</dt><dd>{workload.active}</dd>
        {rotate && <><dt>Ready now</dt><dd>{ready} of {pool.length}</dd></>}
        <dt>Forecast checks</dt><dd>{checks}</dd>
      </dl>
      <p>{note}</p>
    </details>
  </div>;
});

export function UsageMeter({ limit }: { limit: ReturnType<typeof usageWindows>[number] }) {
  const { label, remaining, reset } = limit;
  const percent = Math.round(remaining);
  return <div className="usage-window">
    <div className="usage-window-heading">
      <span>{label}</span>
      <strong>{percent}% <small>left</small></strong>
    </div>
    <div className={`usage-meter${remaining <= 10 ? " low" : ""}`} role="meter" aria-label={`${label} remaining`}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={remaining} aria-valuetext={`${percent}% remaining`}>
      <span style={{ width: `${remaining}%` }} />
    </div>
    <small className="usage-reset">{reset ? `Resets ${shortTime(reset)}` : "Reset time not reported"}</small>
  </div>;
}

export const UsageMeters = memo(function UsageMeters({ usage, loading, empty = "Limits unknown" }: {
  usage?: ProviderUsage | null; loading?: boolean; empty?: string;
}) {
  // The sidebar can stay open through a reset without receiving another report.
  const [revision, setRevision] = useState(0);
  const windows = useMemo(() => usageWindows(usage), [usage, revision]);
  useEffect(() => {
    const reset = Math.min(...windows.map(item => item.reset?.getTime() ?? Infinity));
    if (!Number.isFinite(reset)) return;
    // A monthly window can exceed the browser's maximum timeout.
    const timer = setTimeout(() => setRevision(value => value + 1), Math.min(reset - Date.now(), 2_147_483_647));
    return () => clearTimeout(timer);
  }, [windows]);
  if (!windows.length) return <div className="usage-empty" role="status">
    {loading ? <><Spinner />Checking usage</> : empty}
  </div>;
  return <div className="usage-windows">
    {windows.map(limit => <UsageMeter key={limit.key} limit={limit} />)}
  </div>;
});

export const UsageLimits = memo(function UsageLimits({ provider, agent, usage, account, loading = false, error = false }: {
  provider?: AgentStatus; agent: "codex" | "claude_code"; usage: ProviderUsage | null; account?: string; loading?: boolean; error?: boolean;
}) {
  return <section className="usage-panel" aria-label={`${agent === "codex" ? "Codex" : "Claude Code"} usage limits`}>
    <div className="usage-heading"><ProviderLogo agent={agent} /><strong>{agent === "codex" ? "Codex" : "Claude Code"}</strong><span>Usage limits</span></div>
    {account && <p className="usage-account" title={account}>{account}</p>}
    <UsageMeters usage={usage} loading={loading}
      empty={error ? "Couldn’t check usage" : !provider?.authenticated ? "Sign in to check usage" : "Usage not reported by this provider"} />
  </section>;
});
