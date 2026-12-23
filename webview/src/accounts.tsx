import { useEffect, useRef, useState } from "react";
import type { AgentKind, ProviderAccount, ProviderAccountStatus, RotationStrategy, WorkbenchSnapshot } from "./types";
import { Icon, ProviderLogo } from "./icons";
import { post, request } from "./bridge";
import { ActionMenu, ChoiceSelect, MenuItem, MenuLabel, MenuSeparator } from "./controls";
import { resourceState, ResourceState } from "./loading";
import { limitedUntil, shortTime, usageText, usageWindows } from "./usageData";

export const DEFAULT_ROTATION_STRATEGY: RotationStrategy = "weekly_balance";
export const providers: AgentKind[] = ["codex", "claude_code"];
export const providerName = (agent: AgentKind) => agent === "codex" ? "Codex" : "Claude Code";
const PLAN_NAMES: Record<string, string> = { free: "Free", plus: "Plus", pro: "Pro", prolite: "Pro Lite", max: "Max", team: "Team", business: "Business", enterprise: "Enterprise", edu: "Edu" };
export const planName = (plan?: string | null) => {
  if (!plan?.trim()) return null;
  const value = plan.trim();
  return PLAN_NAMES[value.toLowerCase().replace(/[ _-]/g, "")] ?? value.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
};
export const accountName = (account: ProviderAccountStatus) => account.email || account.label || `${providerName(account.agent)} sign-in`;
export function accountState(account: ProviderAccountStatus, now = Date.now()) {
  if (!account.installed) return "missing";
  if (!account.enabled) return "paused";
  if (account.problem?.kind === "sign_in") return "revoked";
  if (!account.authenticated) return "signed-out";
  if (account.problem) return "blocked";
  if (limitedUntil(account, now) != null) return "limited";
  return account.active ? "active" : "ready";
}
export function accountStateLabel(account: ProviderAccountStatus) {
  const state = accountState(account);
  return ({ missing: "CLI not installed", paused: "Paused", revoked: "Sign-in revoked", "signed-out": "Signed out", blocked: "Refused by the provider", limited: "At usage limit", active: "Active", ready: "Ready" })[state];
}
const withPlan = (text: string, account: ProviderAccountStatus) => [text, planName(account.plan)].filter(Boolean).join(", ");
export function activeAccount(snapshot: WorkbenchSnapshot | null, agent: AgentKind) {
  return snapshot?.providerAccounts.find((account) => account.agent === agent && account.active);
}
/** The limits that the next message would count against. */
export function currentUsage(snapshot: WorkbenchSnapshot | null, agent: AgentKind) {
  return (activeAccount(snapshot, agent) ?? snapshot?.agents.find((item) => item.kind === agent))?.usage ?? null;
}
/** Refresh outdated reports when an account view opens. The daemon skips accounts in use. */
export function useLimitsCheck(visible: boolean) {
  const [checking, setChecking] = useState(false);
  useEffect(() => {
    if (!visible) return;
    post({ type: "refreshAccountLimits" });
    setChecking(true);
    const timer = setTimeout(() => setChecking(false), 30_000);
    return () => clearTimeout(timer);
  }, [visible]);
  return visible && checking;
}
/** Only Codex answers without a run. An account without a sign-in has no limits to show. */
function missingLimits(account: ProviderAccountStatus, checking: boolean) {
  if (!account.authenticated) return null;
  return checking && account.agent === "codex" && account.enabled ? "checking limits…" : "limits unknown";
}
function limitsTooltip(account: ProviderAccountStatus) {
  if (!account.authenticated) return undefined;
  const lines = usageText(account.usage);
  if (!lines.length) return account.agent === "codex" ? "Codex has not told the limits of this account" : "Claude Code tells its limits only while it works";
  if (account.usage?.checked_at) lines.push(`Checked: ${shortTime(new Date(account.usage.checked_at))}`);
  return lines.join("\n");
}
/** Second line of an account in a list: its state, and what is left of its limits. */
export function AccountSummary({ account, checking }: { account: ProviderAccountStatus; checking: boolean }) {
  const windows = account.authenticated ? usageWindows(account.usage) : [];
  const missing = windows.length ? null : missingLimits(account, checking);
  const reset = accountState(account) === "limited" ? limitedUntil(account) : null;
  const until = reset != null && Number.isFinite(reset) ? `Limited until ${shortTime(new Date(reset))}` : null;
  return <small>
    <span className="account-summary-state">{withPlan(until ?? accountStateLabel(account), account)}</span>
    {windows.length > 0 && <span className="account-limits">{windows.map((window, index) => <span key={window.key}>{window.short} <b className={window.remaining <= 10 ? "low" : undefined}>{Math.round(window.remaining)}%</b>{index < windows.length - 1 ? "," : " left"}</span>)}</span>}
    {missing && <span className="account-limits">{missing}</span>}
  </small>;
}
/** Show identities once while preserving their stored profiles and credentials. */
export function uniqueAccountChoices(accounts: ProviderAccountStatus[]) {
  const choices = new Map<string, ProviderAccountStatus>();
  for (const account of accounts) {
    const key = account.authenticated && account.email?.trim()
      ? `${account.agent}:${account.email.trim().toLowerCase()}` : `${account.agent}:profile:${account.id}`;
    const previous = choices.get(key);
    const rank = (item: ProviderAccountStatus) => item.active ? 4 : !item.enabled ? 0 : !item.installed || !item.authenticated ? 1 : item.availability === "limited" ? 2 : 3;
    if (!previous || rank(account) > rank(previous)) choices.set(key, account);
  }
  return [...choices.values()];
}
export function ProviderBadge({ agent }: { agent: AgentKind }) {
  return <span className={`provider-avatar ${agent}`} aria-hidden="true"><ProviderLogo agent={agent} /></span>;
}

export function groupAccountChoices(accounts: ProviderAccountStatus[], now = Date.now()) {
  const ready: ProviderAccountStatus[] = [];
  const limited: { account: ProviderAccountStatus; reset: number }[] = [];
  for (const account of accounts) {
    const state = accountState(account, now);
    if (state === "ready" || state === "active") ready.push(account);
    if (state === "limited") limited.push({ account, reset: limitedUntil(account, now)! });
  }
  limited.sort((a, b) => a.reset - b.reset);
  return { ready, limited };
}

function AccountOptions({ accounts, pinned, busy, checking, onPick }: {
  accounts: ProviderAccountStatus[]; pinned: string | null; busy: boolean; checking: boolean;
  onPick(agent: AgentKind, id: string): void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [, tick] = useState(0);
  const { ready, limited } = groupAccountChoices(accounts);
  const first = limited[0]?.reset;
  useEffect(() => {
    if (!Number.isFinite(first)) return;
    const timer = setTimeout(() => tick(n => n + 1), Math.min(first - Date.now() + 1, 2_147_483_647));
    return () => clearTimeout(timer);
  }, [first]);
  const option = (account: ProviderAccountStatus) => <MenuItem key={account.id} role="menuitemradio"
    aria-checked={account.id === pinned} disabled={busy}
    className={"account-option " + accountState(account)} title={limitsTooltip(account)}
    onSelect={() => onPick(account.agent, account.id)}>
    <ProviderBadge agent={account.agent} /><span><span className="account-option-name"><strong>{accountName(account)}</strong>{account.id === pinned && <Icon name="check" />}</span><AccountSummary account={account} checking={checking} /></span>
  </MenuItem>;
  return <>
    {ready.map(option)}
    {limited.length > 0 && <MenuItem className="limited-accounts" aria-expanded={expanded}
      onSelect={event => { event.preventDefault(); setExpanded(value => !value); }}>
      <Icon name="clock" />
      <span>At limit · {limited.length}</span>
      {limited.some(item => item.account.id === pinned) && <Icon name="check" />}
      <small>{Number.isFinite(first) ? "Next " + shortTime(new Date(first)) : "Reset unknown"}</small>
      <Icon name="down" />
    </MenuItem>}
    {expanded && limited.map(item => option(item.account))}
  </>;
}

/** Changes the next turn in this editor only. Pool order is managed in Settings. */
export function AccountSwitcher({ snapshot, agent, pinnedAccountId, currentAccountId, rotate, strategy, weeklyBudget, busy, onRotate, onManage, onPickAgent }: {
  snapshot: WorkbenchSnapshot | null; agent: AgentKind; pinnedAccountId: string | null;
  currentAccountId?: string | null;
  rotate: boolean; strategy: RotationStrategy; weeklyBudget: boolean; busy: boolean;
  onRotate(enabled: boolean, strategy: RotationStrategy): void;
  onManage(): void; onPickAgent(agent: AgentKind, accountId: string | null): void;
}) {
  const [open, setOpen] = useState(false);
  // The pool's active flag marks its default. In this menu, mark the account
  // actually running this chat, even if it is further down the list.
  const choices = snapshot?.providerAccounts.map(account => ({ ...account, active: account.id === currentAccountId })) ?? [];
  const selected = choices.find((item) => item.id === pinnedAccountId);
  const checking = useLimitsCheck(open);
  const label = pinnedAccountId ? (selected ? accountName(selected) : "Unavailable account") : `${providerName(agent)} · Auto`;
  const autoHint = rotate && !weeklyBudget && strategy === "weekly_balance"
    ? "Start with the most weekly quota left"
    : "Start with the first available account in list order";
  return <ActionMenu open={open} onOpenChange={setOpen} label="Agent for this chat" side="top" align="start" className="account-switch-menu" trigger={
    <button className="account-switch-trigger chat-agent" disabled={!snapshot?.trusted} title={"Agent for this chat · " + label} aria-label={"Agent for this chat: " + label}>
      <ProviderBadge agent={agent} /><span>{label}</span><Icon name="caret" />
    </button>
  }>
    <MenuItem role="menuitemcheckbox" aria-checked={rotate && !weeklyBudget} className="rotation-option"
      disabled={weeklyBudget || busy} onSelect={(event) => { event.preventDefault(); onRotate(!rotate, strategy); }}>
      <span>Auto-switch accounts<small>{weeklyBudget ? "Weekly budget stays with this account" : rotate
        ? "Continue in this tab on limit or failure" : "Stay on this account"}</small></span>
      <span className="rotation-switch" aria-hidden="true" />
    </MenuItem>
    {rotate && !weeklyBudget && <>
      <MenuItem role="menuitemradio" aria-checked={strategy === "in_order"} className="rotation-option"
        disabled={busy} onSelect={(event) => { event.preventDefault(); onRotate(true, "in_order"); }}>
        <span>In order<small>Follow the account list and wrap around</small></span>
        {strategy === "in_order" && <Icon name="check" />}
      </MenuItem>
      <MenuItem role="menuitemradio" aria-checked={strategy === "weekly_balance"} className="rotation-option"
        disabled={busy} onSelect={(event) => { event.preventDefault(); onRotate(true, "weekly_balance"); }}>
        <span>Balance limits<small>Most weekly quota left (%) · ties follow list order</small></span>
        {strategy === "weekly_balance" && <Icon name="check" />}
      </MenuItem>
    </>}
    <MenuSeparator />
    {providers.map((provider) => <div key={provider}>
      <MenuLabel>{providerName(provider)}</MenuLabel>
      <MenuItem role="menuitemradio" aria-checked={agent === provider && !pinnedAccountId} disabled={busy} title={autoHint}
        onSelect={() => onPickAgent(provider, null)}>
        <ProviderBadge agent={provider} />{providerName(provider)} · Auto
        {agent === provider && !pinnedAccountId && <Icon name="check" />}
      </MenuItem>
      <AccountOptions accounts={choices.filter(account => account.agent === provider)} pinned={pinnedAccountId}
        busy={busy} checking={checking} onPick={onPickAgent} />
    </div>)}
    <MenuSeparator />
    <MenuItem onSelect={onManage}><Icon name="settings" />Manage accounts</MenuItem>
  </ActionMenu>;
}

/** Stays above the composer until the account works again, unlike a notification. */
export function AccountAlert({ snapshot, onManage }: { snapshot: WorkbenchSnapshot | null; onManage(): void }) {
  const waiting = (snapshot?.providerAccounts ?? []).filter((account) => accountState(account) === "revoked");
  if (!waiting.length) return null;
  return <button className="account-alert" title={waiting.map(accountName).join(", ")} onClick={onManage}><Icon name="alert" /><span>{waiting.length === 1 ? `${accountName(waiting[0])} needs a new sign-in` : `${waiting.length} accounts need a new sign-in`}</span></button>;
}

function CardLimits({ account, checking }: { account: ProviderAccountStatus; checking: boolean }) {
  const lines = account.authenticated ? usageText(account.usage) : [];
  const text = lines.length ? lines.join(". ") : missingLimits(account, checking);
  return text ? <p className="account-detail" title={limitsTooltip(account)}>{text[0].toUpperCase() + text.slice(1)}</p> : null;
}

export function Accounts({ snapshot }: { snapshot: WorkbenchSnapshot }) {
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [agent, setAgent] = useState<AgentKind>("codex");
  const [label, setLabel] = useState("");
  const [auth, setAuth] = useState<"isolated_cli" | "oauth_token">("isolated_cli");
  const [editing, setEditing] = useState<string | null>(null);
  const [rename, setRename] = useState("");
  const [tokenId, setTokenId] = useState<string | null>(null);
  const [token, setToken] = useState("");
  const [remove, setRemove] = useState<ProviderAccountStatus | null>(null);
  const [credits, setCredits] = useState<ProviderAccountStatus | null>(null);
  const accounts = uniqueAccountChoices(snapshot.providerAccounts);
  const state = resourceState(snapshot, "accounts");
  const checking = useLimitsCheck(true);
  const run = async (action: Record<string, unknown> & { type: string }, done?: () => void) => {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError(null);
    try { await request(action); done?.(); }
    catch (error) { setError(error instanceof Error ? error.message : String(error)); }
    finally { busyRef.current = false; setBusy(false); }
  };
  const update = (id: string, patch: Partial<ProviderAccount>, done?: () => void) => void run({ type: "updateProviderAccount", accountId: id, patch }, done);
  const move = (index: number, delta: number) => {
    // Reorder visible identities without dropping hidden sign-in profiles from storage.
    const orderedIds = snapshot.providerAccounts.map((account) => account.id);
    const from = orderedIds.indexOf(accounts[index].id);
    const to = orderedIds.indexOf(accounts[index + delta].id);
    [orderedIds[from], orderedIds[to]] = [orderedIds[to], orderedIds[from]];
    void run({ type: "reorderProviderAccounts", orderedIds });
  };
  const add = () => {
    const id = `${agent === "codex" ? "codex" : "claude"}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    void run({ type: "addProviderAccount", account: { id, label: label.trim(), agent, enabled: true, use_credits: false, auth_mode: agent === "codex" ? "isolated_cli" : auth } }, () => { setAdding(false); setLabel(""); });
  };
  if (state !== "ready") return <div className="desktop-accounts"><h2>Accounts</h2><ResourceState state={state} label="accounts" /></div>;
  return <div className="desktop-accounts">
    <div className="account-page-heading"><h2>Accounts</h2><button className="quiet-icon" title="Refresh accounts" aria-label="Refresh accounts" disabled={busy} onClick={() => void run({ type: "refreshReadiness" })}><Icon name="refresh" /></button></div>
    {error && <p className="inline-error" role="alert">{error}</p>}
    <div className="account-list" aria-busy={busy}>
      {accounts.map((account, index) => <article className={`account-card ${accountState(account)}`} key={account.id}>
        <div className="account-card-main"><ProviderBadge agent={account.agent} /><div className="account-identity"><strong title={accountName(account)}>{accountName(account)}</strong><small>{withPlan(providerName(account.agent), account)}</small></div><span className={`state-badge ${accountState(account)}`}>{snapshot.authPendingAccountIds?.includes(account.id) ? "Connecting…" : accountStateLabel(account)}</span></div>
        {account.availability === "limited" && account.reset_at && <p className="account-detail">{account.problem ? "Next try" : "Resets"} {new Date(account.reset_at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</p>}
        <CardLimits account={account} checking={checking} />
        <div className="account-card-actions">
          {!account.installed ? <button className="secondary-btn" onClick={() => post({ type: "openExternal", url: account.agent === "codex" ? "https://developers.openai.com/codex/cli" : "https://code.claude.com/docs/en/setup" })}>Install CLI</button> : !account.authenticated ? <button className="primary-btn" disabled={busy || snapshot.authPendingAccountIds?.includes(account.id)} onClick={() => void run({ type: "signInProviderAccount", accountId: account.id })}>{account.auth_mode === "oauth_token" ? "Generate setup token" : account.problem ? "Sign in again" : "Sign in"}</button> : account.problem ? <button className="secondary-btn" disabled={busy} onClick={() => void run({ type: "activateProviderAccount", accountId: account.id })}>Try now</button> : null}
          <ActionMenu label={`Manage ${accountName(account)}`} className="account-details-menu" trigger={<button className="quiet-icon" title={`Manage ${accountName(account)}`} aria-label={`Manage ${account.label || accountName(account)}`} disabled={busy}><Icon name="more" /></button>}>
            <MenuLabel>{account.label || providerName(account.agent)}</MenuLabel>
            {account.authenticated && <MenuItem disabled={busy || !account.enabled} onSelect={() => void run({ type: "activateProviderAccount", accountId: account.id })}><Icon name="up" />Move to top</MenuItem>}
            <MenuItem disabled={busy || !account.installed || snapshot.authPendingAccountIds?.includes(account.id)} onSelect={() => void run({ type: "signInProviderAccount", accountId: account.id })}><Icon name="agent" />{account.authenticated ? "Sign in again" : "Sign in"}</MenuItem>
            <MenuItem disabled={busy || !account.installed} onSelect={() => void run({ type: "openProviderAccountCli", accountId: account.id })}><Icon name="terminal" />Open terminal</MenuItem>
            {account.auth_mode === "oauth_token" && <MenuItem disabled={busy} onSelect={() => { setTokenId(account.id); setToken(""); }}>Paste setup token</MenuItem>}
            <MenuSeparator />
            <MenuItem disabled={busy} onSelect={() => { setEditing(account.id); setRename(account.label); }}>Rename</MenuItem>
            <MenuItem disabled={busy || index === 0} onSelect={() => move(index, -1)}><Icon name="up" />Move up</MenuItem>
            <MenuItem disabled={busy || index === accounts.length - 1} onSelect={() => move(index, 1)}><Icon name="down" />Move down</MenuItem>
            <MenuItem disabled={busy} onSelect={() => update(account.id, { enabled: !account.enabled })}>{account.enabled ? "Pause rotation" : "Resume rotation"}</MenuItem>
            {account.agent === "codex" && <MenuItem disabled={busy} onSelect={() => account.use_credits ? update(account.id, { use_credits: false }) : setCredits(account)}>{account.use_credits ? "Stop using reset credits" : "Use earned reset credits"}</MenuItem>}
            <MenuSeparator />
            <MenuItem danger disabled={busy} onSelect={() => setRemove(account)}><Icon name="trash" />Remove account</MenuItem>
          </ActionMenu>
        </div>
        {account.detail && <p className="account-detail">{account.detail}</p>}
      </article>)}
      {accounts.length === 0 && <div className="accounts-empty"><Icon name="agent" /><strong>Connect your first account</strong><p>Use your existing CLI sign-in or add a separate profile.</p></div>}
    </div>
    <div className="account-add-actions"><button className="secondary-btn" disabled={busy} onClick={() => setAdding(true)}><Icon name="plus" />Add account</button>{providers.filter((agent) => !snapshot.providerAccounts.some((account) => account.agent === agent && account.auth_mode === "system")).map((agent) => <button className="text-btn" disabled={busy} key={agent} onClick={() => void run({ type: "addSystemProviderAccount", agent })}>Connect {providerName(agent)} CLI</button>)}</div>
    {adding && <form className="account-form" onSubmit={(event) => { event.preventDefault(); if (label.trim()) add(); }}><h3>Add account</h3><label>Provider<ChoiceSelect label="Account provider" value={agent} disabled={busy} onChange={(value) => { setAgent(value as AgentKind); setAuth("isolated_cli"); }} options={[{value: "codex", label: "Codex"}, {value: "claude_code", label: "Claude Code"}]} /></label><label>Account name<input autoFocus value={label} disabled={busy} onChange={(event) => setLabel(event.target.value)} placeholder="Personal or work" maxLength={128} /></label>{agent === "claude_code" && <label>Authentication<ChoiceSelect label="Account authentication" value={auth} disabled={busy} onChange={(value) => setAuth(value as typeof auth)} options={[{value: "isolated_cli", label: "Browser sign-in"}, {value: "oauth_token", label: "Setup token"}]} /></label>}<p>This profile has its own credentials and provider session history.</p><div><button className="secondary-btn" type="button" disabled={busy} onClick={() => setAdding(false)}>Cancel</button><button className="primary-btn" disabled={busy || !label.trim()}>{busy ? "Adding…" : "Add account"}</button></div></form>}
    {editing && <form className="account-form" onSubmit={(event) => { event.preventDefault(); if (rename.trim()) update(editing, { label: rename.trim() }, () => setEditing(null)); }}><h3>Rename account</h3><input aria-label="Account name" autoFocus value={rename} disabled={busy} onChange={(event) => setRename(event.target.value)} maxLength={128} /><div><button type="button" className="secondary-btn" disabled={busy} onClick={() => setEditing(null)}>Cancel</button><button className="primary-btn" disabled={busy || !rename.trim()}>Save name</button></div></form>}
    {tokenId && <form className="account-form" onSubmit={(event) => { event.preventDefault(); if (token.trim()) void run({ type: "setProviderAccountToken", accountId: tokenId, token: token.trim() }, () => { setToken(""); setTokenId(null); }); }}><h3>Connect with a setup token</h3><p>Generate a token in the provider terminal, then paste it here.</p><input aria-label="Setup token" autoFocus type="password" autoComplete="off" value={token} disabled={busy} onChange={(event) => setToken(event.target.value)} /><div><button type="button" className="secondary-btn" disabled={busy} onClick={() => { setToken(""); setTokenId(null); }}>Cancel</button><button className="primary-btn" disabled={busy || !token.trim()}>{busy ? "Connecting…" : "Store token"}</button></div></form>}
    {remove && <div className="account-form" role="alertdialog" aria-label="Remove account"><h3>Remove {accountName(remove)}?</h3><p>{remove.auth_mode === "system" ? "Your shared CLI sign-in will stay signed in." : "This removes the saved credentials and isolated profile from OctoAI-Infinite."} Existing conversations stay available.</p><div><button className="secondary-btn" disabled={busy} onClick={() => setRemove(null)}>Cancel</button><button className="primary-btn danger" disabled={busy} onClick={() => void run({ type: "deleteProviderAccount", accountId: remove.id }, () => setRemove(null))}>Remove account</button></div></div>}
    {credits && <div className="account-form" role="alertdialog" aria-label="Use reset credits"><h3>Use earned reset credits?</h3><p>This allows Codex to use optional reset credits for {accountName(credits)}. It is off by default.</p><div><button className="secondary-btn" disabled={busy} onClick={() => setCredits(null)}>Cancel</button><button className="primary-btn" disabled={busy} onClick={() => update(credits.id, { use_credits: true }, () => setCredits(null))}>Enable credits</button></div></div>}
  </div>;
}
