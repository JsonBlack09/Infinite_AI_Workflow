import { accountProviders, providerKinds } from "../../src/accountProviders";
import { t } from "../../src/i18n";
import { useEffect, useRef, useState } from "react";
import type { AgentKind, ProviderAccount, ProviderAccountStatus, RotationStrategy, WorkbenchSnapshot } from "./types";
import { Icon, ProviderLogo } from "./icons";
import { post, request } from "./bridge";
import { ActionMenu, ChoiceSelect, MenuItem, MenuLabel, MenuSeparator } from "./controls";
import { resourceState, ResourceState } from "./loading";
import { limitedUntil, shortTime, usageText, usageWindows } from "./usageData";

export const DEFAULT_ROTATION_STRATEGY: RotationStrategy = "weekly_balance";
export const providers = providerKinds;
export const providerName = (agent: AgentKind) => accountProviders[agent].name;
const PLAN_NAMES: Record<string, string> = { free: "Free", plus: "Plus", pro: "Pro", prolite: "Pro Lite", max: "Max", team: "Team", business: "Business", enterprise: "Enterprise", edu: "Edu" };
export const planName = (plan?: string | null) => {
  if (!plan?.trim()) return null;
  const value = plan.trim();
  return PLAN_NAMES[value.toLowerCase().replace(/[ _-]/g, "")] ?? value.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
};
export const accountName = (account: ProviderAccountStatus) => account.email || account.label || t("{0} sign-in", providerName(account.agent));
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
  return ({ missing: t("CLI not installed"), paused: t("Paused"), revoked: t("Sign-in revoked"), "signed-out": t("Signed out"), blocked: t("Refused by the provider"), limited: t("At usage limit"), active: t("Active"), ready: t("Ready") })[state];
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
  return checking && account.agent === "codex" && account.enabled ? t("checking limits…") : t("limits unknown");
}
function limitsTooltip(account: ProviderAccountStatus) {
  if (!account.authenticated) return undefined;
  const lines = usageText(account.usage);
  if (!lines.length && account.agent === "model_api") return t("limits unknown");
  if (!lines.length) return account.agent === "codex" ? t("Codex has not told the limits of this account") : t("Claude Code tells its limits only while it works");
  if (account.usage?.checked_at) lines.push(t("Checked: {0}", shortTime(new Date(account.usage.checked_at))));
  return lines.join("\n");
}
/** Second line of an account in a list: its state, and what is left of its limits. */
export function AccountSummary({ account, checking }: { account: ProviderAccountStatus; checking: boolean }) {
  const windows = account.authenticated ? usageWindows(account.usage) : [];
  const missing = windows.length ? null : missingLimits(account, checking);
  const reset = accountState(account) === "limited" ? limitedUntil(account) : null;
  const until = reset != null && Number.isFinite(reset) ? t("Limited until {0}", shortTime(new Date(reset))) : null;
  return <small>
    <span className="account-summary-state">{withPlan(until ?? accountStateLabel(account), account)}</span>
    {windows.length > 0 && <span className="account-limits">{windows.map((window, index) => <span key={window.key}>{window.short} <b className={window.remaining <= 10 ? "low" : undefined}>{Math.round(window.remaining)}%</b>{index < windows.length - 1 ? "," : t(" left")}</span>)}</span>}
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

/** Availability spans providers, even when an account has no quota samples yet. */
export function rotationCounts(accounts: ProviderAccountStatus[], now = Date.now()) {
  const { ready, limited } = groupAccountChoices(accounts, now);
  return {
    ready: uniqueAccountChoices(ready).length,
    total: uniqueAccountChoices([...ready, ...limited.map(item => item.account)]).length,
  };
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
      <span>{t("At limit ·")} {limited.length}</span>
      {limited.some(item => item.account.id === pinned) && <Icon name="check" />}
      <small>{Number.isFinite(first) ? t("Next ") + shortTime(new Date(first)) : t("Reset unknown")}</small>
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
  const label = pinnedAccountId ? (selected ? accountName(selected) : t("Unavailable account")) : t("{0} · Auto", providerName(agent));
  const autoHint = rotate && !weeklyBudget && strategy === "weekly_balance"
    ? t("Start with the most weekly quota left")
    : t("Start with the first available account in list order");
  return <ActionMenu open={open} onOpenChange={setOpen} label={t("Agent for this chat")} side="top" align="start" className="account-switch-menu" trigger={
    <button className="account-switch-trigger chat-agent" disabled={!snapshot?.trusted} title={t("Agent for this chat · ") + label} aria-label={t("Agent for this chat: ") + label}>
      <ProviderBadge agent={agent} /><span>{label}</span><Icon name="caret" />
    </button>
  }>
    <MenuItem role="menuitemcheckbox" aria-checked={rotate && !weeklyBudget} className="rotation-option"
      disabled={weeklyBudget || busy} onSelect={(event) => { event.preventDefault(); onRotate(!rotate, strategy); }}>
      <span>{t("Auto-switch accounts")}<small>{weeklyBudget ? t("Weekly budget stays with this account") : rotate
        ? t("Continue in this tab on limit or failure") : t("Stay on this account")}</small></span>
      <span className="rotation-switch" aria-hidden="true" />
    </MenuItem>
    {rotate && !weeklyBudget && <>
      <MenuItem role="menuitemradio" aria-checked={strategy === "in_order"} className="rotation-option"
        disabled={busy} onSelect={(event) => { event.preventDefault(); onRotate(true, "in_order"); }}>
        <span>{t("In order")}<small>{t("Follow the account list and wrap around")}</small></span>
        {strategy === "in_order" && <Icon name="check" />}
      </MenuItem>
      <MenuItem role="menuitemradio" aria-checked={strategy === "weekly_balance"} className="rotation-option"
        disabled={busy} onSelect={(event) => { event.preventDefault(); onRotate(true, "weekly_balance"); }}>
        <span>{t("Balance limits")}<small>{t("Most weekly quota left (%) · ties follow list order")}</small></span>
        {strategy === "weekly_balance" && <Icon name="check" />}
      </MenuItem>
    </>}
    <MenuSeparator />
    {providers.filter(kind => accountProviders[kind].cli || choices.some(a => a.agent === kind)).map((provider) => <div key={provider}>
      <MenuLabel>{providerName(provider)}</MenuLabel>
      <MenuItem role="menuitemradio" aria-checked={agent === provider && !pinnedAccountId} disabled={busy} title={autoHint}
        onSelect={() => onPickAgent(provider, null)}>
        <ProviderBadge agent={provider} />{providerName(provider)} {t("· Auto")}
        {agent === provider && !pinnedAccountId && <Icon name="check" />}
      </MenuItem>
      <AccountOptions accounts={choices.filter(account => account.agent === provider)} pinned={pinnedAccountId}
        busy={busy} checking={checking} onPick={onPickAgent} />
    </div>)}
    <MenuSeparator />
    <MenuItem onSelect={onManage}><Icon name="settings" />{t("Manage accounts")}</MenuItem>
  </ActionMenu>;
}

/** Stays above the composer until the account works again, unlike a notification. */
export function AccountAlert({ snapshot, onManage }: { snapshot: WorkbenchSnapshot | null; onManage(): void }) {
  const waiting = (snapshot?.providerAccounts ?? []).filter((account) => accountState(account) === "revoked");
  if (!waiting.length) return null;
  return <button className="account-alert" title={waiting.map(accountName).join(", ")} onClick={onManage}><Icon name="alert" /><span>{waiting.length === 1 ? t("{0} needs a new sign-in", accountName(waiting[0])) : t("{0} accounts need a new sign-in", waiting.length)}</span></button>;
}

function CardLimits({ account, checking }: { account: ProviderAccountStatus; checking: boolean }) {
  const windows = account.authenticated ? usageWindows(account.usage) : [];
  const reset = accountState(account) === "limited" ? limitedUntil(account)
    : account.problem && account.reset_at ? Date.parse(account.reset_at) : null;
  const missing = windows.length ? null : missingLimits(account, checking);
  if (!windows.length && !missing && !reset) return null;
  return <div className="account-detail account-quota" title={limitsTooltip(account)}>
    {windows.length > 0 && <span>{t("Quota left")}</span>}
    {windows.map(w => <span key={w.key}>
      {w.short === t("week") ? t("Week") : w.short === t("month") ? t("Month") : w.short} <b className={w.remaining <= 10 ? "low" : undefined}>{Math.round(w.remaining)}%</b>
    </span>)}
    {missing && <span>{missing[0].toUpperCase() + missing.slice(1)}</span>}
    {reset != null && Number.isFinite(reset) && reset > Date.now() &&
      <span>{account.problem ? t("Next try") : t("Resets")} {shortTime(new Date(reset))}</span>}
  </div>;
}

function ApiProfileFields({ busy }: { busy: boolean }) {
  const [tools, setTools] = useState(false);
  return <>
    <label>{t("API format")}<select name="protocol" disabled={busy}>
      <option value="openai">Chat Completions</option>
      <option value="responses">Responses</option>
      <option value="anthropic">Messages</option>
    </select></label>
    <label>{t("API base URL")}<input type="url" required name="endpoint" placeholder="https://example.com/v1" disabled={busy} /></label>
    <label>{t("Model ID")}<input required maxLength={300} name="model" disabled={busy} /></label>
    <label>{t("API key")}<input type="password" autoComplete="off" name="key" disabled={busy} /></label>
    <label className="api-access"><input type="checkbox" name="tools" checked={tools} disabled={busy}
      onChange={event => setTools(event.target.checked)} />{t("Agent")} · {t("Project files")}</label>
    <p>{tools ? <>{t("Agents can read files, edit code and run commands according to their own permissions.")} {t("The provider receives file contents and command output.")}</> : t("Text chat only. No project files or commands.")}</p>
    <p>{t("This account receives the task summary during rotation.")} {t("Your provider may charge for usage.")}</p>
  </>;
}

export function Accounts({ snapshot }: { snapshot: WorkbenchSnapshot }) {
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [agent, setAgent] = useState<AgentKind>("codex");
  const [label, setLabel] = useState("");
  const [auth, setAuth] = useState<"isolated_cli" | "oauth_token">("isolated_cli");
  const [apiId, setApiId] = useState<string | null>(null);
  const resetForm = () => { setAdding(false); setApiId(null); setLabel(""); };
  const configureApi = (account: ProviderAccount) => {
    setAgent("model_api"); setAdding(true); setApiId(account.id); setLabel(account.label);
  };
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
  const add = (form: HTMLFormElement) => {
    if (agent === "model_api") {
      const fields = new FormData(form);
      void run({ type: "saveApiProfile", accountId: apiId ?? "api-" + crypto.randomUUID(), replace: !!apiId,
        settings: { name: label.trim(), endpoint: fields.get("endpoint"), model: fields.get("model"),
          key: fields.get("key"), protocol: fields.get("protocol"), tools: fields.has("tools") } }, resetForm);
      return;
    }
    const id = `${agent === "codex" ? "codex" : "claude"}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    void run({ type: "addProviderAccount", account: { id, label: label.trim(), agent, enabled: true, use_credits: false, auth_mode: agent === "claude_code" ? auth : "isolated_cli" } }, resetForm);
  };
  if (state !== "ready") return <div className="desktop-accounts"><h2>{t("Accounts")}</h2><ResourceState state={state} label={t("accounts")} /></div>;
  return <div className="desktop-accounts">
    <div className="account-page-heading">
      <h2>{t("Accounts")}{accounts.length > 0 && <small> · {accounts.length}</small>}</h2>
      <button className="quiet-icon" title={t("Refresh accounts")} aria-label={t("Refresh accounts")} disabled={busy} onClick={() => void run({ type: "refreshReadiness" })}><Icon name="refresh" /></button>
      {!adding && <button className="secondary-btn" disabled={busy} onClick={() => setAdding(true)}><Icon name="plus" />{t("Add account")}</button>}
    </div>
    {error && <p className="inline-error" role="alert">{error}</p>}
    {adding && <form className="account-form add-profile" onSubmit={(event) => { event.preventDefault(); if (label.trim()) add(event.currentTarget); }}>
      <label>{t("Provider")}
        <ChoiceSelect label={t("Account provider")} value={agent} disabled={busy || !!apiId}
          onChange={(value) => { setAgent(value as AgentKind); setAuth("isolated_cli"); }}
          options={providers.map(value => ({ value, label: providerName(value) }))} />
      </label>
      {accountProviders[agent].cli && !snapshot.providerAccounts.some(account => account.agent === agent && account.auth_mode === "system") &&
        <button type="button" className="text-btn" disabled={busy}
          onClick={() => void run({ type: "addSystemProviderAccount", agent }, () => { setAdding(false); setLabel(""); })}>
          {t("Use existing {0} CLI sign-in", providerName(agent))}
        </button>}
      <label>{t("Account name")}<input autoFocus value={label} disabled={busy || !!apiId} onChange={(event) => setLabel(event.target.value)} placeholder={t("Personal or work")} maxLength={80} /></label>
      {apiId && <p>{t("Update API key")} · {t("API base URL")} · {t("Model ID")}</p>}
      {agent === "claude_code" && <label>{t("Authentication")}
        <ChoiceSelect label={t("Account authentication")} value={auth} disabled={busy} onChange={(value) => setAuth(value as typeof auth)}
          options={[{value: "isolated_cli", label: t("Browser sign-in")}, {value: "oauth_token", label: t("Setup token")}]} />
      </label>}
      {agent === "model_api" ? <ApiProfileFields key={apiId ?? "new"} busy={busy} /> : <p>{t("This profile has its own credentials and provider session history.")}</p>}
      <div>
        <button className="secondary-btn" type="button" disabled={busy} onClick={resetForm}>{t("Cancel")}</button>
        <button className="primary-btn" disabled={busy || !label.trim()}>{busy ? t("Adding…") : apiId ? t("Save profile") : t("Add account")}</button>
      </div>
    </form>}
    <div className="account-list" aria-busy={busy}>
      {accounts.map((account, index) => <article className={`account-card ${accountState(account)}`} key={account.id}>
        <div className="account-card-main">
          <ProviderBadge agent={account.agent} />
          <div className="account-identity">
            <strong title={accountName(account)}>{accountName(account)}</strong>
            <small>{withPlan(providerName(account.agent), account)}</small>
          </div>
          {(accountState(account) !== "ready" || snapshot.authPendingAccountIds?.includes(account.id)) &&
            <span className={`state-badge ${accountState(account)}`}>{snapshot.authPendingAccountIds?.includes(account.id) ? t("Connecting…") : accountStateLabel(account)}</span>}
        </div>
        <CardLimits account={account} checking={checking} />
        <div className="account-card-actions">
          {account.agent === "model_api" ? (!account.authenticated || account.problem) && <button className="secondary-btn" disabled={busy} onClick={() => configureApi(account)}>{t("Settings") + " · API"}</button> : !account.installed ? <button className="secondary-btn" onClick={() => post({ type: "openExternal", url: account.agent === "codex" ? "https://developers.openai.com/codex/cli" : "https://code.claude.com/docs/en/setup" })}>{t("Install CLI")}</button> : !account.authenticated ? <button className="primary-btn" disabled={busy || snapshot.authPendingAccountIds?.includes(account.id)} onClick={() => void run({ type: "signInProviderAccount", accountId: account.id })}>{account.auth_mode === "oauth_token" ? t("Generate setup token") : account.problem ? t("Sign in again") : t("Sign in")}</button> : account.problem ? <button className="secondary-btn" disabled={busy} onClick={() => void run({ type: "activateProviderAccount", accountId: account.id })}>{t("Try now")}</button> : null}
          <ActionMenu label={t("Manage {0}", accountName(account))} className="account-details-menu" trigger={<button className="quiet-icon" title={t("Manage {0}", accountName(account))} aria-label={t("Manage {0}", account.label || accountName(account))} disabled={busy}><Icon name="more" /></button>}>
            <MenuLabel>{account.label || providerName(account.agent)}</MenuLabel>
            {account.authenticated && <MenuItem disabled={busy || !account.enabled} onSelect={() => void run({ type: "activateProviderAccount", accountId: account.id })}><Icon name="up" />{t("Move to top")}</MenuItem>}
            {account.agent === "model_api" && <MenuItem disabled={busy} onSelect={() => configureApi(account)}><Icon name="settings" />{t("Settings") + " · API"}</MenuItem>}
            {accountProviders[account.agent].cli && <MenuItem disabled={busy || !account.installed || snapshot.authPendingAccountIds?.includes(account.id)} onSelect={() => void run({ type: "signInProviderAccount", accountId: account.id })}><Icon name="agent" />{account.authenticated ? t("Sign in again") : t("Sign in")}</MenuItem>}
            {accountProviders[account.agent].cli && <MenuItem disabled={busy || !account.installed} onSelect={() => void run({ type: "openProviderAccountCli", accountId: account.id })}><Icon name="terminal" />{t("Open terminal")}</MenuItem>}
            {account.auth_mode === "oauth_token" && <MenuItem disabled={busy} onSelect={() => { setTokenId(account.id); setToken(""); }}>{t("Paste setup token")}</MenuItem>}
            <MenuSeparator />
            <MenuItem disabled={busy} onSelect={() => { setEditing(account.id); setRename(account.label); }}>{t("Rename")}</MenuItem>
            <MenuItem disabled={busy || index === 0} onSelect={() => move(index, -1)}><Icon name="up" />{t("Move up")}</MenuItem>
            <MenuItem disabled={busy || index === accounts.length - 1} onSelect={() => move(index, 1)}><Icon name="down" />{t("Move down")}</MenuItem>
            <MenuItem disabled={busy} onSelect={() => update(account.id, { enabled: !account.enabled })}>{account.enabled ? t("Pause rotation") : t("Resume rotation")}</MenuItem>
            {account.agent === "codex" && <MenuItem disabled={busy} onSelect={() => account.use_credits ? update(account.id, { use_credits: false }) : setCredits(account)}>{account.use_credits ? t("Stop using reset credits") : t("Use earned reset credits")}</MenuItem>}
            <MenuSeparator />
            <MenuItem danger disabled={busy} onSelect={() => setRemove(account)}><Icon name="trash" />{t("Remove account")}</MenuItem>
          </ActionMenu>
        </div>
        {account.detail && account.detail !== "Not signed in" && !account.detail.endsWith(" CLI is not installed") &&
          <p className="account-detail">{t(account.detail)}</p>}
      </article>)}
      {accounts.length === 0 && <div className="accounts-empty"><Icon name="agent" /><strong>{t("Connect your first account")}</strong><p>{t("Use your existing CLI sign-in or add a separate profile.")}</p></div>}
    </div>
    {editing && <form className="account-form" onSubmit={(event) => { event.preventDefault(); if (rename.trim()) update(editing, { label: rename.trim() }, () => setEditing(null)); }}><h3>{t("Rename account")}</h3><input aria-label={t("Account name")} autoFocus value={rename} disabled={busy} onChange={(event) => setRename(event.target.value)} maxLength={128} /><div><button type="button" className="secondary-btn" disabled={busy} onClick={() => setEditing(null)}>{t("Cancel")}</button><button className="primary-btn" disabled={busy || !rename.trim()}>{t("Save name")}</button></div></form>}
    {tokenId && <form className="account-form" onSubmit={(event) => { event.preventDefault(); if (token.trim()) void run({ type: "setProviderAccountToken", accountId: tokenId, token: token.trim() }, () => { setToken(""); setTokenId(null); }); }}><h3>{t("Connect with a setup token")}</h3><p>{t("Generate a token in the provider terminal, then paste it here.")}</p><input aria-label={t("Setup token")} autoFocus type="password" autoComplete="off" value={token} disabled={busy} onChange={(event) => setToken(event.target.value)} /><div><button type="button" className="secondary-btn" disabled={busy} onClick={() => { setToken(""); setTokenId(null); }}>{t("Cancel")}</button><button className="primary-btn" disabled={busy || !token.trim()}>{busy ? t("Connecting…") : t("Store token")}</button></div></form>}
    {remove && <div className="account-form" role="alertdialog" aria-label={t("Remove account")}><h3>{t("Remove")} {accountName(remove)}?</h3><p>{remove.auth_mode === "system" ? t("Your shared CLI sign-in will stay signed in.") : t("This removes the saved credentials and isolated profile from Infinite AI Workflow.")} {t("Existing conversations stay available.")}</p><div><button className="secondary-btn" disabled={busy} onClick={() => setRemove(null)}>{t("Cancel")}</button><button className="primary-btn danger" disabled={busy} onClick={() => void run({ type: "deleteProviderAccount", accountId: remove.id }, () => setRemove(null))}>{t("Remove account")}</button></div></div>}
    {credits && <div className="account-form" role="alertdialog" aria-label={t("Use reset credits")}><h3>{t("Use earned reset credits?")}</h3><p>{t("This allows Codex to use optional reset credits for")} {accountName(credits)}. {t("It is off by default.")}</p><div><button className="secondary-btn" disabled={busy} onClick={() => setCredits(null)}>{t("Cancel")}</button><button className="primary-btn" disabled={busy} onClick={() => update(credits.id, { use_credits: true }, () => setCredits(null))}>{t("Enable credits")}</button></div></div>}
  </div>;
}
