import { groupLabel, groupRules } from "../../src/accountGroups";
import type { GroupMode } from "../../src/accountGroups";
import { sessionBranches } from "./sessionGroups";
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
const identity = (account: ProviderAccountStatus) => account.authenticated && account.email?.trim()
  ? `${account.agent}:${account.email.trim().toLowerCase()}` : `${account.agent}:profile:${account.id}`;

/** Show identities once while preserving their stored profiles and credentials. */
export function uniqueAccountChoices(accounts: ProviderAccountStatus[]) {
  const choices = new Map<string, ProviderAccountStatus>();
  for (const account of accounts) {
    const key = identity(account);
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
export type ChatRoute = { agent: AgentKind; account?: ProviderAccountStatus; auto: boolean; ready: boolean; scope?: string; locked?: string; candidates?: ProviderAccountStatus[] };

class AccountWork extends Map<string, string> {
  counts = new Map<string, number>();
  multiple = new Set<string>();
  serial = new Set<string>();
}

export function occupiedAccounts(snapshot: WorkbenchSnapshot | null, except?: string) {
  const occupied = new AccountWork();
  for (const g of snapshot?.limitPolicy?.account_groups ?? []) {
    const rules = groupRules(g);
    if (rules.multiple) for (const id of g.accounts) {
      occupied.multiple.add(id);
      if (!rules.parallel) occupied.serial.add(id);
    }
  }
  for (const chat of snapshot?.threads ?? []) {
    if (chat.id === except || !chat.provider_account_id || !["running", "awaiting_approval"].includes(chat.status)) continue;
    occupied.counts.set(chat.provider_account_id, (occupied.counts.get(chat.provider_account_id) ?? 0) + 1);
    occupied.set(chat.provider_account_id, [occupied.get(chat.provider_account_id), chat.title].filter(Boolean).join(", "));
  }
  return occupied;
}

export function rankedFree(rows: ProviderAccountStatus[], mode: GroupMode, busy: Map<string, string>) {
  if (mode === "off") return [];
  const work = busy instanceof AccountWork ? busy : undefined;
  const free = rows.filter(a => isAvailable(a) && (!busy.has(a.id) || work?.multiple.has(a.id)));
  const waits = (id: string) => Number(busy.has(id) && !!work?.serial.has(id));
  return free.sort((a,b) => waits(a.id) - waits(b.id) || (work?.counts.get(a.id) ?? 0) - (work?.counts.get(b.id) ?? 0)
    || (mode === "weekly_balance" ? weeklyLeft(b) - weeklyLeft(a) : 0));
}

export function groupCandidates(snapshot: WorkbenchSnapshot, scope: string, rotate = true, busy = occupiedAccounts(snapshot)) {
  const [id, provider] = scope.split("@");
  const groups = snapshot.limitPolicy?.account_groups ?? [];
  const group = groups.find(g => g.id === id);
  const eligible = snapshot.providerAccounts.filter(a => a.enabled && a.api_access?.rotation !== false && (!provider || a.agent === provider));
  if (!group) return id === "auto" ? uniqueAccountChoices(eligible) : [];
  const members = (ids: string[]) => ids.flatMap(key => eligible.filter(a => key === a.id));
  const own = members(group.accounts);
  if (!rotate || group.strategy === "off" || group.reserve === "none" || !own.length || !own.every(a => accountState(a) === "limited")) return own;
  // As in the daemon, another profile for a protected sign-in cannot lend it.
  const protectedIds = new Set(groups.filter(g => g.id === id || !groupRules(g).lend || group.reserve === "free"
    || (group.reserve === "other" && group.reserve_group_id && group.reserve_group_id !== g.id)).flatMap(g => g.accounts));
  const protectedLogins = new Set(eligible.filter(a => protectedIds.has(a.id)).map(identity));
  const nominees: ProviderAccountStatus[] = [];
  const offer = (rows: ProviderAccountStatus[], mode: GroupMode = "weekly_balance") => {
    const next = rankedFree(rows.filter(a => !protectedLogins.has(identity(a))), mode, busy)[0];
    if (next) nominees.push(next);
  };
  if (group.reserve === "free" || group.reserve === "shared") {
    const pin = group.reserve === "free" && group.reserve_account_id;
    const ungrouped = eligible.filter(a => (!pin || a.id === pin) && !groups.some(g => g.accounts.includes(a.id)));
    for (const a of ungrouped) busy.multiple.add(a.id);
    offer(ungrouped, pin ? "in_order" : snapshot.limitPolicy?.ungrouped_strategy);
  }
  if (group.reserve === "other" || group.reserve === "shared") {
    for (const source of groups) {
      if (!groupRules(source).lend || source.id === id || (group.reserve === "other" && group.reserve_group_id && group.reserve_group_id !== source.id)) continue;
      offer(members(source.accounts), source.strategy);
    }
  }
  return nominees.length ? nominees : own;
}

export function groupWaitMessage(snapshot: WorkbenchSnapshot | null, thread?: AgentThread | null) {
  if (thread?.status === "waiting_for_limit" && thread.handoff_state === "waiting_for_account_queue") {
    const account = snapshot?.providerAccounts.find(a => a.id === thread.pinned_account_id);
    return [groupLabel("queuedAccount"), account?.label || account?.email].filter(Boolean).join(" · ");
  }
  if (!snapshot || thread?.status !== "waiting_for_limit" || !thread.rotate_accounts ||
      !["waiting_for_account", "waiting_for_pool"].includes(thread.handoff_state ?? "")) return;
  const [id, provider] = thread.account_route?.split("@") ?? [];
  const groups = snapshot.limitPolicy?.account_groups ?? [];
  const group = groups.find(g => g.id === id);
  if (!group || group.strategy === "off" || group.reserve !== "other" || !group.reserve_group_id) return;
  const source = groups.find(g => g.id === group.reserve_group_id && groupRules(g).lend);
  if (!source || groupRules(source).multiple || source.strategy === "off") return;
  const matches = snapshot.providerAccounts.filter(a => a.enabled && a.api_access?.rotation !== false && (!provider || provider === a.agent));
  const own = matches.filter(a => group.accounts.includes(a.id));
  const other = matches.filter(a => source.accounts.includes(a.id) && isAvailable(a));
  const work = occupiedAccounts(snapshot);
  if (own.length && own.every(a => accountState(a) === "limited") && other.length && other.every(a => work.has(a.id))) {
    return groupLabel("waitingGroup").replace("{0}", () => source.name);
  }
}

export function scopedRoute(snapshot: WorkbenchSnapshot | null, thread: AgentThread | null, pickedAgent: AgentKind | undefined,
  pickedId: string | null | undefined, requested: string | undefined, strategy: RotationStrategy, rotate = true): ChatRoute {
  const list = connectionList(snapshot);
  const legacy = chatRoute(snapshot, list, thread, pickedAgent, pickedId);
  if (!snapshot?.limitPolicy?.account_groups) return legacy;
  const branch = thread && sessionBranches(snapshot.threads).get(thread.id);
  const locked = branch && snapshot.sessionGroups?.find(g => g.threadIds.some(id => [branch.head, ...branch.earlier].some(part => part.id === id)))?.accountGroupId;
  const saved = requested ?? thread?.account_route;
  const scope = locked && saved?.split("@")[0] !== locked ? locked : saved ??
    (!thread && !snapshot.initialAgent && !snapshot.initialAccountId && pickedId === undefined && list.rotating.length ? "auto" : "");
  if (!scope) return legacy;
  const mode = snapshot.limitPolicy.account_groups.find(g => g.id === scope.split("@")[0])?.strategy
    ?? (scope.split("@")[0] === "auto" ? snapshot.limitPolicy.ungrouped_strategy : undefined);
  const busy = occupiedAccounts(snapshot, thread?.id);
  const candidates = groupCandidates(snapshot, scope, rotate, busy);
  const pin = pickedId === undefined ? thread?.pinned_account_id : pickedId;
  const available = rankedFree(candidates, !rotate || mode === "off" ? "in_order" : mode ?? strategy, busy);
  const pinned = candidates.find(a => a.id === pin);
  const active = thread?.status === "running" || thread?.status === "awaiting_approval";
  // The account running this turn can be outside the pool for the next turn after a reset.
  const assignedId = active ? thread.provider_account_id
    : thread?.handoff_state === "waiting_for_account_queue" ? thread.pinned_account_id : undefined;
  const assigned = assignedId && pickedId === undefined && scope === thread?.account_route
    ? snapshot.providerAccounts.find(a => a.id === assignedId) : undefined;
  const preferred = available.find(a => a.id === pin && busy.counts.get(a.id) === busy.counts.get(available[0].id)
    && (!busy.has(a.id) || busy.serial.has(a.id) === busy.serial.has(available[0].id)));
  const account = assigned ?? ((!rotate || active) && pinned ? pinned : preferred ?? available[0]) ?? pinned
    ?? candidates.find(a => isAvailable(a) || accountState(a) === "limited") ?? candidates[0];
  return { scope, locked: locked || undefined, agent: account?.agent ?? legacy.agent, account, candidates,
    auto: scope.split("@")[0] === "auto" && list.rotating.length > 1 && (!thread?.provider_account_id || pickedId === null),
    ready: !!account && (isAvailable(account) || accountState(account) === "limited") };
}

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
