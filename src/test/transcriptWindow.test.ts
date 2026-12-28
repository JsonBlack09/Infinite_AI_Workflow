import assert from "node:assert/strict";
import { PassThrough } from "node:stream";
import test from "node:test";
import { DaemonClient } from "../node/daemonClient";
import { TranscriptCache } from "../node/transcriptCache";
import type { AgentThreadEvent } from "../node/types";
import { bundle, fakeView } from "./support";

function event(id: string, patch: Partial<AgentThreadEvent> = {}): AgentThreadEvent {
  return {
    id, thread_id: "thread", turn_id: "turn", role: "tool", kind: "tool_use",
    text: "Command", client_message_id: null, data: {}, ts: "2026-12-21T00:00:00Z", ...patch,
  } as AgentThreadEvent;
}
const ids = (events: { id: string }[]) => events.map((item) => item.id);
const range = (from: number, to: number) => Array.from({ length: to - from }, (_, index) => event(`e${from + index}`));

// ---- window -----------------------------------------------------------------

test("the pinned prompt yields to the next one and never obscures a long prompt being read", async () => {
  const { promptPosition } = await bundle("webview/src/promptNavigation.tsx");
  const rows = [{ offsetTop: 18, offsetHeight: 39 }, { offsetTop: 340, offsetHeight: 640 }];
  assert.deepEqual(promptPosition([], 0, true), { current: -1, pin: -1, shift: 0 });
  assert.deepEqual(promptPosition(rows, 0, false), { current: 0, pin: -1, shift: 0 });
  assert.deepEqual(promptPosition(rows, 80, false), { current: 0, pin: 0, shift: 0 });
  assert.deepEqual(promptPosition(rows, 300, false), { current: 0, pin: 0, shift: -16 });
  assert.deepEqual(promptPosition(rows, 328, false), { current: 1, pin: -1, shift: 0 });
  assert.deepEqual(promptPosition(rows, 760, false), { current: 1, pin: -1, shift: 0 });
  assert.deepEqual(promptPosition(rows, 955, true), { current: 1, pin: 1, shift: 0 });
});

test("prompt navigation counts the last short request at the bottom and measures few rows in long chats", async () => {
  const { promptPosition } = await bundle("webview/src/promptNavigation.tsx");
  let reads = 0;
  const rows = Array.from({ length: 3000 }, (_, index) => ({
    get offsetTop() { reads++; return 18 + index * 120; }, offsetHeight: 38,
  }));
  assert.equal(promptPosition(rows, 240_050, false).current, 2000);
  assert.ok(reads < 25);
  assert.equal(promptPosition(rows, 359_600, true).current, 2999);
});

test("returning to the latest reply follows new text even before smooth scrolling finishes", async () => {
  const { followAfterScroll } = await bundle("webview/src/promptNavigation.tsx");
  assert.equal(followAfterScroll(true, 200, 220, 340), true, "still returning to the latest message");
  assert.equal(followAfterScroll(true, 220, 140, 420), false, "the reader scrolled back up");
  assert.equal(followAfterScroll(false, 140, 225, 335), false, "still reading older messages");
  assert.equal(followAfterScroll(false, 225, 553, 7), true, "back at the bottom");
});

test("a refresh without news gives back the same rows, so nothing renders again", async () => {
  const { mergeThreadEvents } = await bundle("webview/src/streaming.ts");
  const current = [event("a", { data: { input: { command: ["npm", "test"] } } }), event("b", { data: { ok: true } })];
  const copy = structuredClone(current);
  assert.equal(mergeThreadEvents(current, copy), current);
  const changed = mergeThreadEvents(current, [copy[0], { ...copy[1], data: { ok: false } }]);
  assert.notEqual(changed, current);
  assert.equal(changed[0], current[0]);
  assert.equal(changed[1].data.ok, false);
});

test("the newest part of a conversation replaces edited rows and keeps opened older pages", async () => {
  const { applyTranscriptTail } = await bundle("webview/src/streaming.ts");
  const shown = { events: range(0, 10), hasEarlier: true };
  // e8 and e9 were removed by an edited message, e20 is what followed it.
  const next = applyTranscriptTail(shown, { events: [...range(5, 8), event("e20")], hasEarlier: true });
  assert.deepEqual(ids(next.events), ["e0", "e1", "e2", "e3", "e4", "e5", "e6", "e7", "e20"]);
  assert.equal(next.events[5], shown.events[5], "an unchanged row keeps its object");
  assert.equal(next.hasEarlier, true);
  // A view that missed a stretch must not show rows around a hole.
  const jump = applyTranscriptTail(shown, { events: range(50, 53), hasEarlier: true });
  assert.deepEqual(ids(jump.events), ["e50", "e51", "e52"]);
  const same = applyTranscriptTail(shown, { events: structuredClone(shown.events), hasEarlier: true });
  assert.equal(same, shown);
});

test("a snapshot without the transcript leaves the shown conversation alone", async () => {
  const { mergeThreadDetails } = await bundle("webview/src/streaming.ts");
  const events = range(0, 3);
  const current = { events, hasEarlierEvents: true, transcript: "tail", queued: [] };
  const next = mergeThreadDetails(current, { events: [], transcript: "unchanged", queued: ["message"] });
  assert.equal(next.events, events);
  assert.equal(next.hasEarlierEvents, true);
  assert.deepEqual(next.queued, ["message"]);
  assert.equal(next.transcript, "tail");
  const waiting = mergeThreadDetails(null, { events: [], transcript: "unchanged" });
  assert.equal(waiting.transcript, "unchanged", "nothing has arrived yet, so the window shows a loading state");
  // The upstream host sends the whole conversation and no marker.
  const full = mergeThreadDetails(null, { events });
  assert.deepEqual(ids(full.events), ["e0", "e1", "e2"]);
});

test("a long run lets go of old rows at the start of a tool run and older pages come back in order", async () => {
  const { trimTranscript, prependEarlierEvents } = await bundle("webview/src/streaming.ts");
  const events = range(0, 40);
  events[18] = event("message", { role: "assistant", kind: "assistant_text", text: "Done" } as Partial<AgentThreadEvent>);
  const shown = { events, hasEarlier: false };
  assert.equal(trimTranscript(shown, 40, 20), shown);
  const trimmed = trimTranscript(shown, 30, 20);
  // Row 20 is the middle of a run that starts right after the message.
  assert.equal(trimmed.events[0].id, "e19");
  assert.equal(trimmed.hasEarlier, true);
  const restored = prependEarlierEvents(trimmed, { events: events.slice(10, 20), hasEarlier: true });
  assert.deepEqual(ids(restored.events), ids(events.slice(10)));
});

test("stored tool calls are grouped, questions stay cards and an unchanged run keeps its block", async () => {
  const { groupToolRuns } = await bundle("webview/src/transcript.ts");
  const item = (value: AgentThreadEvent) => ({ type: "event", event: value });
  const question = event("ask", { text: "AskUserQuestion", data: { input: { questions: [{ question: "Which one?" }] } } });
  const items = [item(event("a")), item(event("b", { kind: "tool_result" })), item(question), item(event("c"))];
  const blocks = groupToolRuns(items);
  assert.deepEqual(blocks.map((block: any) => block.type), ["tools", "event", "tools"]);
  assert.deepEqual(ids(blocks[0].events), ["a", "b"]);
  const next = groupToolRuns([...items, item(event("d"))], blocks);
  assert.equal(next[0], blocks[0]);
  assert.notEqual(next[2], blocks[2]);
  assert.deepEqual(ids(next[2].events), ["c", "d"]);
});

test("a pending Codex question becomes a single history row after answering", async () => {
  const { buildTranscriptItems, groupToolRuns } = await bundle("webview/src/transcript.ts");
  const form = event("card", {
    text: "request_user_input_async",
    data: { input: { questions: [{ id: "q1", question: "Which one?" }] } },
  });
  const input = { thread: null, events: [form], activities: [], queued: [], cloudRuns: [] };
  assert.deepEqual(buildTranscriptItems({ ...input, questions: [{ id: form.id }] }), []);
  const blocks = groupToolRuns(buildTranscriptItems(input));
  assert.deepEqual(blocks.map((block: any) => block.type), ["event"]);
});

test("live and completed command lists start collapsed with a visible status", async () => {
  const { render } = await bundle("src/test/toolRunRender.tsx");
  const call = event("call", { data: { call_id: "one", input: { command: "npm test" } } });
  const result = event("result", { kind: "tool_result", data: { call_id: "one", ok: false } });
  const live = render([call], true);
  const completed = render([call, result], false);
  for (const html of [live, completed]) {
    assert.match(html, /<button[^>]*aria-expanded="false"[^>]*class="ai-run-heading"/);
    assert.doesNotMatch(html, /ai-tool-tree|npm test/);
  }
  assert.match(live, /Running a command/);
  assert.match(completed, /Tool calls: 1/);
  assert.match(completed, /Some steps failed/);
});

test("plugin suggestions remain visible with collapsed tools and across a page boundary", async () => {
  const { render } = await bundle("src/test/toolRunRender.tsx");
  const id = "plugin_asdk_app_69616780bd208191b4fb44ba44f72b61";
  const app = { id, name: "Asana", description: "Turn chats into actions", icon: "https://evil.example/x" };
  const call = event("call", { text: "codex_apps/plugin_management.suggest_plugins", data: { call_id: "one" } });
  const result = (ok: boolean) => event("result", { kind: "tool_result", data: {
    call_id: "one", ok, plugin_suggestions: [app, app, { id: "../bad", name: "Invalid" }],
  } });
  for (const events of [[call, result(true)], [result(true)]]) {
    const html = render(events, false);
    assert.equal(html.split('class="ai-plugin-card"').length, 2);
    assert.match(html, /Turn chats into actions/);
    assert.ok(html.includes("https://chatgpt.com/apps/asana/asdk_app_69616780bd208191b4fb44ba44f72b61"));
    assert.doesNotMatch(html, /ai-tool-tree|evil.example|Invalid|Some steps failed/);
  }
  assert.doesNotMatch(render([call, result(false)], false), /ai-plugin-card/);
  const { pluginPage } = await bundle("webview/src/pluginCards.tsx");
  assert.equal(pluginPage({ id: "plugin_other", name: "Example" }), "https://chatgpt.com/apps");
});

test("parallel MCP calls keep permission status separate from errors", async () => {
  const { toolRun } = await bundle("webview/src/ai.tsx");
  const { steps } = toolRun([
    event("a", { text: "codex_apps/plugin_management.get_app_permissions", data: { call_id: "a" } }),
    event("b", { text: "demo/read", data: { call_id: "b" } }),
    event("b1", { kind: "tool_result", data: { call_id: "b", ok: false, summary: "Denied" } }),
    event("a1", { kind: "tool_result", data: { call_id: "a", ok: true, summary: "not_installed" } }),
  ]);
  assert.deepEqual(steps.map((s: any) => [s.failed, s.detail]), [[false, ["Not installed"]], [true, ["Denied"]]]);
});

test("a run of stored calls shows its commands, and results alone show nothing", async () => {
  const { toolRun } = await bundle("webview/src/ai.tsx");
  const run = toolRun([
    event("call", { data: { call_id: "one", input: { command: "npm test" } } }),
    event("result", { kind: "tool_result", text: "ok", data: { call_id: "one", ok: true } }),
    event("orphan", { kind: "tool_result", text: "1 file changed", data: { call_id: "patch", ok: true } }),
  ]);
  assert.equal(run.steps.length, 1);
  assert.equal(run.steps[0].chip, "npm test");
  assert.equal(run.steps[0].done, true);
  assert.deepEqual(toolRun([event("orphan", { kind: "tool_result", data: { call_id: "patch" } })]), { steps: [], files: [] });
});

test("notices about messages that are not loaded do not pile up above the oldest row", async () => {
  const { buildTranscriptItems } = await bundle("webview/src/transcript.ts");
  const activity = (id: string, ts: string) => ({ id, project_id: null, task_id: null, kind: "thread.switchback_completed", payload: { agent: "codex" }, ts });
  const input = {
    thread: null, queued: [], cloudRuns: [],
    events: [event("user", { role: "user", kind: "user_message", text: "Go on", ts: "2026-12-21T10:00:00Z" } as Partial<AgentThreadEvent>)],
    activities: [activity("old", "2026-12-20T00:00:00Z"), activity("new", "2026-12-21T11:00:00Z")],
  };
  const transitions = (items: any[]) => items.filter((entry) => entry.type === "transition").map((entry) => entry.id);
  assert.deepEqual(transitions(buildTranscriptItems(input)), ["activity-old", "activity-new"]);
  assert.deepEqual(transitions(buildTranscriptItems({ ...input, hasEarlierEvents: true })), ["activity-new"]);
});

// ---- host -------------------------------------------------------------------

test("the transcript is read once and then follows the live events", async () => {
  const requests: any[] = [];
  const stored = range(0, 7);
  const fetch = async (threadId: string, page: any) => { requests.push({ threadId, ...page }); return stored.slice(-page.limit); };
  const cache = new TranscriptCache(5);
  await cache.ensure("thread", fetch); await cache.ensure("thread", fetch);
  assert.deepEqual(requests, [{ threadId: "thread", limit: 6 }]);
  const first = cache.tail("thread")!;
  assert.deepEqual(ids(first.events), ["e2", "e3", "e4", "e5", "e6"]);
  assert.equal(first.hasEarlier, true);
  cache.apply(event("e7")); cache.apply(event("other", { thread_id: "another" }));
  assert.equal(cache.tail("thread")!.events.at(-1)!.id, "e7");
  assert.ok(cache.isCurrent("thread", first.key), "a view that has the first load only needs the live events");
  assert.equal(cache.tail("another"), null);
  cache.invalidate();
  assert.equal(cache.isCurrent("thread", first.key), false);
  await cache.ensure("thread", fetch);
  assert.notEqual(cache.tail("thread")!.key, first.key);
});

test("live events that arrive while the transcript loads are not lost and never rewind text", async () => {
  let release!: (events: AgentThreadEvent[]) => void;
  const cache = new TranscriptCache(5);
  const loading = cache.ensure("thread", () => new Promise((resolve) => { release = resolve; }));
  const text = (value: string, streaming: boolean) => event("reply", { role: "assistant", kind: "assistant_text", text: value, data: { streaming } } as Partial<AgentThreadEvent>);
  cache.apply(text("A longer text", true));
  release([event("e0"), text("A longer", true)]);
  await loading;
  assert.equal(cache.tail("thread")!.events[1].text, "A longer text");
  cache.apply(text("Finished", false)); cache.apply(text("Finished late update", true));
  assert.equal(cache.tail("thread")!.events[1].text, "Finished");
});

test("a gap during loading reads the transcript again, and memory stays bounded", async () => {
  let reads = 0;
  const cache = new TranscriptCache(5);
  const fetch = async () => {
    reads += 1;
    await new Promise((resolve) => setImmediate(resolve));
    if (reads === 1) cache.invalidate();
    return range(0, 3);
  };
  await cache.ensure("thread", fetch);
  assert.equal(reads, 2);
  assert.equal(cache.tail("thread")!.events.length, 3);
  for (let index = 3; index < 500; index++) cache.apply(event(`e${index}`));
  const tail = cache.tail("thread")!;
  assert.ok(tail.events.length <= 10);
  assert.equal(tail.events.at(-1)!.id, "e499");
  assert.equal(tail.hasEarlier, true);
});

test("older pages tell whether anything precedes them", async () => {
  const cache = new TranscriptCache(5);
  const stored = range(0, 12);
  const fetch = async (_: string, page: { limit: number; before?: string | null }) => {
    const end = stored.findIndex((item) => item.id === page.before);
    return stored.slice(Math.max(0, end - page.limit), end);
  };
  const page = await cache.earlier("thread", "e7", fetch);
  assert.deepEqual(ids(page.events), ["e2", "e3", "e4", "e5", "e6"]);
  assert.equal(page.hasEarlier, true);
  const last = await cache.earlier("thread", "e2", fetch);
  assert.deepEqual(ids(last.events), ["e0", "e1"]);
  assert.equal(last.hasEarlier, false);
});

const PROVIDER_STUB = `
  const calls = [];
  module.exports = {
    workspace: { isTrusted: true },
    lm: { selectChatModels: async () => [{
      vendor: "Example", id: "demo", name: "Demo",
      sendRequest: async messages => ({ text: ["Reply to ", messages[0].text] }),
    }] },
    LanguageModelChatMessage: { User: text => ({ text }), Assistant: text => ({ text }) },
    CancellationTokenSource: class { dispose() {} },
    Uri: { joinPath: (base, ...parts) => ({ fsPath: [base.fsPath, ...parts].join("/"), with() { return this; } }) },
    ViewColumn: { Active: -1, Beside: -2 }, calls,
    commands: { executeCommand: async (...args) => { calls.push(args); } },
    window: {
      createWebviewPanel: (...args) => { calls.push(["createWebviewPanel", ...args.slice(0, 3)]); return globalThis.nextPanel(); },
      showWarningMessage: async (...args) => { calls.push(["showWarningMessage", ...args]); return globalThis.nextAnswer; },
    },
  };
`;

async function providerWithCache() {
  const { WorkbenchWebviewProvider, vscodeCalls } = await bundle("src/node/webviewProvider.ts", PROVIDER_STUB);
  const handlers: Record<string, any> = {};
  const subscribe = (name: string) => (fn: any) => { handlers[name] = fn; return { dispose() {} }; };
  const cache = new TranscriptCache(5);
  await cache.ensure("thread", async () => range(0, 3));
  const snapshot = { trusted: true, loadState: "ready", selectedThreadId: "thread", threads: [
    { id: "thread", title: "Infinite AI Workflow" }, { id: "other", title: "Another chat" },
  ], details: null };
  const controller = {
    currentSnapshot: snapshot, handled: [] as any[],
    async refresh() {}, async selectThread() {},
    watchEditor(editor: any) {
      if (editor.threadId === "thread") editor.transcript = cache;
      editor.details = { events: [], transcript: "unchanged" };
      return { dispose() {} };
    },
    onSnapshot: subscribe("snapshot"), onDetectionUpdate: subscribe("detection"), onThreadEvent: subscribe("event"), onShowAccounts: subscribe("accounts"),
    async handleMessage(message: any, reply: any) { this.handled.push(message.type); if (message.type === "ready") reply({ type: "snapshot", snapshot }); },
  };
  const saved = new Map<string, unknown>();
  const workspaceState = {
    get: (key: string, fallback: unknown) => saved.get(key) ?? fallback,
    update: async (key: string, value: unknown) => { saved.set(key, value); },
  };
  const globalState = { get: (key: string) => key === "infiniteAI.license.v1" ? "individual" : undefined };
  const provider = new WorkbenchWebviewProvider({ extensionUri: { fsPath: "/ext" }, workspaceState, globalState }, controller, { appendLine() {} });
  return { provider, controller, cache, handlers, snapshot, calls: vscodeCalls, saved };
}
function makePanel(window: ReturnType<typeof fakeView>) {
  const { view } = window;
  return {
    get visible() { return view.visible; },
    webview: view.webview,
    onDidChangeViewState: view.onDidChangeVisibility,
    onDidDispose: view.onDidDispose,
    dispose() { for (const fn of [...window.disposal]) fn(); },
    reveals: 0, reveal() { this.reveals++; },
  };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 90));

test("choosing one folder from a running chat opens a separate draft", async () => {
  const { provider, snapshot, handlers } = await providerWithCache();
  const original = fakeView(), draft = fakeView();
  const repos = [
    { id: "plain", local_path: "/plain", default_branch: "" },
    { id: "a", local_path: "/a", default_branch: "main" },
    { id: "b", local_path: "/b", default_branch: "main" },
  ];
  Object.assign(snapshot, { repos, defaultRepoIds: ["plain"] });
  let opened = 0;
  (globalThis as any).nextPanel = () => { opened++; return makePanel(draft); };
  try {
    provider.restorePanel(makePanel(original), { threadId: "thread" });
    await original.receive[0]({ type: "ready" });
    for (const repoIds of [[], ["gone"], ["a", "a"], ["plain", "b"], ["b", "a"]]) {
      await original.receive[0]({ type: "newSession", repoIds });
      assert.equal(original.messages.at(-1).type, "error");
    }
    assert.equal(opened, 0);
    await original.receive[0]({ type: "newSession", repoIds: ["b"] });
    assert.equal(opened, 1);
    await draft.receive[0]({ type: "ready" });
    assert.equal(draft.messages.at(-1).snapshot.selectedThreadId, null);
    assert.equal(draft.messages.at(-1).snapshot.explicitFolderChoice, true);
    assert.deepEqual(draft.messages.at(-1).snapshot.defaultRepoIds, ["b"]);
    handlers.snapshot({ ...snapshot, repos: repos.slice(0, 2) });
    assert.deepEqual(draft.messages.at(-1).snapshot.defaultRepoIds, []);
    assert.equal(original.messages.at(-1).snapshot.selectedThreadId, "thread");
  } finally {
    delete (globalThis as any).nextPanel;
    provider.dispose();
  }
});

test("pinned folders survive a new chat, can be unpinned and stay consistent with hiding", async () => {
  const { provider, snapshot } = await providerWithCache();
  Object.assign(snapshot, { repos: [{ id: "a", local_path: "/a" }], defaultRepoIds: ["a"] });
  const first = fakeView(), second = fakeView();
  try {
    provider.restorePanel(makePanel(first), {});
    await first.receive[0]({ type: "ready" });
    const pin = (pinned: boolean) => first.receive[0]({ type: "pinFolder", repoId: "a", pinned });
    await pin(true);
    provider.restorePanel(makePanel(second), {});
    await second.receive[0]({ type: "ready" });
    const current = () => second.messages.at(-1).snapshot;
    assert.deepEqual(current().pinnedRepoIds, ["a"]);
    await pin(false);
    assert.deepEqual(current().pinnedRepoIds, []);
    await pin(true);
    await first.receive[0]({ type: "hideFolder", repoId: "a" });
    assert.deepEqual(current().pinnedRepoIds, []);
    assert.deepEqual(current().hiddenRepoIds, ["a"]);
    await pin(true);
    assert.deepEqual(current().hiddenRepoIds, []);
    assert.deepEqual(current().defaultRepoIds, ["a"]);
  } finally { provider.dispose(); }
});

test("a view gets the transcript once, then only live events, and again after a reload", async () => {
  const { provider, cache, handlers, snapshot } = await providerWithCache();
  const window = fakeView();
  provider.restorePanel(makePanel(window), { threadId: "thread" });
  await window.receive[0]({ type: "ready" });
  assert.equal(window.messages[0].snapshot.details.transcript, "tail");
  assert.deepEqual(ids(window.messages[0].snapshot.details.events), ["e0", "e1", "e2"]);
  for (let index = 0; index < 30; index++) {
    const update = event("reply", { role: "assistant", kind: "assistant_text", text: "x".repeat(index), data: { streaming: true } } as Partial<AgentThreadEvent>);
    cache.apply(update); handlers.event(update);
  }
  handlers.snapshot(snapshot);
  const [, live, refresh] = window.messages;
  assert.equal(live.type, "threadEvents");
  assert.equal(live.events.length, 1, "a burst of tokens travels as one update");
  assert.equal(live.events[0].text.length, 29);
  assert.equal(refresh.snapshot.details.transcript, "unchanged");
  assert.equal(refresh.snapshot.details.events.length, 0);
  await window.receive[0]({ type: "ready" });
  assert.equal(window.messages.at(-1).snapshot.details.events.length, 4);
  provider.dispose();
});

test("another tab becoming active leaves the transcript in place", async () => {
  const { provider, handlers, snapshot } = await providerWithCache();
  const window = fakeView();
  provider.restorePanel(makePanel(window), { threadId: "thread" });
  try {
    await window.receive[0]({ type: "ready" });
    handlers.snapshot({ ...snapshot, selectedThreadId: null, details: null });
    assert.equal(window.messages.at(-1).snapshot.selectedThreadId, "thread");
    assert.equal(window.messages.at(-1).snapshot.details.transcript, "unchanged");
    assert.deepEqual(window.messages.at(-1).snapshot.details.events, []);
    handlers.snapshot(snapshot);
    assert.equal(window.messages.at(-1).snapshot.details.transcript, "unchanged");
  } finally { provider.dispose(); }
});

test("an undelivered update makes the next snapshot include the transcript", async () => {
  const { provider, handlers, snapshot } = await providerWithCache();
  const window = fakeView();
  provider.restorePanel(makePanel(window), { threadId: "thread" });
  try {
    const send = window.view.webview.postMessage;
    await window.receive[0]({ type: "ready" });
    for (const fail of [async () => false, async () => { throw new Error("Webview is disposed"); }]) {
      window.view.webview.postMessage = fail;
      handlers.snapshot(snapshot);
      await new Promise((resolve) => setImmediate(resolve));
      window.view.webview.postMessage = send;
      handlers.snapshot(snapshot);
      assert.equal(window.messages.at(-1).snapshot.details.transcript, "tail");
      handlers.snapshot(snapshot);
      assert.equal(window.messages.at(-1).snapshot.details.transcript, "unchanged");
    }
  } finally { provider.dispose(); }
});

test("a late reply cannot read a closed panel or interfere with the next panel", async () => {
  const { provider, controller, snapshot } = await providerWithCache();
  let reply!: (message: unknown) => void;
  controller.handleMessage = async (_, send) => { reply = send; };
  const first = fakeView(), next = fakeView();
  const panels = [first, next];
  (globalThis as any).nextPanel = () => {
    const { view, disposal } = panels.shift()!;
    let closed = false;
    return {
      get visible() { if (closed) throw new Error("Webview is disposed"); return true; },
      get webview() { if (closed) throw new Error("Webview is disposed"); return view.webview; },
      onDidChangeViewState: view.onDidChangeVisibility,
      onDidDispose: view.onDidDispose,
      dispose() { closed = true; for (const fn of [...disposal]) fn(); },
    };
  };
  try {
    provider.openPanel();
    first.receive[0]({ type: "ready" });
    [...provider.views][0].panel.dispose();
    provider.openPanel();
    reply({ type: "snapshot", snapshot });
    reply({ type: "submitFailed", text: "Old view" });
    assert.equal(first.messages.length, 0);
    assert.equal(next.messages.length, 0);
    next.receive[0]({ type: "ready" });
    reply({ type: "snapshot", snapshot });
    assert.equal(next.messages[0].snapshot.details.transcript, "tail");
  } finally {
    provider.dispose();
    delete (globalThis as any).nextPanel;
  }
});

test("a hidden view does no work and catches up when it is shown", async () => {
  const { provider, cache, handlers, snapshot } = await providerWithCache();
  const window = fakeView();
  provider.restorePanel(makePanel(window), { threadId: "thread" });
  await window.receive[0]({ type: "ready" });
  window.show(false);
  const update = event("e3"); cache.apply(update); handlers.event(update);
  await settle();
  handlers.snapshot(snapshot); handlers.detection({});
  assert.equal(window.messages.length, 1);
  window.show(true);
  assert.equal(window.messages.length, 2);
  assert.deepEqual(ids(window.messages[1].snapshot.details.events), ["e0", "e1", "e2", "e3"]);
  window.show(true);
  assert.equal(window.messages.length, 2, "nothing was missed since");
  provider.dispose();
});

test("a window that stopped answering is opened again without taking the keyboard focus", async () => {
  const { provider, calls } = await providerWithCache();
  const window = fakeView();
  provider.resolveWebviewView(window.view);
  const check = () => (provider as any).checkViews();
  for (let index = 0; index < 10; index++) check();
  assert.equal(window.messages.length, 0, "a page that is still loading is left alone");
  await window.receive[0]({ type: "ready" });
  for (let index = 0; index < 10; index++) { check(); await window.receive[0]({ type: "pong" }); }
  window.show(false);
  for (let index = 0; index < 10; index++) check();
  window.show(true);
  assert.equal(calls.length, 0, "answering and hidden windows are not touched");
  for (let index = 0; index < 4; index++) check();
  assert.equal(window.receive.length, 0, "the dead window is forgotten at once");
  await new Promise((resolve) => setTimeout(resolve, 700));
  assert.deepEqual(calls, [
    ["setContext", "multiagent.workbench.reopening", true],
    ["setContext", "multiagent.workbench.reopening", false],
    ["multiagent.workbench.focus", { preserveFocus: true }],
  ]);
  provider.dispose();
});

test("a dead editor tab is replaced in place, and a window that keeps dying asks first", async () => {
  const { provider, calls } = await providerWithCache();
  const panels: any[] = [];
  (globalThis as any).nextPanel = () => {
    const { view, receive, disposal } = fakeView();
    const panel: any = { visible: true, webview: view.webview, viewColumn: 2, onDidChangeViewState: view.onDidChangeVisibility, onDidDispose: view.onDidDispose, receive, disposed: false, dispose() { panel.disposed = true; for (const fn of [...disposal]) fn(); } };
    panels.push(panel);
    return panel;
  };
  provider.openPanel();
  const die = async () => {
    await panels.at(-1).receive[0]({ type: "ready" });
    for (let index = 0; index < 4; index++) (provider as any).checkViews();
    await new Promise((resolve) => setImmediate(resolve));
  };
  await die();
  assert.equal(panels.length, 2);
  assert.equal(panels[0].disposed, true);
  assert.match(panels[1].iconPath.fsPath, /media\/icon\.png$/);
  assert.deepEqual(calls.at(-1), ["createWebviewPanel", "multiagent.chat", "Infinite AI Workflow", { viewColumn: 2, preserveFocus: true }]);
  await die(); await die();
  assert.equal(panels.length, 4);
  (globalThis as any).nextAnswer = undefined;
  await die();
  assert.equal(panels.length, 4, "the fourth death in ten minutes is left to the user");
  assert.equal(calls.at(-1)[0], "showWarningMessage");
  assert.equal(panels[3].disposed, true);
  provider.openPanel();
  assert.equal(panels.length, 5, "a manual open works after dismissing the warning");
  provider.dispose();
});

test("a window that asks for it gets a fresh page and the whole transcript again", async () => {
  const { provider } = await providerWithCache();
  const window = fakeView();
  provider.restorePanel(makePanel(window), { threadId: "thread" });
  await window.receive[0]({ type: "ready" });
  const first = window.view.webview.html;
  await window.receive[0]({ type: "reload", reason: "2000 MB of memory in use" });
  assert.notEqual(window.view.webview.html, first);
  await window.receive[0]({ type: "ready" });
  assert.equal(window.messages.at(-1).snapshot.details.transcript, "tail");
  provider.dispose();
});

test("a closed view is forgotten together with its listeners", async () => {
  const { provider, handlers, snapshot } = await providerWithCache();
  const window = fakeView();
  provider.resolveWebviewView(window.view);
  for (const fn of [...window.disposal]) fn();
  assert.equal(window.receive.length, 0);
  assert.equal(window.visibility.length, 0);
  handlers.snapshot(snapshot);
  assert.equal(window.messages.length, 0);
  provider.dispose();
});

test("daemon lines survive any split of the stream and a broken line does not throw", async () => {
  const input = new PassThrough();
  const socket: any = input; socket.destroy = () => undefined;
  // Whatever the client sends is swallowed, the test only plays the daemon.
  const receive = input.write.bind(input);
  socket.write = () => true;
  const connecting = DaemonClient.connectStream(socket, "token");
  receive('{"ok":true}\n');
  const client = await connecting;
  const events: unknown[] = [], invalid: string[] = [];
  client.on("event", (value: unknown) => events.push(value));
  client.on("invalid_message", (value: string) => invalid.push(value));
  const lines = ['{"event":{"type":"one"}}', "not json", '{"event":{"type":"two","text":"тест"}}', '{"event":{"type":"three"}}'].join("\n") + "\n";
  for (const chunk of lines.match(/[\s\S]{1,7}/g)!) receive(chunk);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(events.map((value: any) => value.type), ["one", "two", "three"]);
  assert.equal((events[1] as any).text, "тест");
  assert.equal(invalid.length, 1);
});

test("session groups persist in this workspace and invalid edits keep the previous list", async () => {
  const { provider, saved, controller } = await providerWithCache();
  const sidebar = fakeView();
  const groups = [{ name: "Project", threadIds: ["thread"] }];
  try {
    provider.resolveWebviewView(sidebar.view);
    const send = sidebar.receive[0];
    await send({ type: "ready" });
    assert.deepEqual(sidebar.messages.at(-1).snapshot.sessionGroups, []);
    await send({ type: "setSessionGroups", requestId: "save", groups });
    assert.deepEqual(sidebar.messages.at(-1), { type: "operationResult", requestId: "save", error: null });
    const stored = sidebar.messages.at(-2).snapshot.sessionGroups;
    assert.match(stored[0].id, /^[a-f0-9-]{36}$/);
    assert.deepEqual(stored, [{ ...groups[0], id: stored[0].id }]);
    assert.deepEqual(saved.get("multiagent.sessionGroups"), stored);
    for (const invalid of [{ name: " project ", threadIds: [] }, { name: "Other", threadIds: ["thread"] }, { name: "  ", threadIds: [] }]) {
      await send({ type: "setSessionGroups", requestId: "bad", groups: [...groups, invalid] });
      assert.ok(sidebar.messages.at(-1).error);
    }
    assert.deepEqual(controller.handled, ["ready"]);
    const reopened = fakeView();
    provider.resolveWebviewView(reopened.view);
    await reopened.receive[0]({ type: "ready" });
    assert.deepEqual(reopened.messages.at(-1).snapshot.sessionGroups, stored);
  } finally { provider.dispose(); }
});

test("a model chat sends and reopens inside Infinite AI Workflow without sending the transcript to the sidebar or daemon", async () => {
  const { provider, controller } = await providerWithCache();
  const sidebar = fakeView(), first = fakeView(), reopened = fakeView();
  const panel = makePanel(first);
  const panels = [panel, makePanel(reopened)];
  (globalThis as any).nextPanel = () => panels.shift();
  const ask = async (target: typeof sidebar, action: { type: string; [key: string]: unknown }) => {
    const requestId = action.type;
    await target.receive[0]({ ...action, requestId });
    const reply = target.messages.find(m => m.requestId === requestId);
    assert.equal(reply?.type, "operationResult");
    assert.equal(reply.error, undefined);
    return reply.value;
  };
  const latest = (target: typeof sidebar) => target.messages.filter(m => m.type === "snapshot").at(-1).snapshot;
  const transcript = (target: typeof sidebar) => latest(target).details.events.map((e: AgentThreadEvent) => e.text);
  try {
    provider.resolveWebviewView(sidebar.view);
    await sidebar.receive[0]({ type: "ready" });
    const [model] = await ask(sidebar, { type: "vscodeModels" });
    await ask(sidebar, { type: "newModelChat", id: model.id });
    await first.receive[0]({ type: "ready" });
    const threadId = latest(first).selectedThreadId;
    assert.match(threadId, /^model:/);
    await ask(first, { type: "sendModelChat", threadId, text: "hello" });
    await settle();
    assert.deepEqual(transcript(first), ["hello", "Reply to hello"]);
    assert.equal(latest(sidebar).details, null);
    assert.equal(latest(sidebar).threads.find((t: { id: string }) => t.id === threadId).modelChat.location, "cloud");
    panel.dispose();
    await sidebar.receive[0]({ type: "selectThread", threadId });
    await reopened.receive[0]({ type: "ready" });
    assert.deepEqual(transcript(reopened), ["hello", "Reply to hello"]);
    assert.deepEqual(controller.handled, ["ready", "ready", "ready"]);
  } finally { provider.dispose(); delete (globalThis as any).nextPanel; }
});

test("selecting a project in the sidebar scopes it to one new tab", async () => {
  const { provider, controller, snapshot } = await providerWithCache();
  Object.assign(snapshot, { repos: [{ id: "original" }, { id: "picked" }], defaultRepoIds: ["original"] });
  const sidebar = fakeView(), existing = fakeView(), draft = fakeView(), next = fakeView();
  const panels = [makePanel(draft), makePanel(next)];
  (globalThis as any).nextPanel = () => panels.shift();
  const original = controller.handleMessage.bind(controller);
  controller.handleMessage = async (message, reply) => {
    if (message.type === "connectLocalRepo") return reply({ type: "repoConnected", repo: { id: "picked" } });
    return original(message, reply);
  };
  try {
    provider.resolveWebviewView(sidebar.view);
    provider.restorePanel(makePanel(existing), { threadId: "thread" });
    await sidebar.receive[0]({ type: "connectLocalRepo" });
    await draft.receive[0]({ type: "ready" });
    assert.deepEqual(draft.messages.at(-1).snapshot.defaultRepoIds, ["picked"]);
    assert.equal(draft.messages.at(-1).snapshot.selectedThreadId, null);
    assert.ok(!sidebar.messages.some(m => m.type === "repoConnected"));
    await existing.receive[0]({ type: "connectLocalRepo" });
    assert.equal(existing.messages.at(-1).type, "repoConnected");
    await sidebar.receive[0]({ type: "newSession" });
    await next.receive[0]({ type: "ready" });
    assert.deepEqual(next.messages.at(-1).snapshot.defaultRepoIds, ["original"]);
  } finally { provider.dispose(); delete (globalThis as any).nextPanel; }
});

test("sidebar opens one tab per thread, with separate event streams and draft indicators", async () => {
  const { provider, handlers, snapshot } = await providerWithCache();
  const sidebar = fakeView(), left = fakeView(), right = fakeView();
  const first = makePanel(left), second = makePanel(right);
  const panels = [first, second];
  (globalThis as any).nextPanel = () => panels.shift();
  try {
    provider.resolveWebviewView(sidebar.view);
    const send = sidebar.receive[0];
    await send({ type: "ready" });
    await send({ type: "selectThread", threadId: "thread" });
    await send({ type: "selectThread", threadId: "other" });
    await left.receive[0]({ type: "ready" });
    await right.receive[0]({ type: "ready" });
    await send({ type: "selectThread", threadId: "thread" });
    assert.equal(first.reveals, 1);
    assert.equal(second.reveals, 0);
    handlers.event(event("same", { text: "left" }));
    handlers.event(event("same", { thread_id: "other", text: "right" }));
    handlers.snapshot(snapshot);
    const streamed = (view: typeof left) => view.messages.filter(m => m.type === "threadEvents").flatMap(m => m.events.map((e: AgentThreadEvent) => e.text));
    assert.deepEqual(streamed(left), ["left"]);
    assert.deepEqual(streamed(right), ["right"]);
    assert.deepEqual(streamed(sidebar), []);
    assert.equal(right.messages.at(-1).snapshot.selectedThreadId, "other");
    await right.receive[0]({ type: "draftState", occupied: true });
    assert.deepEqual(sidebar.messages.at(-1).drafts, ["other"]);
    assert.equal(sidebar.messages.at(-1).snapshot.details, null);
    second.dispose();
    assert.deepEqual(sidebar.messages.at(-1).drafts, []);
  } finally { provider.dispose(); delete (globalThis as any).nextPanel; }
});

test("multiple switches reuse the same editor and drop old events without disturbing another tab", async () => {
  for (const visible of [true, false]) {
    const { provider, handlers, snapshot, calls, controller, cache } = await providerWithCache();
    const chat = fakeView(), other = fakeView(), sidebar = fakeView();
    const panel = Object.assign(makePanel(chat), { active: visible, viewColumn: 2, title: "" });
    const watched: any[] = [];
    const watch = controller.watchEditor;
    controller.watchEditor = editor => { watched.push(editor); return watch(editor); };
    try {
      provider.resolveWebviewView(sidebar.view);
      provider.restorePanel(panel, { threadId: "thread" });
      provider.restorePanel(makePanel(other), { threadId: "other" });
      await chat.receive[0]({type: "ready"});
      await chat.receive[0]({type: "draftState", occupied: true});
      chat.show(visible);
      const handoff = { ...snapshot, threads: [
        { id: "thread", title: "Test", handoff_state: "continued" },
        { id: "part2", title: "Test 2", continued_from: "thread", handoff_state: "continued" },
        { id: "part3", title: "Test 3", continued_from: "part2" },
        { id: "other", title: "Another chat" },
      ] };
      controller.currentSnapshot = handoff;
      handlers.snapshot(handoff);
      assert.equal(cache.tail("thread"), null);
      assert.equal(watched[0].details, null);
      assert.equal(watched[0].threadId, "part3");
      assert.equal(watched[1].threadId, "other");
      assert.deepEqual(sidebar.messages.at(-1).drafts, ["part3"]);
      if (!visible) chat.show(true);
      await cache.ensure("part3", async () => [event("new", { thread_id: "part3" })]);
      watched[0].details = { events: [], transcript: "unchanged" };
      handlers.event(event("late", { thread_id: "thread" }));
      handlers.snapshot(handoff);
      assert.equal(panel.title, "Test 3");
      assert.equal(panel.reveals, 0);
      assert.equal(calls.filter((c: unknown[]) => c[0] === "createWebviewPanel").length, 0);
      assert.equal(chat.messages.at(-1).snapshot.selectedThreadId, "part3");
      assert.deepEqual(ids(chat.messages.at(-1).snapshot.details.events), ["new"]);
      assert.equal(chat.messages.some(m => m.type === "threadEvents"), false);
      assert.equal(chat.receive.length, 1);
      assert.equal(other.messages.at(-1).snapshot.selectedThreadId, "other");
    } finally { provider.dispose(); }
  }
});

test("restoring a running task follows the successor while opening history stays on the archive", async () => {
  for (const followContinuation of [true, false]) {
    const { provider, controller, handlers, snapshot } = await providerWithCache();
    const window = fakeView();
    const panel = Object.assign(makePanel(window), { title: "" });
    const handoff = { ...snapshot, threads: [
      { id: "thread", title: "Previous part", handoff_state: "continued" },
      { id: "next", title: "Current part", continued_from: "thread" },
    ] };
    try {
      controller.currentSnapshot = handoff;
      provider.restorePanel(panel, { threadId: "thread", followContinuation });
      handlers.snapshot(handoff);
      assert.equal(panel.title, followContinuation ? "Current part" : "Previous part");
    } finally { provider.dispose(); }
  }
});
