import assert from "node:assert/strict";
import test from "node:test";
import { reportedTokens, summarize, textStatistics, tokenCount } from "../chatStatistics";
import type { AgentThreadEvent } from "../node/types";

function event(turn_id: string, ms: number, reply = false, usage?: unknown): AgentThreadEvent {
  return { id: String(ms), thread_id: "chat", turn_id, ts: new Date(ms).toISOString(), text: "example",
    role: reply ? "assistant" : "user", kind: reply ? "assistant_text" : "user_message", data: { usage } };
}

test("chat usage keeps missing reports distinct from zero and partial totals", () => {
  for (const bad of [undefined, null, NaN, -1, 0.1, "123", Infinity]) assert.equal(reportedTokens(bad, 0), undefined);
  const none = textStatistics("old", [], true);
  assert.equal(tokenCount(none), null);
  assert.equal(none.messages, null);
  const zero = textStatistics("new", [event("t", 0), event("t", 1, true, reportedTokens(0, 0))], false);
  assert.equal(tokenCount(zero), 0);
  assert.equal(zero.partial, false);
  assert.equal(summarize([zero, none]).partial, true);
  assert.equal(tokenCount(summarize([none])), null);
});

test("chat totals count each completed reply once and skip idle gaps", () => {
  const part = textStatistics("chat", [
    event("a", 0), event("a", 500, true, reportedTokens(9, 5)), event("a", 700, true, reportedTokens(9, 5)),
    event("b", 60000), event("b", 61000, true), event("c", 64000), event("c", 64200, true, reportedTokens(7, 4))
  ], false);
  assert.equal(part.partial, true);
  assert.deepEqual([part.input, part.output, part.active_ms, part.messages], [16, 9, 1700, 3]);
  const all = summarize([part, textStatistics("second", [event("a", 0), event("a", 100, true, reportedTokens(1, 2))], false)]);
  assert.deepEqual([tokenCount(all), all.partial, all.active_ms, all.messages, all.tools], [28, true, 1800, 4, null]);
});
