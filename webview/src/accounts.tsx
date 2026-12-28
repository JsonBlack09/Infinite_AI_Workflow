import { GroupPicker } from "./GroupPicker";
import { groupLabel } from "../../src/accountGroups";
import { occupiedAccounts } from "./connections";
import { accountState, uniqueAccountChoices, connectionList, isAvailable, forecastRotation, weeklyLeft, fixedModel, type ChatRoute } from "./connections";
export { accountState, uniqueAccountChoices } from "./connections";
import { providerCatalog } from "../../src/providerCatalog";
import { ModelConnections, type ConnectionMethod } from "./ModelChats";
import { ConnectionAccess, needsAgent, textOnly, accessSummary } from "./ConnectionAccess";
import { linkedAccountId, type ModelConnection, type ApiAccess } from "../../src/modelChat";
import { accountProviders, providerKinds } from "../../src/accountProviders";
import { isJetBrains, t } from "../../src/i18n";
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
export function accountStateLabel(account: ProviderAccountStatus) {
  const state = accountState(account);
  return ({ missing: t("CLI not installed"), paused: t("Paused"), revoked: t("Sign-in revoked"), "signed-out": t("Signed out"), blocked: t("Refused by the provider"), limited: t("At usage limit"), active: t("Active"), ready: t("Ready") })[state];
}
// The daemon separates host and model in detail. Keep the original value for fixedModel.
const connectionDetail = (account: ProviderAccountStatus) => account.detail?.replaceAll(" · ", " — ");
const withPlan = (text: string, account: ProviderAccountStatus) => [text, planName(account.plan)].filter(Boolean).join(", ");
export function activeAccount(snapshot: WorkbenchSnapshot | null, agent: AgentKind) {
  return snapshot?.providerAccounts.find((account) => account.agent === agent && account.enabled && account.active);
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
function limitStatus(account: ProviderAccountStatus) {
  if (accountState(account) !== "limited") return null;
  const reset = limitedUntil(account);
  return reset != null && Number.isFinite(reset) ? t("Limited until {0}", shortTime(new Date(reset))) : t("At usage limit");
}
function limitsTooltip(account: ProviderAccountStatus) {
  if (!account.authenticated) return undefined;
  const lines = usageText(account.usage);
  if (!lines.length) {
    const status = limitStatus(account);
    if (status) return status;
  }
  if (!lines.length && account.agent === "model_api") return t("limits unknown");
  if (!lines.length) return account.agent === "codex" ? t("Codex has not told the limits of this account") : t("Claude Code tells its limits only while it works");
  if (account.usage?.checked_at) lines.push(t("Checked: {0}", shortTime(new Date(account.usage.checked_at))));
  return lines.join("\n");
}
/** Second line of an account in a list: its state, and what is left of its limits. */
export function AccountSummary({ account, checking }: { account: ProviderAccountStatus; checking: boolean }) {
  const windows = account.authenticated ? usageWindows(account.usage) : [];
  const until = limitStatus(account);
  const missing = windows.length || until ? null : missingLimits(account, checking);
  return <small>
    <span className="account-summary-state">{withPlan(until ?? accountStateLabel(account), account)}</span>
    {windows.length > 0 && <span className="account-limits">{windows.map((window, index) => <span key={window.key}>{window.short} <b className={window.remaining <= 10 ? "low" : undefined}>{Math.round(window.remaining)}%</b>{index < windows.length - 1 ? "," : t(" left")}</span>)}</span>}
    {missing && <span className="account-limits">{missing}</span>}
  </small>;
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
  const { ready, limited } = groupAccountChoices(accounts.filter(a => a.api_access?.rotation !== false), now);
  return {
    ready: uniqueAccountChoices(ready).length,
    total: uniqueAccountChoices([...ready, ...limited.map(item => item.account)]).length,
  };
}

export function AccountOption({ account, checked, checking, occupied, disabled, membership, onPick }: {
  account: ProviderAccountStatus; checked: boolean; checking: boolean; occupied: Map<string, string>;
  disabled: boolean; membership?: boolean; onPick(): void;
}) {
  const model = fixedModel(account);
  return <MenuItem role={membership ? "menuitemcheckbox" : "menuitemradio"} aria-checked={checked}
    disabled={disabled || (!membership && !isAvailable(account))}
    className={"account-option " + accountState(account)} title={limitsTooltip(account)}
    onSelect={event => {
      if (membership) event.preventDefault();
      onPick();
    }}>
    <ProviderBadge agent={account.agent} />
    <span>
      <span className="account-option-name">
        <strong>{accountName(account)}{model && " — " + model}</strong>
        {checked && !membership && <Icon name="check" />}
      </span>
      <AccountSummary account={account} checking={checking} />
      {occupied.has(account.id) && <small>{groupLabel("busy")} — {occupied.get(account.id)}</small>}
      {account.api_access?.rotation === false && <small>{t("Manual")}</small>}
    </span>
  </MenuItem>;
}

function AccountOptions({ accounts, pinned, busy, checking, occupied, onPick }: {
  accounts: ProviderAccountStatus[]; pinned: string | null; busy: boolean; checking: boolean;
  occupied: Map<string, string>; onPick(agent: AgentKind, id: string): void;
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
  const option = (account: ProviderAccountStatus) => <AccountOption key={account.id} account={account}
    checked={account.id === pinned} checking={checking} occupied={occupied} disabled={busy}
    onPick={() => onPick(account.agent, account.id)} />;
  return <>
    {ready.map(option)}
    {accounts.filter(a => !isAvailable(a) && accountState(a) !== "limited").map(option)}
    {limited.length > 0 && <MenuItem className="limited-accounts" aria-expanded={expanded}
      onSelect={event => { event.preventDefault(); setExpanded(value => !value); }}>
      <Icon name="clock" />
      <span>{groupLabel("limited")} ({limited.length})</span>
      {limited.some(item => item.account.id === pinned) && <Icon name="check" />}
      <small>{Number.isFinite(first) ? t("Next ") + shortTime(new Date(first)) : t("Reset unknown")}</small>
      <Icon name="down" />
    </MenuItem>}
    {expanded && limited.map(item => option(item.account))}
  </>;
}

/** Changes the next turn in this editor only. Pool order is managed in Settings. */
export function AccountSwitcher({ snapshot, route, currentAccountId, currentModel, rotate, strategy, weeklyBudget, busy, onRotate, onManage, onGroups, onPickAgent, onNotice }: {
  snapshot: WorkbenchSnapshot | null; route: ChatRoute;
  currentAccountId?: string | null; currentModel?: string;
  rotate: boolean; strategy: RotationStrategy; weeklyBudget: boolean; busy: boolean;
  onRotate(enabled: boolean, strategy: RotationStrategy): void;
  onGroups(id?: string): void; onManage(): void; onPickAgent(agent: AgentKind, accountId: string | null, scope?: string): void;
  onNotice(message: string): void;
}) {
  const [open, setOpen] = useState(false);
  const checking = useLimitsCheck(open);
  const groups = snapshot?.limitPolicy?.account_groups;
  const occupied = occupiedAccounts(snapshot);
  const groupId = route.scope?.split("@")[0];
  const currentGroup = groups?.find(g => g.id === groupId);
  const locked = groups?.find(g => g.id === route.locked);
  const list = connectionList(snapshot);
  const { agent, account: selected } = route;
  const pinnedAccountId = selected?.id;
  const choices = list.accounts.filter(a => !route.locked || locked?.accounts.includes(a.id)).map(a => ({ ...a, active: a.id === currentAccountId }));
  const state = resourceState(snapshot, "accounts");
  if (!choices.length && !list.text.length && state !== "ready") {
    return <ResourceState state={state} label={t("accounts")} />;
  }
  if (!choices.length && !list.text.length && !groups?.length) {
    return <button className="chip-btn" disabled={!snapshot?.trusted} onClick={onManage}><Icon name="plus" />{snapshot?.selectedThreadId ? t("Choose connection") : t("Add connection")}</button>;
  }
  const limited = selected && accountState(selected) === "limited";
  const label = currentGroup ? [currentGroup.name, selected && accountName(selected)].filter(Boolean).join(" — ")
    : route.auto ? t("Auto") : selected
    ? [accountName(selected), !route.ready && !limited && accountStateLabel(selected)].filter(Boolean).join(" — ")
    : t("Choose connection");
  const accessibleLabel = [label, route.auto && providerName(agent), limited && accountStateLabel(selected)].filter(Boolean).join(" — ");
  const canRotate = list.rotating.length > 1 || (!!selected && list.rotating.some(a => a.id !== selected.id));
  const candidates = route.candidates ?? list.accounts;
  const forecastList = { ...list, accounts: candidates, automatic: list.automatic.filter(a => candidates.some(c => c.id === a.id) && !occupied.has(a.id)) };
  const forecast = open && rotate && !weeklyBudget && canRotate
    ? forecastRotation(forecastList, route, strategy, snapshot?.details) : [];
  const forecastName = (a: ProviderAccountStatus) => {
    if (!route.scope) return accountName(a);
    const model = fixedModel(a) || (agent === a.agent && currentModel) || snapshot?.limitPolicy?.agent_profiles?.find(p => p.agent === a.agent)?.model;
    return [accountName(a), providerName(a.agent), model || t("Default")].join(", ");
  };
  const autoHint = rotate && !weeklyBudget && strategy === "weekly_balance"
    ? t("Start with the most weekly quota left")
    : t("Start with the first available account in list order");
  return <ActionMenu open={open} onOpenChange={setOpen} label={t("Agent for this chat")} side="top"
    align={groups?.length ? "end" : "start"} className={"account-switch-menu" + (groups ? " grouped-menu" : "")} trigger={
    <button className="account-switch-trigger chat-agent" disabled={!snapshot?.trusted} title={t("Agent for this chat") + " — " + accessibleLabel} aria-label={t("Agent for this chat: ") + accessibleLabel}>
      {selected || route.auto ? <ProviderBadge agent={agent} /> : <Icon name="plus" />}<span>{label}</span><Icon name="caret" />
    </button>
  }>
    {groups && snapshot ? <GroupPicker snapshot={snapshot} route={route} busy={busy} onManage={onManage} onGroups={onGroups}
      onPick={onPickAgent} onNotice={onNotice} weeklyBudget={weeklyBudget} /> : <>
    {canRotate && <>
    <MenuItem role="menuitemcheckbox" aria-checked={rotate && !weeklyBudget} className="rotation-option"
      disabled={weeklyBudget || busy} onSelect={(event) => { event.preventDefault(); onRotate(!rotate, strategy); }}>
      <span>{t("Auto-switch accounts")}<small>{weeklyBudget ? t("Weekly budget stays with this account") : rotate
        ? t("Continue in this tab on limit or failure") : t("Stay on this account")}</small></span>
      <span className="rotation-switch" aria-hidden="true" />
    </MenuItem>
    {rotate && !weeklyBudget && list.rotating.length > 1 && <>
      <MenuItem role="menuitemradio" aria-checked={strategy === "in_order"} className="rotation-option"
        disabled={busy} onSelect={(event) => { event.preventDefault(); onRotate(true, "in_order"); }}>
        <span>{t("In order")}<small>{t("Follow the account list and wrap around")}</small></span>
        {strategy === "in_order" && <Icon name="check" />}
      </MenuItem>
      <MenuItem role="menuitemradio" aria-checked={strategy === "weekly_balance"} className="rotation-option"
        disabled={busy} onSelect={(event) => { event.preventDefault(); onRotate(true, "weekly_balance"); }}>
        <span>{t("Balance limits")}<small>{t("Most weekly quota left (%) · ties follow list order").replaceAll(" · ", ", ")}</small></span>
        {strategy === "weekly_balance" && <Icon name="check" />}
      </MenuItem>
    </>}
    <MenuSeparator />
    </>}
    {(forecast.length > 1 || (route.scope && forecast.length > 0)) && <div className="rotation-preview">
      <MenuLabel>{t("Rotation forecast")}</MenuLabel>
      {forecast.map((a, i) => <div key={a.id}>
        <small>{i === 0 ? t("Current account") : t("Next ")}</small>
        <span title={forecastName(a)}>{forecastName(a)}</span>
        {weeklyLeft(a) >= 0 && <b title={t("Weekly limit")}>{Math.round(weeklyLeft(a))}%</b>}
      </div>)}
      <MenuSeparator />
    </div>}
    {list.providers.filter(provider => choices.some(a => a.agent === provider)).map(provider => <div key={provider}>
      {list.providers.length > 1 && <MenuLabel>{providerName(provider)}</MenuLabel>}
      {!groups && list.automatic.filter(a => a.agent === provider).length > 1 && <MenuItem role="menuitemradio" aria-checked={agent === provider && route.auto} disabled={busy}
        aria-label={t("Auto") + " — " + providerName(provider)} title={providerName(provider) + " — " + autoHint}
        onSelect={() => onPickAgent(provider, null)}>
        <ProviderBadge agent={provider} />{t("Auto")}
        {agent === provider && route.auto && <Icon name="check" />}
      </MenuItem>}
      <AccountOptions accounts={choices.filter(account => account.agent === provider)} pinned={pinnedAccountId ?? null}
        busy={busy} checking={checking} occupied={occupied} onPick={onPickAgent} />
    </div>)}
    {!route.locked && list.text.length > 0 && <MenuLabel>{t("New chat")} — {t("Text only")}</MenuLabel>}
    {!route.locked && list.text.map(profile => <MenuItem key={profile.id} disabled={busy}
      onSelect={() => void request({ type: "newModelChat", id: profile.id }).catch(error => onNotice(String(error)))}>
      <Icon name="plus" />{profile.name} — {profile.model}
    </MenuItem>)}
    <MenuSeparator />
    <MenuItem onSelect={onManage}><Icon name="settings" />{t("Connections")}</MenuItem>
    </>}
  </ActionMenu>;
}

/** Stays above the composer until the account works again, unlike a notification. */
export function AccountAlert({ snapshot, onManage }: { snapshot: WorkbenchSnapshot | null; onManage(): void }) {
  const waiting = (snapshot?.providerAccounts ?? []).filter((account) => account.enabled && accountState(account) === "revoked");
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

type AccessTarget = { name: string; detail?: string | null; accountId?: string; modelId?: string; access: ApiAccess };
type ModelEdit = { profile: ModelConnection; remove: boolean; key: string };

function AccountConfirmation({ title, detail, action, danger, busy, error, cancel, confirm }: {
  title: string; detail: string; action: string; danger?: boolean; busy: boolean;
  error: string | null; cancel(): void; confirm(): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return <dialog ref={dialog} className="account-confirmation" role="alertdialog"
    aria-labelledby="account-confirm-title" aria-describedby="account-confirm-detail"
    onCancel={event => { event.preventDefault(); if (!busy) cancel(); }}>
    <div className="account-form">
      <h3 id="account-confirm-title">{title}</h3>
      <p id="account-confirm-detail">{detail}</p>
      {error && <div className="inline-error" role="alert">{error}</div>}
      <div>
        <button type="button" className="secondary-btn" disabled={busy} onClick={cancel}>{t("Cancel")}</button>
        <button type="button" className={danger ? "primary-btn danger" : "primary-btn"} disabled={busy} onClick={confirm}>{action}</button>
      </div>
    </div>
  </dialog>;
}

export function Accounts({ snapshot, close }: { snapshot: WorkbenchSnapshot; close(): void }) {
  const [page, setPage] = useState<"list" | "choose" | "cli" | ConnectionMethod>(() =>
    resourceState(snapshot, "accounts") === "ready" && !snapshot.providerAccounts.length && !snapshot.modelConnections?.length
      ? "choose" : "list");
  const [access, setAccess] = useState<AccessTarget>();
  const [editModel, setEditModel] = useState<ModelEdit>();
  const [reconnect, setReconnect] = useState<ModelConnection>();
  const [replaceApi, setReplaceApi] = useState<ProviderAccountStatus>();
  const methods = [
    ["account", "terminal", t("Installed agent"), t("Sign in with an account")],
    ["cloud", "cloud", t("Cloud provider"), t("API providers ({0})", providerCatalog.length)],
    ["local", "monitor", t("Local model"), "Ollama, LM Studio"],
    ["api", "code", t("Custom API"), [t("API base URL"), t("Model ID"), t("API key")].join(", ")],
  ] as const;
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [agent, setAgent] = useState<AgentKind>("codex");
  const [label, setLabel] = useState("");
  const [auth, setAuth] = useState<"isolated_cli" | "oauth_token">("isolated_cli");
  const resetForm = () => {
    setPage("list"); setLabel(""); setAccess(undefined); setEditModel(undefined);
    setError(null); setReconnect(undefined); setReplaceApi(undefined); setAuth("isolated_cli");
  };
  const copyLabel = t("Copy sign-in link");
  const browserLink = (account: ProviderAccountStatus) => !isJetBrains && account.agent === "codex" && account.installed;
  const copyLink = (accountId: string) => void run({ type: "copyProviderLoginLink", accountId });
  const signInButtons = (account: ProviderAccountStatus) => {
    const accountId = account.id;
    const pending = snapshot.authPendingAccountIds?.includes(accountId);
    const copying = snapshot.loginLinkAccountId === accountId;
    return <span className="account-sign-in">
      {copying
        ? <button className="secondary-btn" disabled={busy} onClick={() => void run({ type: "cancelProviderLoginLink", accountId })}>{t("Cancel")}</button>
        : <button className="primary-btn" disabled={busy || pending} onClick={() => void run({ type: "signInProviderAccount", accountId })}>
            {account.auth_mode === "oauth_token" ? t("Generate setup token") : account.problem ? t("Sign in again") : t("Sign in")}
          </button>}
      {browserLink(account) && <button className="quiet-icon" type="button" title={copyLabel} aria-label={copyLabel}
        disabled={busy || (pending && !copying)} onClick={() => copyLink(accountId)}><Icon name="copy" /></button>}
    </span>;
  };
  const configureApi = (account: ProviderAccountStatus) => { setReplaceApi(account); setPage("api"); };
  const editAccess = (account: ProviderAccountStatus) => setAccess({
    name: account.label, detail: connectionDetail(account), accountId: account.id, access: account.api_access ?? textOnly,
  });
  const start = (account: ProviderAccountStatus) => {
    post({ type: "newSession", agent: account.agent, accountId: account.id }); close();
  };
  const [editing, setEditing] = useState<string | null>(null);
  const [rename, setRename] = useState("");
  const [tokenId, setTokenId] = useState<string | null>(null);
  const [token, setToken] = useState("");
  const [remove, setRemove] = useState<ProviderAccountStatus | null>(null);
  const [credits, setCredits] = useState<ProviderAccountStatus | null>(null);
  const accounts = uniqueAccountChoices(snapshot.providerAccounts);
  const state = resourceState(snapshot, "accounts");
  const models = snapshot.modelConnections ?? [];
  const linked = (account: ProviderAccountStatus) => account.agent === "model_api" &&
    models.some(profile => linkedAccountId(profile.id) === account.id);
  const manual = connectionList(snapshot).text;
  const checking = useLimitsCheck(snapshot.trusted && !!snapshot.limitPolicy);
  const ready = state === "ready" && !!snapshot.limitPolicy;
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
    void run({ type: "addProviderAccount", account: { id, label: label.trim(), agent, enabled: true, use_credits: false, auth_mode: agent === "claude_code" ? auth : "isolated_cli" } }, resetForm);
  };
  const heading = access?.name ?? editModel?.profile.name ?? replaceApi?.label ?? reconnect?.name ??
    (page === "choose" ? t("Add connection") : page === "cli" ? t("Add account") :
      methods.find(([id]) => id === page)?.[2] ?? t("Connections"));
  const list = page === "list" && !access && !editModel;
  const back = () => {
    if (page === "cli") setPage("account");
    else if (!reconnect && !replaceApi && page !== "list" && page !== "choose") setPage("choose");
    else resetForm();
    setError(null);
  };
  const submitAccess = () => {
    if (!access) return;
    if (access.accountId) void run({ type: "setApiAccess", accountId: access.accountId, access: access.access }, resetForm);
    else if (needsAgent(access.access)) void run({ type: "enableModelAccess", id: access.modelId, access: access.access }, resetForm);
    else resetForm();
  };
  return <div className="desktop-accounts connections" data-page={list ? "list" : "edit"}>
    <div className="account-page-heading">
      {!list && <button className="quiet-icon" type="button" disabled={busy} onClick={back} aria-label={t("Back")}><Icon name="back" /></button>}
      <h2>{heading}</h2>
      {list && snapshot.trusted && <>
        {ready && <button className="quiet-icon" title={t("Refresh accounts")} aria-label={t("Refresh accounts")} disabled={busy} onClick={() => void run({ type: "refreshReadiness" })}><Icon name="refresh" /></button>}
        <button className="secondary-btn" disabled={busy} onClick={() => setPage("choose")}><Icon name="plus" />{t("Add connection")}</button>
      </>}
    </div>
    {error && !remove && !credits && <p className="inline-error" role="alert">{error}</p>}
    {!snapshot.trusted ? <p>{t("Trust this workspace to edit chat settings.")}</p> : access ? <>
      {access.detail && <p className="connection-note">{access.detail}</p>}
      <ConnectionAccess disabled={busy} value={access.access} onChange={value => setAccess({ ...access, access: value })} />
      {access.modelId && needsAgent(access.access) && <p className="connection-note">{t("Agent credentials are stored in the system vault.")} {t("Existing conversations stay available.")}</p>}
      <div className="model-buttons">
        <button type="button" className="secondary-btn" disabled={busy} onClick={resetForm}>{t("Cancel")}</button>
        <button type="button" className="primary-btn" disabled={busy} onClick={submitAccess}>{t("Save")}</button>
      </div>
    </> : editModel ? <div className="account-form">
      <p>{editModel.profile.endpoint}</p>
      {editModel.remove ? <p>{t("Remove the connection and its key? Saved chats will remain readable.")}</p> :
        <input type="password" autoComplete="off" placeholder={t("API key")} aria-label={t("API key")} value={editModel.key}
          onChange={e => setEditModel({ ...editModel, key: e.target.value })} />}
      <div>
        <button type="button" className="secondary-btn" disabled={busy} onClick={resetForm}>{t("Cancel")}</button>
        <button type="button" className="primary-btn" disabled={busy || (!editModel.remove && !editModel.key.trim())} onClick={() => void run(
          editModel.remove ? { type: "removeModelConnection", id: editModel.profile.id } :
            { type: "replaceModelKey", id: editModel.profile.id, key: editModel.key }, resetForm
        )}>{editModel.remove ? t("Remove connection") : t("Update API key")}</button>
      </div>
    </div> : page === "choose" ? <div className="connection-rows">
      {methods.map(([id, icon, title, detail]) => <button key={id} type="button" className="connection-row" onClick={() => setPage(id)}>
        <Icon name={icon} /><span><strong>{title}</strong><small>{detail}</small></span><Icon name="down" className="connection-next" />
      </button>)}
    </div> : page === "cli" ? <form className="account-form add-profile" onSubmit={(event) => { event.preventDefault(); if (label.trim()) add(); }}>
      <label>{t("Provider")}
        <ChoiceSelect label={t("Account provider")} value={agent} disabled={busy}
          onChange={(value) => { setAgent(value as AgentKind); setAuth("isolated_cli"); }}
          options={providers.filter(value => accountProviders[value].cli).map(value => ({ value, label: providerName(value) }))} />
      </label>
      {accountProviders[agent].cli && !snapshot.providerAccounts.some(account => account.agent === agent && account.auth_mode === "system") &&
        <button type="button" className="text-btn" disabled={busy}
          onClick={() => void run({ type: "addSystemProviderAccount", agent }, resetForm)}>
          {t("Use existing {0} CLI sign-in", providerName(agent))}
        </button>}
      <label>{t("Account name")}<input autoFocus value={label} disabled={busy} onChange={(event) => setLabel(event.target.value)} placeholder={t("Personal or work")} maxLength={80} /></label>
      {agent === "claude_code" && <label>{t("Authentication")}
        <ChoiceSelect label={t("Account authentication")} value={auth} disabled={busy} onChange={(value) => setAuth(value as typeof auth)}
          options={[{value: "isolated_cli", label: t("Browser sign-in")}, {value: "oauth_token", label: t("Setup token")}]} />
      </label>}
      <p>{t("This profile has its own credentials and provider session history.")}</p>
      <div>
        <button className="secondary-btn" type="button" disabled={busy} onClick={resetForm}>{t("Cancel")}</button>
        <button className="primary-btn" disabled={busy || !label.trim()}>{busy ? t("Adding…") : t("Add account")}</button>
      </div>
    </form> : page !== "list" ? <ModelConnections snapshot={snapshot} close={close} tab={page} accounts={() => setPage("cli")}
      done={resetForm} reconnect={reconnect} replaceApi={replaceApi} /> : <>
    {!ready && <ResourceState state={state === "ready" ? "error" : state} label={t("accounts")} />}
    <div className="account-list" aria-busy={busy}>
      {accounts.map((account, index) => <article className={`account-card ${accountState(account)}`} key={account.id}>
        <div className="account-card-main">
          <ProviderBadge agent={account.agent} />
          <div className="account-identity">
            <strong title={accountName(account)}>{accountName(account)}</strong>
            <small>{account.api_access ? <>
              {account.detail && <><span className="connection-detail" title={connectionDetail(account)}>{connectionDetail(account)}</span>{", "}</>}
              {accessSummary(account.api_access)}
            </> : withPlan(providerName(account.agent), account)}</small>
          </div>
          {["ready", "active"].includes(accountState(account)) && !snapshot.authPendingAccountIds?.includes(account.id)
            ? <span className="state-badge connection-status" data-rotation={account.api_access?.rotation !== false}>
              {account.api_access?.rotation === false ? t("Manual") : t("In rotation")}</span> :
            <span className={`state-badge ${accountState(account)}`}>{snapshot.authPendingAccountIds?.includes(account.id) ? t("Connecting…") : accountStateLabel(account)}</span>}
        </div>
        {account.agent !== "model_api" && <CardLimits account={account} checking={checking} />}
        <div className="account-card-actions">
          {account.agent === "model_api" ? !linked(account) && (!account.authenticated || account.problem) && <button className="secondary-btn" disabled={busy} onClick={() => configureApi(account)}>{t("Settings") + " API"}</button> : !account.installed ? <button className="secondary-btn" onClick={() => post({ type: "openExternal", url: account.agent === "codex" ? "https://developers.openai.com/codex/cli" : "https://code.claude.com/docs/en/setup" })}>{t("Install CLI")}</button> : !account.authenticated || snapshot.loginLinkAccountId === account.id ? signInButtons(account) : account.problem ? <button className="secondary-btn" disabled={busy} onClick={() => void run({ type: "activateProviderAccount", accountId: account.id })}>{t("Try now")}</button> : null}
          <ActionMenu label={t("Manage {0}", accountName(account))} className="account-details-menu" trigger={<button className="quiet-icon" title={t("Manage {0}", accountName(account))} aria-label={t("Manage {0}", account.label || accountName(account))} disabled={busy}><Icon name="more" /></button>}>
            <MenuLabel>{account.label || providerName(account.agent)}</MenuLabel>
            {isAvailable(account) && <MenuItem disabled={busy} onSelect={() => start(account)}><Icon name="plus" />{t("New chat")}</MenuItem>}
            {account.api_access && <MenuItem disabled={busy} onSelect={() => editAccess(account)}><Icon name="shield" />{t("Permissions")}</MenuItem>}
            {account.authenticated && account.api_access?.rotation !== false && <MenuItem disabled={busy || !account.enabled} onSelect={() => void run({ type: "activateProviderAccount", accountId: account.id })}><Icon name="up" />{t("Move to top")}</MenuItem>}
            {account.agent === "model_api" && !linked(account) && <MenuItem disabled={busy} onSelect={() => configureApi(account)}><Icon name="settings" />{t("Settings") + " API"}</MenuItem>}
            {accountProviders[account.agent].cli && <MenuItem disabled={busy || !account.installed || snapshot.authPendingAccountIds?.includes(account.id)} onSelect={() => void run({ type: "signInProviderAccount", accountId: account.id })}><Icon name="agent" />{account.authenticated ? t("Sign in again") : t("Sign in")}</MenuItem>}
            {browserLink(account) && <MenuItem disabled={busy || (snapshot.authPendingAccountIds?.includes(account.id) && snapshot.loginLinkAccountId !== account.id)}
              onSelect={() => copyLink(account.id)}><Icon name="copy" />{copyLabel}</MenuItem>}
            {accountProviders[account.agent].cli && <MenuItem disabled={busy || !account.installed} onSelect={() => void run({ type: "openProviderAccountCli", accountId: account.id })}><Icon name="terminal" />{t("Open terminal")}</MenuItem>}
            {account.auth_mode === "oauth_token" && <MenuItem disabled={busy} onSelect={() => { setTokenId(account.id); setToken(""); }}>{t("Paste setup token")}</MenuItem>}
            <MenuSeparator />
            <MenuItem disabled={busy} onSelect={() => { setEditing(account.id); setRename(account.label); }}>{t("Rename")}</MenuItem>
            <MenuItem disabled={busy || index === 0} onSelect={() => move(index, -1)}><Icon name="up" />{t("Move up")}</MenuItem>
            <MenuItem disabled={busy || index === accounts.length - 1} onSelect={() => move(index, 1)}><Icon name="down" />{t("Move down")}</MenuItem>
            <MenuItem disabled={busy} onSelect={() => update(account.id, { enabled: !account.enabled })}>{account.enabled ? t("Pause") : t("Resume")}</MenuItem>
            {account.agent === "codex" && <MenuItem disabled={busy} onSelect={() => {
              if (account.use_credits) update(account.id, { use_credits: false });
              else { setError(null); setCredits(account); }
            }}>{account.use_credits ? t("Stop using reset credits") : t("Use earned reset credits")}</MenuItem>}
            <MenuSeparator />
            <MenuItem danger disabled={busy} onSelect={() => { setError(null); setRemove(account); }}><Icon name="trash" />{linked(account) ? t("Return to text only") : t("Remove account")}</MenuItem>
          </ActionMenu>
        </div>
        {!account.api_access && account.detail && account.detail !== "Not signed in" && !account.detail.endsWith(" CLI is not installed") &&
          <p className="account-detail">{t(account.detail)}</p>}
      </article>)}
      {manual.map(profile => <article key={profile.id} className="account-card">
        <div className="account-card-main">
          <span className="provider-avatar"><Icon name={profile.location === "local" ? "monitor" : "cloud"} /></span>
          <button type="button" className="account-identity connection-start" title={t("New chat") + " — " + profile.endpoint}
            disabled={busy} onClick={() => void run({ type: "newModelChat", id: profile.id }, close)}>
            <strong title={profile.name}>{profile.name}</strong>
            <small><span className="connection-detail" title={profile.model}>{profile.model}</span> — {t("Text only")}</small>
          </button>
          <span className="state-badge connection-status">{t("Manual")}</span>
        </div>
        <div className="account-card-actions">
          <ActionMenu label={t("Manage {0}", profile.name)} trigger={<button type="button" className="quiet-icon"
            aria-label={t("Manage {0}", profile.name)} disabled={busy}><Icon name="more" /></button>}>
            <MenuLabel>{profile.name}</MenuLabel>
            <MenuItem onSelect={() => void run({ type: "newModelChat", id: profile.id }, close)}><Icon name="plus" />{t("New chat")}</MenuItem>
            {ready && !profile.oauth && profile.protocol !== "vscode" && <MenuItem onSelect={() => setAccess({
              modelId: profile.id, detail: profile.endpoint + " — " + profile.model, name: profile.name, access: textOnly,
            })}><Icon name="shield" />{t("Permissions")}</MenuItem>}
            <MenuItem onSelect={() => {
              if (profile.oauth) { setReconnect(profile); setPage("cloud"); }
              else setEditModel({ profile, key: "", remove: false });
            }}><Icon name="settings" />{profile.oauth ? t("Sign in again") : t("Update API key")}</MenuItem>
            <MenuSeparator />
            <MenuItem danger onSelect={() => setEditModel({ profile, key: "", remove: true })}><Icon name="trash" />{t("Remove connection")}</MenuItem>
          </ActionMenu>
        </div>
      </article>)}
      {ready && accounts.length + manual.length === 0 && <div className="accounts-empty"><Icon name="agent" /><strong>{t("Connect your first account")}</strong></div>}
    </div>
    <p className="connection-note"><Icon name="refresh" />{t("When a limit is reached, the next available account continues the task.")}</p>
    {editing && <form className="account-form" onSubmit={(event) => { event.preventDefault(); if (rename.trim()) update(editing, { label: rename.trim() }, () => setEditing(null)); }}><h3>{t("Rename account")}</h3><input aria-label={t("Account name")} autoFocus value={rename} disabled={busy} onChange={(event) => setRename(event.target.value)} maxLength={128} /><div><button type="button" className="secondary-btn" disabled={busy} onClick={() => setEditing(null)}>{t("Cancel")}</button><button className="primary-btn" disabled={busy || !rename.trim()}>{t("Save name")}</button></div></form>}
    {tokenId && <form className="account-form" onSubmit={(event) => { event.preventDefault(); if (token.trim()) void run({ type: "setProviderAccountToken", accountId: tokenId, token: token.trim() }, () => { setToken(""); setTokenId(null); }); }}><h3>{t("Connect with a setup token")}</h3><p>{t("Generate a token in the provider terminal, then paste it here.")}</p><input aria-label={t("Setup token")} autoFocus type="password" autoComplete="off" value={token} disabled={busy} onChange={(event) => setToken(event.target.value)} /><div><button type="button" className="secondary-btn" disabled={busy} onClick={() => { setToken(""); setTokenId(null); }}>{t("Cancel")}</button><button className="primary-btn" disabled={busy || !token.trim()}>{busy ? t("Connecting…") : t("Store token")}</button></div></form>}
    {remove && <AccountConfirmation busy={busy} error={error} danger
      title={t("Remove") + " " + accountName(remove) + "?"}
      detail={(linked(remove) ? t("Return to text only") : remove.auth_mode === "system"
        ? t("Your shared CLI sign-in will stay signed in.")
        : t("This removes the saved credentials and isolated profile from Infinite AI Workflow.")) + " " + t("Existing conversations stay available.")}
      action={linked(remove) ? t("Return to text only") : t("Remove account")}
      cancel={() => { setError(null); setRemove(null); }}
      confirm={() => void run({ type: "deleteProviderAccount", accountId: remove.id }, () => setRemove(null))} />}
    {credits && <AccountConfirmation busy={busy} error={error}
      title={t("Use earned reset credits?")}
      detail={t("This allows Codex to use optional reset credits for") + " " + accountName(credits) + ". " + t("It is off by default.")}
      action={t("Enable credits")}
      cancel={() => { setError(null); setCredits(null); }}
      confirm={() => update(credits.id, { use_credits: true }, () => setCredits(null))} />}
    </>}
  </div>;
}
