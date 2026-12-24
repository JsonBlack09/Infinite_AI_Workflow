import assert from "node:assert/strict";
import test from "node:test";
import { packMessage } from "../chatMessage";
import { TRANSCRIPT_PAGE } from "../node/transcriptCache";
import { bundle } from "./support";

const stub = `
const calls = { path: "chat.md" };
module.exports = {
  calls, Uri: { file: v => v, joinPath: (_, name) => ({ path: name }) }, ProgressLocation: { Notification: 1 },
  window: {
    showSaveDialog: async options => {
      calls.pathSuggestion = options.defaultUri.path;
      if (!calls.cancelSave) return { path: calls.path, with: v => v };
    },
    withProgress: async (_, action) => action(null, { isCancellationRequested: !!calls.cancel }),
    showInformationMessage: async text => { calls.info = text; },
  },
  workspace: { fs: {
    writeFile: async (_, data) => { calls.staged = data; }, readFile: async () => calls.staged,
    rename: async () => { calls.saved = calls.staged.toString(); }, delete: async () => { delete calls.staged; },
  } },
};`;

async function setup() {
  const mod = await bundle("src/node/chatExport.ts", stub);
  const calls = mod.vscodeCalls;
  return { vscodeCalls: calls, exportChat: (client: unknown, threadId: string) =>
    mod.exportChat(client, threadId, async () => calls.cancelScope ? undefined : { kind: "parts", all: !calls.partOnly }) };
}

function clientFixture() {
  const calls: string[] = [];
  const first = { id: "first", title: "Start", handoff_state: "continued", project_id: "one" };
  const last = { id: "last", title: "Plan / next?", continued_from: "first", project_id: "one" };
  const foreign = { id: "foreign", continued_from: "first", project_id: "other" };
  const event = (id: string, thread_id: string, kind: string, text: string) => ({
    id, thread_id, kind, text, ts: "2026-01-02T03:04:05Z", data: { private: "excluded" },
  });
  const firstText = packMessage("Привет", [{ id: "file", name: "scan.pdf", data: "JVBERi0xLjc=", mime: "application/pdf" }]);
  const tail = Array.from({ length: TRANSCRIPT_PAGE - 1 }, (_, index) => event(String(index), "last", "tool_result", "excluded"));
  tail.push(event("answer", "last", "assistant_text", "Done **now**"));
  return {
    calls, listAgentThreads: async () => [last, foreign, first],
    listThreadEvents: async (id: string, page: { before?: string }) => {
      calls.push(id);
      if (id === "first") return [event("original", id, "user_message", firstText)];
      assert.equal(id, "last");
      return page.before ? [event("question", id, "question_answered", "Choice A")] : tail;
    },
  };
}

test("chat export includes older pages and linked parts in order, never other chats or raw events", async () => {
  const { exportChat, vscodeCalls } = await setup();
  const api = clientFixture();
  await exportChat(api, "last");
  assert.deepEqual(api.calls, ["first", "last", "last"]);
  assert.match(vscodeCalls.saved, /Привет[\s\S]*scan.pdf[\s\S]*Choice A[\s\S]*Done \*\*now\*\*/);
  assert.doesNotMatch(vscodeCalls.saved, /excluded|JVBER|octoai-attachments|tool_result/);
  assert.doesNotMatch(vscodeCalls.pathSuggestion, /[/?]/);
  assert.match(vscodeCalls.info, /3 messages/);
});

test("Markdown and JSON omit assistant status lines and keep user examples", async () => {
  const { exportChat, vscodeCalls } = await setup();
  const api = {
    listAgentThreads: async () => [{ id: "one", title: "Test" }],
    listThreadEvents: async () => [
      { kind: "message", role: "user", text: "[[OCTOAI:DONE]]" },
      { kind: "assistant_text", role: "assistant", text: "Result\n[[OCTOAI:CONTINUE]]" },
      { kind: "message", role: "assistant", text: "[[OCTOAI:BLOCKED]]" },
      { kind: "assistant_text", role: "assistant", text: "~~~\n[[OCTOAI:DONE]]\n~~~" },
    ].map((event, index) => ({ ...event, thread_id: "one", id: String(index), ts: "2026-01-02T03:04:05Z" })),
  };
  for (const path of ["chat.md", "chat.json"]) {
    vscodeCalls.path = path;
    await exportChat(api, "one");
    const saved = vscodeCalls.saved;
    assert.match(vscodeCalls.info, /3 messages/);
    assert.doesNotMatch(saved, /OCTOAI:(CONTINUE|BLOCKED)/);
    assert.equal(saved.match(/\[\[OCTOAI:DONE\]\]/g)?.length, 2);
    if (path.endsWith(".json")) {
      assert.equal(JSON.parse(saved).parts[0].messages[1].text, "Result");
    } else {
      assert.match(saved, /\nResult\n/);
    }
  }
});

test("export from an earlier row can save just that part as JSON", async () => {
  const { exportChat, vscodeCalls } = await setup();
  const api = clientFixture();
  vscodeCalls.partOnly = true;
  vscodeCalls.path = "CHAT.JSON";
  await exportChat(api, "first");
  const file = JSON.parse(vscodeCalls.saved);
  assert.equal(file.format, "octoai-infinite.chat");
  assert.equal(file.parts.length, 1);
  assert.equal(file.parts[0].messages[0].speaker, "You");
  assert.deepEqual(api.calls, ["first"]);
});

test("cancelled, missing and cross-thread exports leave the file untouched", async () => {
  const { exportChat, vscodeCalls } = await setup();
  const api = clientFixture();
  for (const flag of ["cancelScope", "cancelSave", "cancel"]) {
    vscodeCalls[flag] = true;
    await exportChat(api, "first");
    delete vscodeCalls[flag];
  }
  assert.deepEqual(api.calls, []);
  await assert.rejects(exportChat(api, "deleted"), /no longer available/);
  await assert.rejects(exportChat({ ...api, listThreadEvents: async () => [{ thread_id: "foreign" }] }, "first"), /changed/);
  assert.equal(vscodeCalls.staged, undefined);
});
