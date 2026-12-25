import { linkedAccountId } from "../../src/modelChat";
import type { AgentKind, AgentThread, ProviderAccountStatus, RotationStrategy, WorkbenchSnapshot } from "./types";
import { limitedUntil } from "./usageData";

export function accountState(account: ProviderAccountStatus, now = Date.now()) {
  if (!account.installed) return "missing";
  if (!account.enabled) return "paused";
  if (account.problem?.kind === "sign_in") return "revoked";
  if (!account.authenticated) return "signed-out";
  if (account.problem) return "blocked";
  if (limitedUntil(account, now) != null) return "limited";
  return account.active ? "active" : "ready";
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

export function isAvailable(account: ProviderAccountStatus, now = Date.now()) {
  const state = accountState(account, now);
  return state === "ready" || state === "active";
}

export function fixedModel(account: ProviderAccountStatus) {
  return account.agent === "model_api" && account.authenticated && !account.problem
    ? account.detail?.split(" · ").slice(1).join(" · ") || account.detail || "" : "";
}

// Saved profiles, never CLI detection results or catalog entries, own visibility.
// A linked text profile remains in storage even while its agent is paused.
export function connectionList(snapshot: WorkbenchSnapshot | null, now = Date.now()) {
  const saved = snapshot?.providerAccounts ?? [];
  const text = (snapshot?.modelConnections ?? []).filter(profile =>
    !saved.some(a => a.agent === "model_api" && a.id === linkedAccountId(profile.id)));
  const accounts = uniqueAccountChoices(saved.filter(a => a.enabled));
  const providers = [...new Set(accounts.map(a => a.agent))];
  const rotating = accounts.filter(a => a.api_access?.rotation !== false);
  const automatic = rotating.filter(a => isAvailable(a, now));
  return { accounts, providers, rotating, automatic, text };
}

type Connections = ReturnType<typeof connectionList>;
export type ChatRoute = { agent: AgentKind; account?: ProviderAccountStatus; auto: boolean; ready: boolean };

export function chatRoute(snapshot: WorkbenchSnapshot | null, list: Connections, thread: AgentThread | null,
  pickedAgent?: AgentKind, pickedId?: string | null): ChatRoute {
  const id = pickedId !== undefined ? pickedId : thread
    ? thread.pinned_account_id ?? thread.provider_account_id : snapshot?.initialAccountId;
  const preferred = pickedAgent ?? (thread?.pinned_account_id ? thread.preferred_agent : undefined)
    ?? thread?.active_agent ?? thread?.preferred_agent ?? snapshot?.initialAgent ?? snapshot?.defaults.agent ?? "codex";
  if (id) {
    // Match the exact pin even when two stored profiles share the same email.
    const account = snapshot?.providerAccounts.find(a => a.enabled && a.id === id);
    return { agent: account?.agent ?? preferred, account, auto: false, ready: !!account && isAvailable(account) };
  }
  const fresh = !thread && pickedId === undefined && !snapshot?.initialAgent;
  const agent = fresh && !list.automatic.some(a => a.agent === preferred)
    ? list.automatic[0]?.agent ?? list.providers[0] ?? preferred : preferred;
  const group = list.automatic.filter(a => a.agent === agent);
  const account = group.length === 1 ? group[0] : undefined;
  return { agent, account, auto: group.length > 1, ready: group.length > 0 };
}

export function weeklyLeft(account: ProviderAccountStatus) {
  const usage = account.usage;
  const week = usage?.weekly && (usage.weekly.minutes == null || usage.weekly.minutes === 10080)
    ? usage.weekly : usage?.five_hour?.minutes === 10080 ? usage.five_hour : null;
  return week && week.used_percent >= 0 && week.used_percent <= 100 ? 100 - week.used_percent : -1;
}

// Mirror the service's circular tie break. Live refreshes and cooldowns can
// change this estimate, which is intentionally never sent as a pin.
export function forecastRotation(list: Connections, route: ChatRoute, strategy: RotationStrategy,
  events: WorkbenchSnapshot["details"] = null) {
  const ranked = (accounts: ProviderAccountStatus[]) => strategy === "weekly_balance"
    ? accounts.sort((a, b) => weeklyLeft(b) - weeklyLeft(a)) : accounts;
  const current = route.account ?? (route.auto ? ranked(list.automatic.filter(a => a.agent === route.agent))[0] : undefined);
  if (!current) return [];
  const offset = list.accounts.findIndex(a => a.id === current.id) + 1;
  const tools = new Set<string>();
  for (const event of events?.events ?? []) {
    if (event.kind === "user_message") tools.clear();
    if (event.kind === "file_changed") tools.add("edit_file");
    if (event.kind === "tool_use" && event.text) tools.add(event.text.toLowerCase());
  }
  const files = [...tools].some(name => /^(read|write|edit|multiedit|glob|grep|apply_patch|read_file|edit_file|list_files|list_directory|search_files)$/.test(name));
  const commands = [...tools].some(name => /^(command|bash|powershell|run_command|exec_command|shell)$/.test(name));
  const candidates = [...list.accounts.slice(offset), ...list.accounts.slice(0, offset)].filter(a =>
    a.id !== current.id && list.automatic.includes(a) && (a.agent !== "model_api" ||
      ((!files || a.api_access?.files) && (!commands || a.api_access?.commands))));
  return [current, ...ranked(candidates).slice(0, 2)];
}
