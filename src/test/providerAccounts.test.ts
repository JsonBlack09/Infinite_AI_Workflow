import assert from "node:assert/strict";
import test from "node:test";
import { accountRefusalText, newAccountRefusal, stoppedChat, stoppedChatText, signInBadge } from "../node/accountNotices";
import type { AppEvent, ProviderAccountStatus } from "../node/types";
import { bundle, fakeView } from "./support";

const account: ProviderAccountStatus = {
  id: "codex-work", label: "Work", agent: "codex", enabled: true, use_credits: false, auth_mode: "isolated_cli",
  email: "work@example.test", plan: "plus", installed: true, authenticated: true, active: true, availability: "available", reset_at: null, detail: null,
};
const revoked: ProviderAccountStatus = { ...account, authenticated: false, active: false, problem: { kind: "sign_in", message: "revoked", since: "2026-12-22T00:00:00Z" } };
const blocked: ProviderAccountStatus = { ...account, active: false, availability: "limited", problem: { kind: "blocked", message: "not served", since: "2026-12-22T00:00:00Z" } };

const rejected = (patch: Record<string, unknown> = {}): AppEvent => ({
  type: "activity",
  data: {
    id: "a1", project_id: null, task_id: null, kind: "provider_account.rejected", ts: "2026-12-22T00:00:05Z",
    payload: { thread_id: "chat", account_id: account.id, name: account.email, agent: "codex", reason: "sign_in", message: "Your refresh token was revoked.", outdated: false, notify: true, next: { account_id: "b", name: "next@example.test", agent: "codex" }, ...patch },
  },
});

test("a refused account is announced once, with what happens to the chat", () => {
  const text = (patch?: Record<string, unknown>, title?: string) => accountRefusalText(newAccountRefusal(rejected(patch))!, title);
  assert.equal(text({}, "Fix the bug"), "The Codex sign-in of work@example.test was revoked. “Fix the bug” continues with next@example.test.");
  assert.equal(text({ next: null }), "The Codex sign-in of work@example.test was revoked. The chat waits until you sign in again.");
  const idle = { next: null, thread_id: null };
  assert.equal(text(idle), "The Codex sign-in of work@example.test was revoked. Sign in again to use the account.");
  assert.equal(text({ ...idle, reason: "blocked", message: "Not served." }), "Codex refused work@example.test: Not served. Infinite AI Workflow uses other accounts for now.");
  assert.equal(
    text({ agent: "claude_code", reason: "blocked", message: "This organization can't receive replies\n from Claude right now", next: { name: "next@example.test", agent: "codex" } }),
    "Claude Code refused work@example.test: This organization can't receive replies from Claude right now. The chat continues in Codex with next@example.test.",
  );
  assert.ok(text({ reason: "blocked", message: "x".repeat(5000) }).length < 400);
  assert.equal(newAccountRefusal(rejected({ notify: false })), null);
  assert.equal(newAccountRefusal({ type: "activity", data: { kind: "thread.updated", payload: null } }), null);
});

test("a chat that does not go on by itself is announced with the reason", () => {
  const failed = (payload: Record<string, unknown>): AppEvent => ({ type: "activity", data: { kind: "scheduler.thread_start_failed", payload: { thread_id: "chat", error: "The file is locked", ...payload } } });
  assert.deepEqual(stoppedChat(failed({ retryable: false })), { threadId: "chat", reason: "The file is locked" });
  assert.equal(stoppedChat(failed({ retryable: true })), null);
  assert.equal(stoppedChat({ type: "activity", data: { kind: "thread.run_failed", payload: { thread_id: "chat", error: "No such model" } } })!.reason, "No such model");
  assert.equal(stoppedChat({ type: "activity", data: { kind: "thread.updated", payload: null } }), null);
  assert.equal(stoppedChatText("The file is locked", "Fix the bug"), "“Fix the bug” has stopped and waits for you. The file is locked.");
});

test("the icon counts the accounts that wait for the user", () => {
  assert.equal(signInBadge([account, blocked, { ...revoked, enabled: false }]), undefined);
  assert.deepEqual(signInBadge([account, revoked]), { value: 1, tooltip: "work@example.test needs a new sign-in" });
  assert.equal(signInBadge([revoked, revoked])!.tooltip, "2 accounts need a new sign-in");
});

test("a refused account does not look signed out or limited", async () => {
  const { accountState, accountStateLabel, uniqueAccountChoices } = await bundle("webview/src/accounts.tsx");
  assert.equal(accountState(revoked), "revoked");
  assert.equal(accountStateLabel(revoked), "Sign-in revoked");
  assert.equal(accountState(blocked), "blocked");
  assert.equal(accountState({ ...revoked, enabled: false }), "paused");
  assert.deepEqual(uniqueAccountChoices([revoked, { ...account, id: "again" }]).map((item: any) => item.id), ["codex-work", "again"]);
});

test("every row of the account list tells what is left of the limits", async () => {
  const { AccountSummary } = await bundle("webview/src/accounts.tsx");
  const later = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
  const usage = { five_hour: { used_percent: 29, reset_at: later(60), minutes: 300 }, weekly: { used_percent: 98, reset_at: later(3000), minutes: 10080 }, checked_at: later(-1) };
  const text = (node: any): string =>
    node == null || typeof node === "boolean" ? "" : Array.isArray(node) ? node.map(text).join("") : typeof node === "object" ? text(node.props.children) : String(node);
  const row = (patch: Partial<ProviderAccountStatus>, checking = false) =>
    [AccountSummary({ account: { ...account, active: false, ...patch }, checking }).props.children].flat().map(text).filter(Boolean);
  assert.deepEqual(row({ usage }), ["Ready, Plus", "5h 71%,week 2% left"]);
  assert.deepEqual(row({ usage: { ...usage, five_hour: null } }), ["Ready, Plus", "week 2% left"]);
  assert.match(row({ usage, availability: "limited", reset_at: later(60) })[0], /^Limited until .+, Plus$/);
  assert.deepEqual(row({ usage, availability: "limited", reset_at: null })[0], "At usage limit, Plus");
  assert.deepEqual(row({ usage: null }), ["Ready, Plus", "limits unknown"]);
  assert.deepEqual(row({ usage: null }, true), ["Ready, Plus", "checking limits…"]);
  assert.deepEqual(row({ usage: null, agent: "claude_code" }, true), ["Ready, Plus", "limits unknown"], "an idle Claude account is not asked");
  assert.deepEqual(row({ ...revoked, usage }), ["Sign-in revoked, Plus"]);
});

test("the limits shown for a provider are those of the account in use", async () => {
  const { currentUsage } = await bundle("webview/src/accounts.tsx");
  const own = { five_hour: null, weekly: { used_percent: 1, reset_at: null } }, other = { five_hour: null, weekly: { used_percent: 2, reset_at: null } };
  const agents = [{ kind: "codex", usage: other }];
  assert.equal(currentUsage({ providerAccounts: [{ ...account, active: false, usage: other }, { ...account, id: "b", usage: own }], agents }, "codex"), own);
  assert.equal(currentUsage({ providerAccounts: [account], agents }, "codex"), null, "nothing is known about it yet");
  assert.equal(currentUsage({ providerAccounts: [], agents }, "codex"), other);
  assert.equal(currentUsage(null, "codex"), null);
});

test("sidebar meters show the selected account's remaining quota and flag low limits", async () => {
  const { sidebarAccount } = await bundle("webview/src/navigation.tsx");
  const { usageWindows } = await bundle("webview/src/usageData.ts");
  const { UsageMeter } = await bundle("webview/src/usage.tsx");
  const selected = { ...account, id: "selected", active: false, email: "selected@example.test", usage: {
    five_hour: { used_percent: 28, reset_at: null }, weekly: { used_percent: 95, reset_at: null },
  } };
  const snapshot = {
    defaults: { agent: "codex" }, threads: [{ id: "chat", provider_account_id: selected.id }],
    providerAccounts: [account, selected],
  };
  const current = sidebarAccount(snapshot, "chat");
  assert.equal(current.email, selected.email);
  const meters = usageWindows(current.usage).map((limit: any) => {
    const meter = UsageMeter({ limit }).props.children.find((child: any) => child.props.role === "meter").props;
    return [meter["aria-label"], meter["aria-valuenow"], meter.children.props.style.width, meter.className];
  });
  assert.deepEqual(meters, [
    ["5-hour limit remaining", 72, "72%", "usage-meter"],
    ["Weekly limit remaining", 5, "5%", "usage-meter low"],
  ]);
  assert.deepEqual(usageWindows(sidebarAccount(snapshot, null).usage), []);
});

const measuredAt = Date.parse("2026-12-22T10:00:00Z");
const inHours = (hours: number) => new Date(measuredAt + hours * 3600000).toISOString();
const measured = (id: string, short: number, week: number, reset: number | null = null) => ({
  ...account, id, email: id + "@example.test", usage: {
    checked_at: inHours(0),
    five_hour: { used_percent: short, percent_per_hour: 50, reset_at: reset == null ? null : inHours(reset) },
    weekly: { used_percent: week, percent_per_hour: 10, reset_at: inHours(120) },
  },
});

test("runtime uses the binding quota, respects rotation and counts each eligible sign-in once", async () => {
  const { estimateRuntime, formatRuntime } = await bundle("webview/src/runtimeEstimate.ts");
  const a = measured("a", 50, 95), b = measured("b", 25, 10);
  const all = [b, a, { ...b, id: "copy", email: b.email.toUpperCase() },
    { ...measured("c", 1, 1), agent: "claude_code" }, { ...measured("d", 0, 0), enabled: false },
    { ...measured("e", 0, 0), authenticated: false }, blocked, revoked];
  assert.equal(estimateRuntime(all, a, false, "in_order", measuredAt).hours, 0.5);
  const result = estimateRuntime(all, a, true, "weekly_balance", measuredAt);
  assert.equal(result.count, 2);
  assert.equal(result.hours, 2);
  assert.equal(result.currentHours, 0.5);
  assert.equal(formatRuntime(result.hours), "≈ 2h");
  assert.equal(formatRuntime(1.5), "≈ 1h 30m");
  assert.equal(formatRuntime(0.5), "≈ 30m");
});

test("runtime counts a reset while another account works", async () => {
  const { estimateRuntime } = await bundle("webview/src/runtimeEstimate.ts");
  const a = measured("a", 75, 0, 1);
  const b = measured("b", 50, 0);
  const run = (second: typeof b) => estimateRuntime([a, second], a, true, "in_order", measuredAt);
  assert.equal(run(b).hours, 3.5);
  assert.equal(run(measured("b", 90, 0)).hours, 0.7);
  const single = measured("c", 75, 80, 0.25);
  assert.equal(estimateRuntime([single], single, false, "in_order", measuredAt).hours, 2);
  assert.equal(estimateRuntime([a], a, false, "in_order", measuredAt).hours, 0.5);
});

test("the first pause and the next stretch use the remaining quota of every account", async () => {
  const { estimateRuntime } = await bundle("webview/src/runtimeEstimate.ts");
  const a = measured("a", 0, 0, 5);
  const b: ProviderAccountStatus = { ...measured("b", 100, 0, 5), availability: "limited", reset_at: inHours(5) };
  const { DEFAULT_ROTATION_STRATEGY } = await bundle("webview/src/accounts.tsx");
  const timeline = (accounts: ProviderAccountStatus[], rotate = true, strategy = DEFAULT_ROTATION_STRATEGY) => {
    const r = estimateRuntime(accounts, accounts[0], rotate, strategy, measuredAt);
    return [r.hours, r.pauseHours, r.nextHours];
  };
  assert.deepEqual(timeline([a, b]), [2, 3, 4]);
  assert.deepEqual(timeline([a, b], false), [2, 3, 2]);
  // With three accounts the short windows refill in time. Weekly quota binds.
  const three = [a, b, measured("c", 50, 0, 5)];
  assert.deepEqual(timeline(three), [3, 2, 27]);
  // In list order, A hits the weekly cap before B or C refills again.
  assert.deepEqual(timeline(three, true, "in_order"), [3, 2, 24]);
  assert.deepEqual(timeline([b]), [0, 5, 2]);
  assert.deepEqual(timeline([measured("a", 0, 70, 5)]), [2, 3, 1]);
  assert.deepEqual(timeline([measured("a", 100, 100, 2)]), [0, 120, 2]);
  assert.deepEqual(timeline([measured("a", 50, 0)]), [1, null, null]);
});

test("the switcher groups exhausted accounts by next usable time and releases them on reset", async () => {
  const { groupAccountChoices } = await bundle("webview/src/accounts.tsx");
  const active = measured("active", 10, 10, 2);
  const short = measured("short", 100, 60, 2);
  const week = measured("week", 100, 100, 1);
  const limited = { ...measured("limited", 99, 60), availability: "limited", reset_at: inHours(3) };
  const unknown = { ...limited, id: "unknown", reset_at: null };
  const all = [unknown, week, active, limited, short, revoked, blocked];
  const { ready, limited: waiting } = groupAccountChoices(all, measuredAt);
  assert.deepEqual(ready, [active]);
  assert.deepEqual(waiting.map((item: any) => item.account.id), ["short", "limited", "week", "unknown"]);
  assert.equal(waiting[0].reset, Date.parse(inHours(2)));
  assert.deepEqual(groupAccountChoices(all, Date.parse(inHours(3))).ready, [active, limited, short]);
});

test("rotation counts ready sign-ins across providers independently of forecast samples", async () => {
  const { rotationCounts } = await bundle("webview/src/accounts.tsx");
  const other = { ...account, id: "other", agent: "claude_code" };
  const reset = measured("waiting", 100, 30, 2);
  const accounts = [account, other, reset, { ...account, id: "alias", email: "WORK@example.test" },
    { ...measured("paused", 10, 10), enabled: false },
    { ...measured("missing", 10, 10), installed: false },
    { ...revoked, id: "revoked", email: null }, { ...blocked, id: "blocked", email: null }];
  assert.deepEqual(rotationCounts(accounts, measuredAt), { ready: 2, total: 3 });
  assert.deepEqual(rotationCounts(accounts, Date.parse(inHours(2))), { ready: 3, total: 3 });
  assert.deepEqual(rotationCounts([reset], measuredAt), { ready: 0, total: 1 });
  assert.deepEqual(rotationCounts([], measuredAt), { ready: 0, total: 0 });
});

test("runtime never infers active consumption from a single wall-clock reading", async () => {
  const { estimateRuntime, formatRuntime } = await bundle("webview/src/runtimeEstimate.ts");
  const forecast = (a: any) => estimateRuntime([a], a, false, "in_order", measuredAt);
  assert.equal(forecast(account), null);
  const single = { ...account, usage: { checked_at: inHours(0), five_hour: { used_percent: 25, reset_at: inHours(4) } } };
  assert.equal(forecast(single), null, "time since reset may be entirely idle");
  assert.equal(forecast(measured("a", 100, 0)).hours, 0);
  single.usage.five_hour.reset_at = inHours(-1);
  assert.equal(forecast(single), null);
  const light = measured("light", 5, 1, 4);
  light.usage.five_hour.percent_per_hour = 1;
  light.usage.weekly.percent_per_hour = 0.1;
  assert.equal(formatRuntime(forecast(light).hours), "168h+");
});

const fit = (rate: number, patch: Record<string, unknown> = {}) => ({
  model: "m", reasoning: "high", mixed: false, active_seconds: 7200, points_used: 40,
  measured_at: measuredAt / 1000, started_at: measuredAt / 1000 - 7200,
  percent_per_hour: rate, ratios: [0.8, 1.2, 0.9, 1.1, 0.95, 1.05, 0.9, 1.1], correction: 1,
  ...patch,
});
function sampled(id: string, short: number, patch = {}) {
  const a = measured(id, short, 10, 5);
  return { ...a, usage: { ...a.usage,
    five_hour: { ...a.usage.five_hour, forecasts: [fit(40, patch), fit(20, { reasoning: "low" })] },
    weekly: { ...a.usage.weekly, forecasts: [fit(4, patch), fit(2, { reasoning: "low" })] },
  }};
}

test("runtime scales each model once and moves parallel chats together at the limit", async () => {
  const { runtimeForecast } = await bundle("webview/src/runtimeEstimate.ts");
  const { runtimeWorkload } = await bundle("webview/src/runtimeRates.ts");
  const a = sampled("a", 60), b = sampled("b", 20);
  const chat = { status: "running", active_agent: "codex", provider_account_id: "a", model: "m", reasoning: "high" };
  const waiting = [{ ...chat, needs_answer: true }, { ...chat, needs_approval: true },
    { ...chat, status: "queued" }, { ...chat, active_agent: "claude_code" }, { ...chat, local_provider: "ollama" }];
  const run = (threads: any[], rotate = true) => {
    const workload = runtimeWorkload([...threads, ...waiting], chat, a, rotate);
    assert.equal(workload.active, threads.length);
    return runtimeForecast([a, b], a, rotate, "in_order", measuredAt, workload);
  };
  assert.equal(run([]).estimate.hours, 3);
  assert.equal(run([chat]).estimate.hours, 3);
  assert.equal(run([chat, chat]).estimate.hours, 1.5);
  assert.equal(run([chat, chat], false).estimate.hours, 0.5);
  const distributed = run([chat, { ...chat, provider_account_id: "b" }]);
  assert.equal(distributed.estimate.currentHours, 1);
  assert.equal(distributed.estimate.hours, 1.5);
  const changed = run([chat, { ...chat, reasoning: "low" }]);
  assert.equal(changed.estimate.hours, 2);
  assert.equal(changed.consumption[0].value, 60);
  const unknown = run([{ ...chat, model: "different" }]);
  assert.equal(unknown.provisional, true);
  assert.equal(unknown.level, 1);
  assert.equal(unknown.range, null);
});

test("confidence requires both active time and quota movement, then confirmed accuracy", async () => {
  const { confidence } = await bundle("webview/src/runtimeRates.ts");
  const level = (seconds: number, points: number, ratios: number[] = []) =>
    confidence(fit(25, { active_seconds: seconds, points_used: points, ratios }), measuredAt);
  assert.equal(level(599, 10), 0);
  assert.equal(level(600, 1), 1);
  assert.equal(level(1800, 4), 1);
  assert.equal(level(900, 5), 2);
  assert.equal(level(1800, 10), 3);
  assert.equal(level(3600, 15, [1, 1]), 3);
  assert.equal(level(3600, 15, [0.5, 2, 0.6, 1.2]), 2);
  assert.equal(level(3600, 15, [1, 0.97, 1.05, 1.08]), 4);
});

test("a missing weekly rate cannot justify a week of guaranteed runtime", async () => {
  const { runtimeForecast } = await bundle("webview/src/runtimeEstimate.ts");
  const a = sampled("a", 0);
  a.usage.weekly.forecasts = [];
  a.usage.five_hour.forecasts = [fit(10)];
  const run = () => runtimeForecast([a], a, false, "in_order", measuredAt);
  assert.equal(run().estimate, null);
  assert.equal(run().consumption[0].value, 10, "keep the useful measurement");
  a.usage.five_hour.forecasts = [fit(50)];
  assert.equal(run().estimate.hours, 2, "short window binds before reset");
  assert.equal(run().level, 1);
  assert.equal(run().range, null);
});

test("runtime replays enough past forecast errors and recomputes when a new account joins", async () => {
  const { runtimeForecast } = await bundle("webview/src/runtimeEstimate.ts");
  const a = sampled("a", 60);
  const run = (accounts: any[]) => runtimeForecast(accounts, accounts[0], true, "in_order", measuredAt,
    { active: 1, chats: [{ account: "a", model: "m", reasoning: "high" }] });
  const initial = run([a]);
  assert.equal(initial.level, 4);
  assert.equal(initial.estimate.hours, 1);
  assert.ok(initial.range.low < 1 && initial.range.high > 1);
  assert.deepEqual(run([a]).range, initial.range, "rendering twice should not change the range");
  assert.equal(run([sampled("a", 60, { ratios: [1, 1.1, 1.2] })]).range, null);
  const fresh = { ...account, id: "fresh", email: "fresh@example.com", usage: {
    checked_at: inHours(0), five_hour: { used_percent: 0, reset_at: null }, weekly: { used_percent: 0, reset_at: null },
  } };
  const added = run([a, fresh]);
  assert.equal(added.estimate.hours, 3.5);
  assert.equal(added.level, 2, "transfer across accounts limits confidence");
  assert.ok(added.range.low > initial.range.high);
  assert.equal(run([a, { ...fresh, plan: "other" }]).range, null);
  const stale = sampled("a", 60, { measured_at: measuredAt / 1000 - 15 * 86400 });
  stale.usage.five_hour.forecasts.pop();
  stale.usage.weekly.forecasts.pop();
  assert.equal(run([stale]).estimate, null);
});

test("the chat tells why it changed its account and what it waits for", async () => {
  const { buildTranscriptItems } = await bundle("webview/src/transcript.ts");
  const user = { id: "u", thread_id: "chat", turn_id: "t", role: "user", kind: "user_message", text: "Go on", client_message_id: null, data: {}, ts: "2026-12-22T00:00:00Z" };
  const rows = (activities: any[], patch: any = {}) =>
    buildTranscriptItems({ thread: { id: "chat", status: "running", preferred_agent: "codex", fallback_agent: null, limit_reset_at: null, ...patch.thread }, events: patch.events ?? [user], activities, queued: [], cloudRuns: [] });
  const texts = (items: any[]) => items.filter((item) => item.type === "transition").map((item) => item.text);
  const switched = (payload: any, ts = "2026-12-22T00:00:05Z") => ({ id: `s${ts}`, kind: "thread.account_switched", ts, payload: { from_agent: "codex", to_agent: "codex", from_name: "work@example.test", to_name: "next@example.test", reason: "limit", ...payload } });

  assert.deepEqual(texts(rows([switched({})])), ["work@example.test reached its usage limit, continuing with next@example.test"]);
  const balanced = rows([switched({ reason: "network", rotation_strategy: "weekly_balance", weekly_remaining: 76.8 })]);
  assert.deepEqual(texts(balanced), ["work@example.test was unavailable, continuing with next@example.test"]);
  assert.equal(balanced.find((item: any) => item.type === "transition").detail, "Balance limits · 77% of weekly quota left");
  assert.deepEqual(texts(rows([switched({ reason: "sign_in", to_agent: "claude_code" })])), ["work@example.test needs a new sign-in, continuing in Claude with next@example.test"]);
  // The limit and the switch it caused are one piece of news.
  const limited = { id: "l", kind: "thread.agent_limited", ts: "2026-12-22T00:00:04Z", payload: { agent: "codex" } };
  assert.equal(texts(rows([limited, switched({})])).length, 1);
  // Older switch events can omit both account labels and the reason.
  assert.deepEqual(texts(rows([switched({ from_name: undefined, to_name: undefined, reason: undefined })])), ["The Codex account reached its usage limit, continuing with another account"]);

  const refusal = rejected({ next: null }).data;
  assert.deepEqual(texts(rows([refusal])), ["work@example.test needs a new sign-in, waiting for it"]);
  assert.deepEqual(texts(rows([rejected().data])), [], "the switch already says it");
  assert.deepEqual(texts(rows([rejected({ next: null, outdated: true }).data])), []);

  // A switch before the run is older than the message that asked for it.
  const early = switched({ from_name: null, reason: "sign_in" }, "2026-12-21T23:59:59Z");
  assert.deepEqual(rows([early]).map((item: any) => item.type), ["event", "transition"]);
  assert.deepEqual(texts(rows([early])), ["No Codex account is ready, continuing with next@example.test"]);

  // An old limit is only repeated while the chat still waits for it.
  const limit = { ...user, id: "limit", role: "system", kind: "usage_limit" };
  assert.deepEqual(texts(rows([], { events: [user, limit] })), []);
  assert.deepEqual(texts(rows([], { events: [user, limit], thread: { fallback_agent: "codex" } })), []);
  assert.deepEqual(texts(rows([], { events: [user, limit], thread: { status: "waiting_for_limit" } })), ["Codex rate-limited, waiting for the reset"]);
});

const HOST_STUB = `
  class EventEmitter {
    listeners = []; event = (fn) => { this.listeners.push(fn); return { dispose() {} }; };
    fire(value) { for (const fn of this.listeners) fn(value); } dispose() {}
  }
  const calls = [], listener = () => ({ dispose() {} });
  module.exports = {
    EventEmitter, calls, env: {},
    extensions: { getExtension: () => undefined },
    workspace: { isTrusted: true, getConfiguration: () => ({ get: (_, fallback) => fallback, inspect: () => undefined }), onDidGrantWorkspaceTrust: listener, onDidChangeWorkspaceFolders: listener, onDidChangeConfiguration: listener },
    window: { onDidChangeWindowState: listener, showWarningMessage: async (...args) => { calls.push(args); return globalThis.nextAnswer; } },
  };
`;

test("permission changes address only the open turn and wait for provider confirmation", async () => {
  const { WorkbenchController } = await bundle("src/node/workbenchController.ts", HOST_STUB);
  const calls: unknown[][] = [], replies: any[] = [];
  let accept!: () => void;
  const ack = new Promise<void>(resolve => { accept = resolve; });
  const api = { changeTurnPermission: (...args: unknown[]) => { calls.push(args); return ack; } };
  const controller = new WorkbenchController({ subscriptions: [] },
    { onEvent: () => ({ dispose() {} }), getLocalClient: async () => api }, { appendLine() {} });
  controller.refresh = async () => undefined;
  const send = (editor: string, permission: string) => controller.handleMessage({
    type: "changeTurnPermission", threadId: "chat", turnId: "run", permission, requestId: "change",
  }, (reply: any) => replies.push(reply), { threadId: editor });
  try {
    await send("other", "autonomous");
    await send("chat", "invalid");
    assert.equal(calls.length, 0);
    assert.ok(replies.length === 2 && replies.every(r => r.error));
    replies.length = 0;
    const pending = send("chat", "autonomous");
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(calls, [["chat", "run", "autonomous"]]);
    assert.equal(replies.length, 0);
    accept();
    await pending;
    assert.deepEqual(replies, [{ type: "operationResult", requestId: "change", error: null }]);
  } finally { controller.dispose(); }
});

test("the notification of a revoked sign-in starts the new one", async () => {
  const { WorkbenchController, vscodeCalls } = await bundle("src/node/workbenchController.ts", HOST_STUB);
  let onEvent!: (event: AppEvent) => void;
  const daemon = { onEvent: (fn: any) => { onEvent = fn; return { dispose() {} }; } };
  const controller = new WorkbenchController({ subscriptions: [] }, daemon, { appendLine() {} });
  controller.refresh = async () => undefined;
  let refreshed = 0, shown = 0;
  const signedIn: string[] = [];
  controller.refreshProviderAccounts = async () => { refreshed++; return []; };
  controller.startProviderAccountSignIn = async (id: string) => { signedIn.push(id); };
  controller.onShowAccounts(() => shown++);
  controller.lastSnapshot = { threads: [{ id: "chat", title: "Fix the bug" }] };
  const settle = () => new Promise((resolve) => setImmediate(resolve));

  (globalThis as any).nextAnswer = "Sign in again";
  onEvent(rejected()); await settle();
  assert.match(vscodeCalls[0][0], /“Fix the bug” continues/);
  assert.deepEqual(vscodeCalls[0].slice(1), ["Sign in again", "Show accounts"]);
  assert.deepEqual(signedIn, [account.id]);
  assert.equal(refreshed, 1);
  onEvent(rejected({ notify: false })); await settle();
  assert.equal(vscodeCalls.length, 1, "the same problem is not announced twice");
  (globalThis as any).nextAnswer = "Show accounts";
  onEvent(rejected({ reason: "blocked" })); await settle();
  assert.deepEqual(vscodeCalls[1].slice(1), ["Show accounts"]);
  assert.equal(shown, 1);
  onEvent({ type: "activity", data: { kind: "scheduler.thread_start_failed", payload: { thread_id: "chat", retryable: false, error: "The file is locked" } } });
  assert.deepEqual(vscodeCalls[2], ["“Fix the bug” has stopped and waits for you. The file is locked."]);
  controller.dispose();
});

test("reported limits change the numbers on screen without reading the workspace again", async () => {
  const { WorkbenchController } = await bundle("src/node/workbenchController.ts", HOST_STUB);
  const asked: number[] = [];
  const daemon = { onEvent: () => ({ dispose() {} }), getLocalClient: async () => ({ refreshAccountLimits: async (age: number) => { asked.push(age); if (age === 300) throw new Error("not running"); } }) };
  const controller = new WorkbenchController({ subscriptions: [] }, daemon, { appendLine() {} });
  let refreshes = 0, accountReads = 0;
  controller.refresh = async () => { refreshes++; };
  controller.refreshProviderAccounts = async () => { accountReads++; return []; };
  const agents = [{ kind: "codex", usage: null }], providerAccounts = [account, { ...account, id: "other" }];
  controller.detectionCache = { at: Date.now(), agents, providerAccounts };
  controller.lastSnapshot = { trusted: true, threads: [], agents, providerAccounts };
  const patches: any[] = [];
  controller.onDetectionUpdate((patch: any) => patches.push(patch));
  const usage = { five_hour: null, weekly: { used_percent: 40, reset_at: null } };
  const report = (data: any) => controller.onDaemonEvent({ type: "provider_usage_updated", data: { agent: "codex", usage, ...data } });

  report({ account_id: "other" });
  assert.deepEqual(Object.keys(patches[0]), ["providerAccounts"]);
  assert.deepEqual(patches[0].providerAccounts.map((item: any) => item.usage), [undefined, usage]);
  report({ account_id: null });
  assert.deepEqual(patches[1], { agents: [{ kind: "codex", usage }] });
  assert.equal(controller.lastSnapshot.providerAccounts[1].usage, usage);
  assert.equal(controller.detectionCache.agents[0].usage, usage);
  assert.equal(controller.refreshTimer, null);

  controller.onDaemonEvent({ type: "provider_accounts_changed" });
  await controller.accountEventRefresh;
  assert.equal(accountReads, 1);
  assert.equal(refreshes, 0);

  // Opening the list asks for older reports only. A failure stays out of the chat.
  const replies: any[] = [];
  await controller.handleMessage({ type: "refreshAccountLimits" }, (message: any) => replies.push(message));
  await controller.handleMessage({ type: "refreshReadiness" }, (message: any) => replies.push(message));
  assert.deepEqual(asked, [300, 15]);
  assert.deepEqual(replies, []);
  controller.dispose();
});

test("API profiles keep credentials out of the rotation policy and portable settings", async () => {
  const { WorkbenchController } = await bundle("src/node/workbenchController.ts", HOST_STUB);
  const { encodeAccountSettings, decodeAccountSettings } = await bundle("src/node/accountSettings.ts");
  const { providerName, providers, rotationCounts } = await bundle("webview/src/accounts.tsx");
  let policy: any = { accounts: [account], agent_priority: ["codex"], unknown_reset_retry_secs: 60 };
  const writes: string[] = [];
  const api = {
    getLimitPolicy: async () => policy,
    setLimitPolicy: async (value: unknown) => { policy = value; },
    setProviderAccountToken: async (_id: string, value: string) => { writes.push(value); },
  };
  const host = new WorkbenchController({ subscriptions: [] }, { onEvent: () => ({ dispose() {} }), getLocalClient: async () => api }, { appendLine() {} });
  host.refreshProviderAccounts = async () => [];
  const save = async (endpoint: string, replace: boolean, key = "secret-test") => {
    const replies: any[] = [];
    await host.handleMessage({ type: "saveApiProfile", accountId: "api-test-0001", requestId: "save", replace,
      settings: { name: "Team", endpoint, protocol: "responses", model: "test-model", key, tools: replace } },
      (message: any) => replies.push(message));
    assert.doesNotMatch(JSON.stringify(replies), /secret-test/);
  };
  await save("http://untrusted.test", false);
  await save("https://provider.test/v1", false, " ");
  await save("https://provider.test/v1", false, "invalid\nkey");
  assert.equal(policy.accounts.length, 1);
  await save("https://provider.test/v1/", false);
  assert.equal(writes.length, 1);
  assert.deepEqual(JSON.parse(writes[0]), {endpoint: "https://provider.test/v1", protocol:"responses", model:"test-model", key:"secret-test"});
  assert.equal(policy.accounts[1].auth_mode, "api_key");
  assert.ok(providers.includes("model_api"));
  assert.equal(providerName(policy.accounts[1].agent), "Model API");
  assert.equal(rotationCounts([account, { ...account, ...policy.accounts[1] }]).ready, 2);
  assert.doesNotMatch(JSON.stringify(policy), /provider\.test|secret-test|test-model/);
  const portable = encodeAccountSettings(policy.accounts);
  assert.equal(decodeAccountSettings(portable)[1].agent, "model_api");
  assert.doesNotMatch(Buffer.from(portable).toString(), /provider\.test|secret-test|test-model/);
  await save("https://second.test", true);
  await save("http://localhost:9000/v1", true, "");
  assert.equal(writes.length, 3);
  assert.equal(JSON.parse(writes[1]).tools, true);
  assert.equal(policy.accounts[1].tools, undefined);
  assert.equal(policy.accounts.length, 2);
  host.dispose();
});

test("an account the provider blocked can be tried again by hand, a limited one cannot", async () => {
  const { WorkbenchController } = await bundle("src/node/workbenchController.ts", HOST_STUB);
  let status = blocked, activations = 0;
  const api = { providerAccountStatuses: async () => [status], activateProviderAccount: async () => { activations++; } };
  const controller = new WorkbenchController({ subscriptions: [] }, { onEvent: () => ({ dispose() {} }), getLocalClient: async () => api }, { appendLine() {} });
  controller.refresh = async () => undefined;
  controller.refreshProviderAccounts = async () => [];
  const activate = () => controller.handleMessage({ type: "activateProviderAccount", accountId: account.id, requestId: "switch" }, () => undefined);
  await activate();
  assert.equal(activations, 1);
  status = { ...account, availability: "limited" };
  await activate();
  assert.equal(activations, 1);
  controller.dispose();
});

const VIEW_STUB = `
  const calls = [];
  module.exports = {
    calls, ViewColumn: { Beside: -2 }, workspace: { get isTrusted() { return !calls.restricted; }, getConfiguration: () => ({ get: () => "ru" }) },
    Uri: { joinPath: (base, ...parts) => ({ fsPath: [base.fsPath, ...parts].join("/"), with() { return this; } }) },
    commands: { executeCommand: async (...args) => { calls.push(args); globalThis.onCommand?.(...args); } },
  };
`;

test("settings and transfer dialogs open in a ready view and answer only the active request", async () => {
  const { WorkbenchWebviewProvider } = await bundle("src/node/webviewProvider.ts", VIEW_STUB);
  const subscribe = () => ({ dispose() {} });
  const controller = { onSnapshot: subscribe, onDetectionUpdate: subscribe, onThreadEvent: subscribe,
    onShowAccounts: subscribe, handleMessage() {} };
  const provider = new WorkbenchWebviewProvider({ extensionUri: { fsPath: "/ext" } }, controller, { appendLine() {} });
  try {
    const first = fakeView(), second = fakeView();
    provider.resolveWebviewView(first.view);
    provider.resolveWebviewView(second.view);
    await provider.showSettings();
    await first.receive[0]({type: "ready"});
    assert.equal(first.messages.at(-1).type, "showSettings");
    provider.changeLanguage("ru");
    for (const view of [first, second]) assert.deepEqual(view.messages.at(-1), { type: "language", language: "ru", auto: false, messages: undefined });
    const answer = provider.askDialog({kind: "parts", count: 2, title: "Test"});
    const dialog = first.messages.at(-1);
    assert.equal(dialog.type, "dialog");
    const wrong = { type: "dialogAnswer", id: dialog.id, answer: {kind: "parts", all: false} };
    await second.receive[0](wrong);
    await first.receive[0]({...wrong, id: "ignored"});
    await first.receive[0]({...wrong, answer: { kind: "parts", all: true }});
    assert.deepEqual(await answer, {kind: "parts", all: true});
    const pending = provider.askDialog({kind: "unlock"});
    first.disposal[0]();
    assert.equal(await pending, undefined);
  } finally { provider.dispose(); }
});

test("the chat menu can only run this extension's palette commands without arguments", async () => {
  const { WorkbenchWebviewProvider, vscodeCalls } = await bundle("src/node/webviewProvider.ts", VIEW_STUB);
  const { contributes } = require("../../package.json");
  const subscribe = () => ({ dispose() {} });
  const controller = { onSnapshot: subscribe, onDetectionUpdate: subscribe, onThreadEvent: subscribe, onShowAccounts: subscribe };
  const context = { extensionUri: { fsPath: "/ext" }, extension: { packageJSON: { contributes } } };
  const provider = new WorkbenchWebviewProvider(context, controller, { appendLine() {} });
  try {
    const window = fakeView();
    provider.resolveWebviewView(window.view);
    const run = (command: string) => window.receive[0]({ type: "paletteCommand", command, args: ["ignored"] });
    await run("workbench.action.reloadWindow");
    await run("octoaiInfinite.unknown");
    vscodeCalls.restricted = true;
    await run("octoaiInfinite.exportAccountSettings");
    await run("octoaiInfinite.importAccountSettings");
    delete vscodeCalls.restricted;
    assert.deepEqual(vscodeCalls, []);
    for (const { command } of contributes.menus.commandPalette) await run(command);
    assert.deepEqual(vscodeCalls, contributes.menus.commandPalette.map(({ command }: { command: string }) => [command]));
  } finally { provider.dispose(); }
});

test("the icon and the accounts page follow the refused accounts, even in a window that opens later", async () => {
  const { WorkbenchWebviewProvider, vscodeCalls } = await bundle("src/node/webviewProvider.ts", VIEW_STUB);
  const handlers: Record<string, any> = {};
  const subscribe = (name: string) => (fn: any) => { handlers[name] = fn; return { dispose() {} }; };
  const snapshot = { providerAccounts: [revoked], selectedThreadId: null, threads: [], details: null };
  const controller = {
    currentSnapshot: snapshot, onSnapshot: subscribe("snapshot"), onDetectionUpdate: subscribe("detection"), onThreadEvent: subscribe("event"),
    onShowAccounts: subscribe("accounts"), handleMessage: async () => undefined,
  };
  const provider = new WorkbenchWebviewProvider({ extensionUri: { fsPath: "/ext" } }, controller, { appendLine() {} });
  const settle = () => new Promise((resolve) => setImmediate(resolve));
  const shown = (window: any) => window.messages.filter((message: any) => message.type === "showAccounts").length;

  // Nothing is open. The side bar is opened, its page gets the request when it has loaded.
  const first = fakeView();
  (globalThis as any).onCommand = () => provider.resolveWebviewView(first.view);
  handlers.snapshot(snapshot);
  handlers.accounts(); await settle();
  assert.deepEqual(vscodeCalls, [["multiagent.workbench.focus"]]);
  assert.equal(shown(first), 0);
  await first.receive[0]({ type: "ready" });
  assert.equal(shown(first), 1);
  assert.equal((first.view as any).badge.value, 1);

  // An open window shows the page at once.
  handlers.accounts(); await settle();
  assert.equal(shown(first), 2);
  assert.equal(vscodeCalls.length, 1);

  const second = fakeView();
  provider.resolveWebviewView(second.view);
  assert.equal((second.view as any).badge.value, 1);
  controller.currentSnapshot = { ...snapshot, providerAccounts: [account] };
  handlers.detection({});
  assert.equal((first.view as any).badge, undefined);
  assert.equal((second.view as any).badge, undefined);
  (globalThis as any).onCommand = undefined;
  provider.dispose();
});

test("opting a text connection into tools uses only its saved destination and scoped permissions", async () => {
  const { WorkbenchController } = await bundle("src/node/workbenchController.ts", HOST_STUB);
  const { rotationCounts } = await bundle("webview/src/accounts.tsx");
  const saved = { id: "local-connection", name: "Team", protocol: "openai", endpoint: "https://team.example/v1", model: "test" };
  const writes: any[] = [];
  let policy: any = { accounts: [account], agent_priority: ["codex"], unknown_reset_retry_secs: 60 };
  const api = {
    getLimitPolicy: async () => policy,
    setLimitPolicy: async (value: unknown) => { policy = value; },
    setProviderAccountToken: async (id: string, value: string) => writes.push({ id, ...JSON.parse(value) }),
    setApiAccess: async (id: string, value: any) => writes.push({ id, ...value }),
  };
  const host = new WorkbenchController({
    subscriptions: [],
    globalState: { get: (name: string) => name === "octoai.modelConnection." + saved.id ? saved : undefined },
    secrets: { get: async (name: string) => name === "octoai.providerKey." + saved.id ? "demo-key" : undefined },
  }, { onEvent: () => ({ dispose() {} }), getLocalClient: async () => api }, { appendLine() {} });
  host.refreshProviderAccounts = async () => [];
  const replies: any[] = [];
  const invoke = (message: object) => host.handleMessage({ ...message, requestId: "test" }, (reply: any) => replies.push(reply));
  const access = { rotation: false, files: true, commands: false };
  const message = { type: "enableModelAccess", id: saved.id, endpoint: "https://wrong.example", access };
  await invoke({ ...message, access: { ...access, rotation: "false" } });
  await invoke({ ...message, id: "missing-id" });
  await invoke({ ...message, access: { ...access, files: false } });
  assert.equal(writes.length, 0);
  await invoke(message);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].endpoint, saved.endpoint);
  assert.equal(writes[0].key, "demo-key");
  assert.deepEqual(writes[0].access, access);
  assert.equal(rotationCounts([account, { ...account, ...policy.accounts[1], api_access: access }]).ready, 1);
  await invoke({ type: "setApiAccess", accountId: writes[0].id, access: { ...access, rotation: true } });
  assert.deepEqual(writes[1], { id: writes[0].id, ...access, rotation: true });
  assert.doesNotMatch(JSON.stringify({ policy, replies }), /demo-key|team\.example/);
  host.dispose();
});

test("connection visibility follows saved accounts, independent of detections and catalogs", async () => {
  const { connectionList, chatRoute } = await bundle("webview/src/connections.ts");
  const snapshot = {
    defaults: { agent: "claude_code" }, agents: [{kind: "claude_code", authenticated: true}],
    modelCatalog: [{agent: "claude_code"}], providerAccounts: [account, {...account, agent: "claude_code", id: "paused", enabled: false}],
  };
  const list = connectionList(snapshot);
  assert.deepEqual(list.providers, ["codex"]);
  assert.deepEqual(chatRoute(snapshot, list, null), { agent: "codex", account, ready: true, auto: false });
  for (const id of ["removed", "paused"]) {
    const thread = { preferred_agent: "claude_code", pinned_account_id: id };
    assert.equal(chatRoute(snapshot, list, thread).ready, false);
    assert.equal(chatRoute(snapshot, list, thread, "codex", account.id).account, account);
  }
  assert.equal(connectionList({ ...snapshot, providerAccounts: [] }).providers.length, 0);
});

test("only explicit selection starts manual profiles and text profiles never duplicate linked agents", async () => {
  const { connectionList, chatRoute, fixedModel } = await bundle("webview/src/connections.ts");
  const manual = { ...account, agent: "model_api", id: "linked-demo", email: null, detail: "host · example-model",
    api_access: {rotation: false, files: true, commands: false} };
  const snapshot = { defaults: {agent: "model_api"}, providerAccounts: [manual], modelConnections: [{id:"demo"}, {id:"text"}] };
  const list = connectionList(snapshot);
  assert.deepEqual(list.text, [{id:"text"}]);
  assert.equal(chatRoute(snapshot, list, null).ready, false);
  assert.equal(chatRoute(snapshot, list, null, "model_api", manual.id).ready, true);
  assert.equal(fixedModel(manual), "example-model");
  assert.deepEqual(connectionList({...snapshot, providerAccounts: [{...manual, enabled:false}]}).text, [{id:"text"}]);
});

test("Auto and forecast skip unavailable accounts and follow quota, order and tools", async () => {
  const { connectionList, chatRoute, forecastRotation } = await bundle("webview/src/connections.ts");
  const a = measured("a", 0, 40), b = measured("b", 0, 30), c = measured("c", 0, 20);
  const api = { ...measured("api",0,10), agent:"model_api", api_access: {rotation:true, files:false, commands:true} };
  const snapshot = {defaults: {agent:"codex"}, providerAccounts: [a, b, revoked, blocked, {...account, id:"limit", availability:"limited"}, c, api]};
  const list = connectionList(snapshot);
  assert.deepEqual(list.automatic.map((a: any) => a.id), ["a","b","c","api"]);
  assert.equal(chatRoute(snapshot, list, null).auto, true);
  const route = chatRoute(snapshot, list, null,"codex","a");
  const order = (strategy: string, events: any[] = []) => forecastRotation(list, route, strategy,{events}).map((item:any) => item.id);
  assert.deepEqual(order("in_order"), ["a","b","c"]);
  assert.deepEqual(order("weekly_balance"), ["a","api","c"]);
  assert.deepEqual(order("weekly_balance", [{kind:"file_changed"}]), ["a","c","b"]);
  assert.deepEqual(order("weekly_balance", [{kind:"tool_use",text:"Command"}]), ["a","api","c"]);
});

test("global Auto ranks providers, accounts in use wait inside their group, reserve requires quota exhaustion", async () => {
  const { scopedRoute } = await bundle("webview/src/connections.ts");
  const a = measured("a",0,35), b = { ...measured("b",0,10), agent: "claude_code" };
  const c = measured("c",0,40);
  const group = { id:"primary1", accounts:["a","c"], reserve:"free" };
  const snapshot = { defaults:{agent:"codex"}, providerAccounts:[a,b,c], threads:[] as any[], limitPolicy:{account_groups:[group]} };
  const next = (scope?:string) => scopedRoute(snapshot,null,undefined,undefined,scope,"weekly_balance").account.id;
  assert.equal(next(),"b");
  assert.equal(next("auto@codex"),"a");
  assert.equal(next(group.id),"a");
  snapshot.threads.push({id:"one",status:"running",provider_account_id:"a"});
  assert.equal(next(group.id),"c");
  snapshot.threads.push({id:"two",status:"awaiting_approval",provider_account_id:"c"});
  assert.equal(next(group.id),"a");
  Object.assign(a,{availability:"limited"});
  Object.assign(c,{availability:"limited"});
  assert.equal(next(group.id),"b");
  group.reserve = "none";
  assert.equal(next(group.id),"a");
});

test("the active turn still shows its borrowed account after a reset until completion or manual selection", async () => {
  const { scopedRoute, groupWaitMessage } = await bundle("webview/src/connections.ts");
  const thread = { id: "1", status: "running", account_route: "home", pinned_account_id: "b", provider_account_id: "b" };
  const snapshot = { defaults: { agent: "codex" }, threads: [thread],
    providerAccounts: [measured("a",0,10), { ...measured("b",0,30), label: "B" }],
    limitPolicy: { account_groups: [{ id: "home", accounts: ["a"] }, { id: "web", accounts: ["b"] }] } };
  const next = (picked?: string | null) => scopedRoute(snapshot, thread, undefined, picked, undefined, "in_order").account.id;
  assert.equal(next(), "b");
  assert.equal(next("a"), "a");
  thread.status = "awaiting_approval";
  assert.equal(next(), "b");
  thread.status = "review";
  assert.equal(next(), "a");
  Object.assign(thread, { status: "waiting_for_limit", handoff_state: "waiting_for_account_queue" });
  assert.equal(next(), "b");
  assert.match(groupWaitMessage(snapshot, thread), / · B$/);
});

test("a shared group that can start now precedes a shorter serial queue", async () => {
  const { scopedRoute } = await bundle("webview/src/connections.ts");
  const home = { id: "home", accounts: ["home1"], reserve: "other", strategy: "in_order" };
  const groups = [home,
    { id: "serial", accounts: ["a"], advanced: true, lend: true, allow_multiple: true, allow_parallel: false },
    { id: "parallel", accounts: ["b"], advanced: false, lend: false }];
  const snapshot = { defaults: { agent: "codex" }, limitPolicy: { account_groups: groups },
    threads: ["a","b","b"].map((id,i) => ({ id: String(i), status: "running", provider_account_id: id })),
    providerAccounts: [{ ...account, id: "home1", availability: "limited" }, measured("a",0,10), measured("b",0,80)] };
  const next = () => scopedRoute(snapshot,null,undefined,undefined,"home","in_order").account.id;
  assert.equal(next(), "b");
  groups.pop();
  assert.equal(next(), "a");
  Object.assign(home, { reserve: "free", reserve_account_id: "b" });
  assert.equal(next(), "b");
});

test("each reserve offers its own candidate and a missing selection never broadens access", async () => {
  const { groupCandidates, rankedFree, occupiedAccounts } = await bundle("webview/src/connections.ts");
  const home = { id: "home", accounts: ["home1"], strategy: "in_order", reserve: "other", reserve_group_id: "web", reserve_account_id: "p" };
  const web = { id: "web", accounts: ["a","b","c"], strategy: "weekly_balance", lend: true };
  const other = { id: "other", accounts: ["d"], strategy: "in_order", lend: true };
  const primary = { ...account, id: "home1", availability: "limited" };
  const snapshot = {
    providerAccounts: [primary, measured("a",0,80), measured("b",0,10), measured("c",0,50),
      measured("d",0,1), measured("p",0,70), measured("q",0,40)],
    limitPolicy: { account_groups: [home, web, other], ungrouped_strategy: "weekly_balance" },
    threads: [] as { id:string; provider_account_id:string; status:string; title:string }[],
  };
  const next = () => rankedFree(groupCandidates(snapshot, home.id), home.strategy, occupiedAccounts(snapshot))[0]?.id;
  assert.equal(next(), "b");
  snapshot.threads.push({ id:"1", provider_account_id:"b", status:"running", title:"First" },
    { id:"2", provider_account_id:"b", status:"awaiting_approval", title:"Second" });
  assert.equal(occupiedAccounts(snapshot).size, 1);
  assert.equal(next(), "c");
  Object.assign(web, { allow_parallel: true });
  assert.equal(next(), "c");
  snapshot.threads.push({ id:"3", provider_account_id:"c", status:"running", title:"Third" },
    { id:"4", provider_account_id:"a", status:"running", title:"Fourth" });
  assert.equal(next(), "c");
  Object.assign(web, { allow_parallel: false });
  assert.equal(next(), undefined);
  Object.assign(web, { allow_multiple: true });
  assert.equal(next(), "c");
  assert.equal(occupiedAccounts(snapshot).serial.has("c"), true);
  Object.assign(web, { advanced: false, lend: false, allow_multiple: false });
  assert.equal(next(), "c");
  assert.equal(occupiedAccounts(snapshot).serial.has("c"), false);
  Object.assign(web, { advanced: true });
  snapshot.threads.splice(2);
  web.lend = false;
  assert.equal(next(), undefined);
  const copy = snapshot.providerAccounts.find(a => a.id === "p")!;
  copy.email = "B@example.test";
  home.reserve = "free";
  assert.equal(next(), undefined);
  copy.email = "p@example.test";
  web.lend = true;
  home.reserve = "free";
  assert.equal(next(), "p");
  home.reserve_account_id = "missing";
  assert.equal(next(), undefined);
  home.reserve = "shared";
  assert.equal(next(), "q");
  home.strategy = "weekly_balance";
  assert.equal(next(), "d");
  primary.availability = "available";
  assert.equal(next(), "home1");
});
