import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import { build } from "esbuild";
import { assistantMessageText } from "../chatMessage";

type BuildTranscriptItems = (input: any) => Array<any>;
type ReconcilePendingMessages = (input: any) => Array<any>;
type TranscriptModule = {
  buildTranscriptItems: BuildTranscriptItems;
  reconcilePendingMessages: ReconcilePendingMessages;
};

async function loadTranscriptModule(): Promise<TranscriptModule> {
  const dir = mkdtempSync(path.join(tmpdir(), "octoai-infinite-transcript-"));
  const outfile = path.join(dir, "transcript.cjs");
  await build({
    entryPoints: [path.resolve(__dirname, "../../webview/src/transcript.ts")],
    outfile,
    bundle: true,
    platform: "node",
    format: "cjs",
    logLevel: "silent",
  });
  const mod = await import(pathToFileURL(outfile).href);
  rmSync(dir, { recursive: true, force: true });
  return {
    buildTranscriptItems: mod.buildTranscriptItems as BuildTranscriptItems,
    reconcilePendingMessages:
      mod.reconcilePendingMessages as ReconcilePendingMessages,
  };
}

test("a deferred follow-up stays visible exactly once while waiting for quota", async () => {
  const { buildTranscriptItems } = await loadTranscriptModule();
  const message = 'Add timezones\n\n<octoai-attachments>[{"name":"demo.txt","mime":"text/plain","data":"YWJj"}]</octoai-attachments>';
  const input = {
    thread: { id: "chat", status: "waiting_for_limit" }, events: [], activities: [], cloudRuns: [],
    queued: [{ id: "q", message, client_message_id: "c", echo_user_message: true }],
  };
  const rows = buildTranscriptItems(input);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].text, "Waiting for quota");
  assert.equal(rows[0].detail, "Add timezones\n📎 demo.txt");
  assert.equal(buildTranscriptItems({ ...input, pending: [{ id: "c", text: message }] }).length, 1);
  const event = { id: "e", kind: "user_message", role: "user", text: message, client_message_id: "c" };
  assert.equal(buildTranscriptItems({ ...input, events: [event] }).length, 1);
  assert.deepEqual(buildTranscriptItems({ ...input, queued: [] }), []);
});

test("the final task status stays hidden at every stream boundary and after completion", () => {
  for (const status of ["DONE", "CONTINUE", "BLOCKED"]) {
    const marker = `[[OCTOAI:${status}]]`;
    for (let n = 1; n <= marker.length; n++) {
      const data = { streaming: true };
      const partial = marker.slice(0, n);
      assert.equal(assistantMessageText({ text: "Готово\r\n\r\n" + partial, data }), "Готово");
      assert.equal(assistantMessageText({ text: partial, data }), "");
    }
    for (const data of [{ streaming: false }, {}, null]) {
      assert.equal(assistantMessageText({ text: "Готово\n  " + marker + "  \r\n", data }), "Готово");
      assert.equal(assistantMessageText({ text: marker, data }), "");
    }
  }
  assert.equal(assistantMessageText({ text: "Answer\n[[OCTOAI:BLO", data: { incomplete: true } }), "Answer");
  assert.equal(assistantMessageText({ text: "Answer\n[[OCTOAI:DONE]]\n[[OCTOAI:DONE]]", data: {} }), "Answer");
});

test("status detection leaves Markdown, examples, other tags and unfinished code intact", () => {
  const marker = "[[OCTOAI:DONE]]";
  for (const text of [
    "Example " + marker, marker + "\nmore text", "`" + marker + "`", "[[OCTOAI:OTHER]]",
    "[[Other link]]", "[link](file.md)\n", "    " + marker, "\t" + marker,
    "```txt\n" + marker, "~~~\n" + marker, "````\n```\n" + marker,
    "~~~\n```\n" + marker, "```\n" + marker + "\n```\n",
  ]) {
    for (const streaming of [true, false]) assert.equal(assistantMessageText({ text, data: { streaming } }), text);
  }
  const example = "```txt\n" + marker + "\n```";
  assert.equal(assistantMessageText({ text: example + "\n" + marker, data: {} }), example);
  assert.equal(assistantMessageText({ text: "[[OCTO", data: { streaming: false } }), "[[OCTO");
});

test("transcript filters only assistant replies, drops empty rows and keeps the original events", async () => {
  const { buildTranscriptItems } = await loadTranscriptModule();
  const marker = "[[OCTOAI:DONE]]";
  const event = (id: string, role: string, kind: string, text: string) =>
    Object.freeze({ id, role, kind, text, data: {}, ts: "2026-07-09T00:00:00Z" });
  const events = [
    event("u", "user", "message", marker),
    event("a", "assistant", "assistant_text", "Result\n" + marker),
    event("b", "assistant", "message", marker),
    event("c", "assistant", "assistant_text", ""),
    event("d", "assistant", "message", "Another reply\n[[OCTOAI:CONTINUE]]"),
    event("t", "tool", "tool_result", marker),
  ];
  const rows = () => buildTranscriptItems({ events, thread: null, activities: [], queued: [], cloudRuns: [] });
  const visible = rows();
  assert.deepEqual(visible.map(row => row.event.text), [marker, "Result", "Another reply", marker]);
  assert.equal(events[1].text, "Result\n" + marker);
  assert.equal(rows()[1].event, visible[1].event);
});

test("transcript builder collapses noisy rate-limit lifecycle rows", async () => {
  const { buildTranscriptItems } = await loadTranscriptModule();
  const items = buildTranscriptItems({
    thread: {
      id: "t1",
      preferred_agent: "codex",
      original_agent: "codex",
      fallback_agent: "claude_code",
      limit_reset_at: null,
    },
    activities: [],
    queued: [],
    cloudRuns: [],
    events: [
      {
        id: "u1",
        role: "user",
        kind: "user_message",
        text: "Can you give it a pink theme please.",
        data: {},
        ts: "2026-07-09T00:00:00Z",
      },
      {
        id: "s1",
        role: "system",
        kind: "session_started",
        text: null,
        data: {},
        ts: "2026-07-09T00:00:01Z",
      },
      {
        id: "l1",
        role: "system",
        kind: "usage_limit",
        text: "Usage limit reached",
        data: {},
        ts: "2026-07-09T00:00:02Z",
      },
      {
        id: "e1",
        role: "system",
        kind: "session_ended",
        text: "Interrupted",
        data: { status: "interrupted" },
        ts: "2026-07-09T00:00:03Z",
      },
      {
        id: "u2",
        role: "user",
        kind: "user_message",
        text: "Can you give it a pink theme please.",
        data: {},
        ts: "2026-07-09T00:00:04Z",
      },
    ],
  });

  assert.equal(items.filter((item) => item.type === "event" && item.event.role === "user").length, 1);
  assert.equal(items.some((item) => item.type === "event" && item.event.kind === "session_started"), false);
  assert.equal(items.some((item) => item.type === "event" && item.event.kind === "session_ended"), false);
  assert.equal(items.some((item) => item.type === "event" && item.event.kind === "usage_limit"), false);
  assert.equal(
    items.some(
      (item) =>
        item.type === "transition" &&
        item.text === "Codex rate-limited, switching to Claude",
    ),
    true,
  );
});

test("a limit and the switch it caused read as one notice, after the message that hit it", async () => {
  const { buildTranscriptItems } = await loadTranscriptModule();
  const items = buildTranscriptItems({
    thread: {
      id: "t1",
      preferred_agent: "codex",
      original_agent: "codex",
      fallback_agent: "claude_code",
      limit_reset_at: null,
    },
    queued: [],
    cloudRuns: [],
    // The daemon runs its preflight limit check while starting the turn, so both
    // activities are stamped before the user message they belong to.
    activities: [
      {
        id: "a1",
        kind: "thread.agent_limited",
        payload: { agent: "codex", reason: "preflight", reset_at: "2026-07-09T16:26:00Z" },
        ts: "2026-07-09T00:00:00Z",
      },
      {
        id: "a2",
        kind: "thread.fallback_started",
        payload: {
          from: "codex",
          to: "claude_code",
          reason: "known_limited",
          reset_at: "2026-07-09T16:26:00Z",
        },
        ts: "2026-07-09T00:00:01Z",
      },
    ],
    events: [
      {
        id: "u1",
        role: "user",
        kind: "user_message",
        text: "Ship the pink theme.",
        data: {},
        ts: "2026-07-09T00:00:02Z",
      },
      {
        id: "a1r",
        role: "assistant",
        kind: "message",
        text: "On it.",
        data: {},
        ts: "2026-07-09T00:00:09Z",
      },
    ],
  });

  const transitions = items.filter((item) => item.type === "transition");
  assert.equal(transitions.length, 1);
  assert.equal(transitions[0].text, "Codex rate-limited, switching to Claude");

  const order = items.map((item) =>
    item.type === "transition" ? "transition" : item.event.role,
  );
  assert.deepEqual(order, ["user", "transition", "assistant"]);
});

test("the limit notice trails the optimistic message it belongs to, before the event persists", async () => {
  const { buildTranscriptItems } = await loadTranscriptModule();
  // The window between sending and the daemon persisting the user message: the
  // bubble is still optimistic, so the notice has no event to anchor to. It must
  // already sort below it, or it renders above and jumps a second later.
  const items = buildTranscriptItems({
    thread: {
      id: "t1",
      preferred_agent: "codex",
      fallback_agent: "claude_code",
      limit_reset_at: null,
    },
    queued: [],
    cloudRuns: [],
    events: [],
    pending: [{ id: "p1", text: "Ship the pink theme.", firstTurn: false }],
    activities: [
      {
        id: "a1",
        kind: "thread.fallback_started",
        payload: { from: "codex", to: "claude_code", reason: "known_limited" },
        ts: "2026-07-09T00:00:01Z",
      },
    ],
  });

  assert.deepEqual(
    items.map((item) => item.type),
    ["pending", "transition"],
  );
});

test("the notice stays under the optimistic bubble after its twin persists", async () => {
  const { buildTranscriptItems } = await loadTranscriptModule();
  // On the first turn the view keeps the optimistic bubble and hides the persisted
  // twin until assistant output starts. The bubble must hold the twin's place, or
  // the notice anchors to the hidden event and renders above the bubble, then jumps
  // below it once the bubble is dropped.
  const items = buildTranscriptItems({
    thread: {
      id: "t1",
      preferred_agent: "codex",
      fallback_agent: "claude_code",
      limit_reset_at: null,
    },
    queued: [],
    cloudRuns: [],
    pending: [{ id: "c1", text: "Ship the pink theme.", firstTurn: true }],
    activities: [
      {
        id: "a1",
        kind: "thread.fallback_started",
        payload: { from: "codex", to: "claude_code", reason: "known_limited" },
        ts: "2026-07-09T00:00:01Z",
      },
    ],
    events: [
      {
        id: "u1",
        role: "user",
        kind: "user_message",
        text: "Ship the pink theme.",
        client_message_id: "c1",
        data: { client_message_id: "c1" },
        ts: "2026-07-09T00:00:02Z",
      },
    ],
  });

  // The persisted twin is not rendered twice, and the notice trails the bubble.
  assert.deepEqual(
    items.map((item) => item.type),
    ["pending", "transition"],
  );
});

test("a completed switch-back reports the outcome only", async () => {
  const { buildTranscriptItems } = await loadTranscriptModule();
  const items = buildTranscriptItems({
    thread: { id: "t1", preferred_agent: "codex", limit_reset_at: null },
    queued: [],
    cloudRuns: [],
    events: [],
    activities: [
      {
        id: "a1",
        kind: "thread.switchback_started",
        payload: { from: "claude_code", to: "codex" },
        ts: "2026-07-09T00:00:00Z",
      },
      {
        id: "a2",
        kind: "thread.switchback_completed",
        payload: { agent: "codex" },
        ts: "2026-07-09T00:00:01Z",
      },
    ],
  });

  const transitions = items.filter((item) => item.type === "transition");
  assert.equal(transitions.length, 1);
  assert.equal(transitions[0].text, "Back on Codex");
});

test("a switch-back still in flight says so", async () => {
  const { buildTranscriptItems } = await loadTranscriptModule();
  const items = buildTranscriptItems({
    thread: { id: "t1", preferred_agent: "codex", limit_reset_at: null },
    queued: [],
    cloudRuns: [],
    events: [],
    activities: [
      {
        id: "a1",
        kind: "thread.switchback_started",
        payload: { from: "claude_code", to: "codex" },
        ts: "2026-07-09T00:00:00Z",
      },
    ],
  });

  const transitions = items.filter((item) => item.type === "transition");
  assert.equal(transitions.length, 1);
  assert.equal(transitions[0].text, "Codex is available again, switching back");
});

test("a run that stopped tells why, and an outage takes only two rows", async () => {
  const { buildTranscriptItems } = await loadTranscriptModule();
  const at = (minute: number) => `2026-07-09T00:${String(minute).padStart(2, "0")}:00Z`;
  const event = (minute: number, kind: string, text: string, data: any = {}, role = "system") => ({ id: `e${minute}`, role, kind, text, data, ts: at(minute) });
  const retry = (minute: number) => ({ id: `a${minute}`, kind: "thread.retry_scheduled", payload: { agent: "codex", retry_at: at(minute + 2) }, ts: at(minute) });
  const build = (events: any[], activities: any[] = []) =>
    buildTranscriptItems({ thread: { id: "t1", preferred_agent: "codex", limit_reset_at: null }, queued: [], cloudRuns: [], events, activities })
      .map((item) => [item.type, item.type === "event" ? item.event.text : item.text, item.tone]);
  const user = event(0, "user_message", "Fix the bug", {}, "user");

  // A final failure is red. Bookkeeping stays out of the chat, and so does the
  // error of a refused account, which has a notice of its own.
  assert.deepEqual(
    build([user, event(1, "session_started", ""), event(2, "error", "The model does not exist", { retryable: false }), event(3, "session_ended", "Failed", { status: "failed" }), event(4, "error", "Your refresh token was revoked", { retryable: false, account_problem: "sign_in" })]),
    [["event", "Fix the bug", undefined], ["failure", "The model does not exist", "danger"]],
  );
  assert.deepEqual(build([event(1, "awaiting_approval", "1 action blocked")]), [["failure", "1 action blocked", "warning"]]);

  const busy = (minute: number) => event(minute, "error", "High demand", { retryable: true });
  const rows = build([user, busy(1), busy(10), busy(20), event(30, "assistant_text", "Done", {}, "assistant"), busy(40)], [retry(2), retry(11), retry(21), retry(41)]);
  assert.deepEqual(rows.map(([type]) => type), ["event", "failure", "transition", "event", "failure", "transition"]);
  assert.equal(rows[1][2], "warning");
  assert.match(rows[2][1], /^Trying again at \d{1,2}:23/);
  assert.match(rows[5][1], /^Trying again at \d{1,2}:43/);

  // Once Infinite AI Workflow gives up, nothing promises another try.
  const end = build([user, busy(1), busy(10), event(12, "error", "The chat waits for you now.", { retryable: true })], [retry(2), retry(11)]);
  assert.deepEqual(end.map(([, text]) => text), ["Fix the bug", "The chat waits for you now."]);
});

test("a limit with no follow-up still reports itself", async () => {
  const { buildTranscriptItems } = await loadTranscriptModule();
  const items = buildTranscriptItems({
    thread: { id: "t1", preferred_agent: "codex", limit_reset_at: null },
    queued: [],
    cloudRuns: [],
    activities: [
      {
        id: "a1",
        kind: "thread.agent_limited",
        payload: { agent: "codex", reset_at: "2026-07-09T16:26:00Z" },
        ts: "2026-07-09T00:00:05Z",
      },
    ],
    events: [
      {
        id: "u1",
        role: "user",
        kind: "user_message",
        text: "Ship the pink theme.",
        data: {},
        ts: "2026-07-09T00:00:00Z",
      },
    ],
  });

  const transitions = items.filter((item) => item.type === "transition");
  assert.equal(transitions.length, 1);
  assert.equal(transitions[0].text, "Codex rate-limited");
  // Rendered in the viewer's timezone, so only assert the shape.
  assert.match(transitions[0].detail, /^Resets at \d{1,2}:\d{2}/);
});

test("future messages and service retries never appear as sent messages", async () => {
  const { buildTranscriptItems } = await loadTranscriptModule();
  const items = buildTranscriptItems({
    thread: null,
    events: [],
    activities: [],
    cloudRuns: [],
    queued: [
      { id: "q1", message: "visible follow-up", echo_user_message: true },
      { id: "q2", message: "silent carryover", echo_user_message: false },
    ],
  });

  assert.deepEqual(items, []);
});

test("pending messages reconcile by stable client id without duplicate text matching", async () => {
  const { reconcilePendingMessages } = await loadTranscriptModule();
  const pending = [
    { id: "cm-hi-1", text: "hi" },
    { id: "cm-hi-2", text: "hi" },
  ];

  const remaining = reconcilePendingMessages({
    pending,
    selectedStatus: "running",
    queued: [],
    events: [
      {
        id: "u1",
        role: "user",
        kind: "user_message",
        text: "hi",
        client_message_id: "cm-hi-1",
        data: {},
        ts: "2026-07-09T00:00:00Z",
      },
    ],
  });

  assert.deepEqual(remaining, [{ id: "cm-hi-2", text: "hi" }]);
});

test("pending messages reconcile queued turns and legacy data ids", async () => {
  const { reconcilePendingMessages } = await loadTranscriptModule();
  const pending = [
    { id: "cm-queued", text: "queued follow-up" },
    { id: "cm-data", text: "persisted event" },
    { id: "cm-next", text: "keep me" },
  ];

  const remaining = reconcilePendingMessages({
    pending,
    selectedStatus: "running",
    queued: [
      {
        id: "q1",
        message: "queued follow-up",
        echo_user_message: true,
        client_message_id: "cm-queued",
      },
    ],
    events: [
      {
        id: "u1",
        role: "user",
        kind: "user_message",
        text: "persisted event",
        data: { client_message_id: "cm-data" },
        ts: "2026-07-09T00:00:00Z",
      },
    ],
  });

  assert.deepEqual(remaining, [{ id: "cm-next", text: "keep me" }]);
});

test("first-turn optimistic bubble stays stable until assistant output begins", async () => {
  const { reconcilePendingMessages } = await loadTranscriptModule();
  const pending = [
    { id: "cm-first", text: "Start this", firstTurn: true },
  ];
  const userEvent = {
    id: "u1",
    role: "user",
    kind: "user_message",
    text: "Start this",
    client_message_id: "cm-first",
    data: {},
    ts: "2026-07-09T00:00:00Z",
  };

  assert.deepEqual(
    reconcilePendingMessages({
      pending,
      selectedStatus: "running",
      queued: [],
      events: [userEvent],
    }),
    pending,
  );
  assert.deepEqual(
    reconcilePendingMessages({
      pending,
      selectedStatus: "running",
      queued: [],
      events: [
        userEvent,
        {
          id: "a1",
          role: "assistant",
          kind: "assistant_text",
          text: "On it",
          data: { streaming: true },
          ts: "2026-07-09T00:00:01Z",
        },
      ],
    }),
    [],
  );
});

test("public form answers appear once in order, even when the tool is reported after the answer", async () => {
  const { buildTranscriptItems } = await loadTranscriptModule();
  const reply = { id:"answer", role:"system", kind:"question_answered", turn_id:"turn",
    ts:"2026-07-12T00:00:02Z", data:{ answers:[{ question:"Sections?", values:["East, West","Totals"] }] } };
  const tool = { id:"tool", turn_id:"turn", role:"tool", kind:"tool_use", text:"request_user_input",
    ts:"2026-07-12T00:00:03Z", data:{input:{questions:[
      {question:"Sections?",options:[{label:"Totals"}]}, {question:"Private",isSecret:true},
    ]}} };
  const history = (events: unknown[]) => buildTranscriptItems({
    thread:null, activities:[], queued:[], cloudRuns:[], events,
  });
  const events = [
    { ...reply, id:"asked", role:"assistant", kind:"question_asked", text:"Sections?", data:null },
    { ...reply, id:"done", role:"assistant", kind:"assistant_text", text:"Done", ts:"2026-07-12T00:00:04Z" },
    { ...reply, id:"hidden", kind:"provider_prompt" },
  ];
  assert.deepEqual(history([reply,...events]).map(item => item.type), ["answers","event"]);
  for (const pair of [[reply,tool], [tool,reply]]) {
    const items = history([...events,...pair]);
    assert.deepEqual(items.map(i => i.type), ["answers","event"]);
    assert.deepEqual(items[0].rows, [{ question:"Sections?", values:["East, West","Totals"],
      options:[{label:"Totals",description:""}] }]);
  }
  assert.equal(history([reply,{...tool,turn_id:"another"}]).length,2);
  assert.equal(history([reply,{...tool,text:"request_user_input_async"}]).length,2);
  assert.equal(history([{...reply,data:null,text:"unknown system payload"}]).length,0);
});

test("transcript never renders system envelopes and restores slash command text", async () => {
  const { buildTranscriptItems } = await loadTranscriptModule();
  const items = buildTranscriptItems({
    thread: null,
    activities: [],
    queued: [],
    cloudRuns: [],
    events: [
      {
        id: "u1",
        role: "user",
        kind: "user_message",
        text: "Create an implementation plan for this.\n\nRequest:\nAdd login",
        data: {},
        ts: "2026-07-12T00:00:00Z",
      },
      {
        id: "s1",
        role: "system",
        kind: "provider_prompt",
        text: "secret system prompt",
        data: {},
        ts: "2026-07-12T00:00:01Z",
      },
    ],
  });
  assert.equal(items.length, 1);
  assert.equal(items[0].event.text, "/plan Add login");
});
