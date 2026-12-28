import assert from "node:assert/strict";
import test from "node:test";
import { packMessage } from "../chatMessage";
import { promptTexts } from "../promptHistory";
import { earlierPrompts, TRANSCRIPT_PAGE } from "../node/transcriptCache";
import type { AgentThread, AgentThreadEvent } from "../node/types";

function message(id: string, text: string, thread_id = "current", role = "user", kind = "user_message"): AgentThreadEvent {
  return { id, thread_id, text, role, kind, turn_id: id, data: {}, ts: new Date().toISOString() };
}

test("prompt history keeps repeated sends and excludes other chats, answers, internal events and attachment data", () => {
  const file = { id: "1", name: "test.txt", mime: "text/plain", data: "YQ==" };
  assert.deepEqual(promptTexts("current", [
    message("1", "same"), message("2", "same"), message("3", "foreign", "other"),
    message("4", "reply", "current", "assistant", "message"),
    message("5", "value", "current", "user", "question_answered"),
    message("6", "internal", "current", "system"), message("7", " "),
    message("8", packMessage("", [file])), message("9", packMessage("line 1\r\nline 2", [file])),
    message("10", "legacy", "current", "user", "message"),
  ]), ["legacy", "line 1\nline 2", "same", "same"]);
});

const threads = [
  { id: "old", project_id: "one", handoff_state: "continued" },
  { id: "current", project_id: "one", continued_from: "old" },
  { id: "other", project_id: "one" },
  { id: "foreign", project_id: "two", continued_from: "old" },
] as AgentThread[];

test("history skips tool-only pages, keeps page boundaries and follows only earlier parts of this chat", async () => {
  const events = [
    message("a", "first"), message("b", "second"),
    ...Array.from({ length: TRANSCRIPT_PAGE * 2 - 1 }, (_, i) => message(String(i), "output", "current", "tool", "tool_use")),
    message("end", "visible"),
  ];
  const fetch = async (id: string, {before, limit}: {before?: string | null; limit: number}) => {
    if (id === "old") return [message("x", "earlier part", id)];
    assert.equal(id, "current");
    const end = events.findIndex(e => e.id === before);
    assert.ok(end > 0);
    return events.slice(Math.max(0, end - limit), end);
  };
  const read = (partId: string, before: string | null) => earlierPrompts(threads, "current", {partId, before}, fetch);
  assert.deepEqual(await read("current", "end"), {texts: ["second"], older: {partId: "current", before: "b"}});
  assert.deepEqual(await read("current", "b"), {texts: ["first"], older: {partId: "current", before: null}});
  assert.deepEqual(await read("current", null), {texts: ["earlier part"], older: null});
  for (const id of ["other", "foreign", "missing"]) {
    assert.deepEqual(await read(id, "end"), {texts: [], older: null});
  }
});
