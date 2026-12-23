import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { buildSync } from "esbuild";

const dir = mkdtempSync(path.join(tmpdir(), "octoai-pilot-"));
const outfile = path.join(dir, "autopilot.cjs");
buildSync({
  entryPoints: [path.resolve(__dirname, "../../webview/src/autopilot.ts")],
  outfile, bundle: true, platform: "node", format: "cjs",
});
const { defaults, deadline, localTime, prepare, presets, pilotStatus } = require(outfile);
rmSync(dir, { recursive: true, force: true });

test("Autopilot starts disabled and its night preset uses independent time and run limits", () => {
  const [questions, autonomous, night] = presets(true);
  assert.equal(questions.follow_up, false);
  assert.equal(questions.skip_questions, true);
  assert.equal(autonomous.enabled, false);
  assert.equal(autonomous.max_runs, null);
  assert.equal(autonomous.until, null);
  assert.equal(autonomous.strategy, "until_done");
  assert.equal(autonomous.delay_secs, 10);
  assert.equal(night.max_runs, null);
  assert.equal(localTime(night.until), "08:00");
  assert.equal(night.keep_awake, true);
  assert.equal(presets(false)[2].keep_awake, false);
});

test("expired profiles use the next local time and retain custom prompts", () => {
  const now = new Date(2026, 11, 23, 8, 0);
  const old = { ...defaults, until: new Date(2026, 11, 22, 8, 0).toISOString(), skip_prompt: "Мой ответ", max_runs: 8 };
  const enabled = prepare(old, true, now);
  assert.equal(enabled.until, new Date(2026, 11, 24, 8, 0).toISOString());
  assert.equal(enabled.skip_prompt, old.skip_prompt);
  assert.equal(enabled.max_runs, 8);
  assert.equal(old.enabled, false);
  assert.equal(deadline("08:01", now), new Date(2026, 11, 23, 8, 1).toISOString());
});

test("approvals and quota waits take priority over a timer", () => {
  const state = { config: { enabled: true }, phase: "change", due_at: new Date(10500).toISOString() };
  assert.equal(pilotStatus(null, state, 1000), "Changing approach in 10s");
  assert.equal(pilotStatus({ needs_approval: true }, state, 1000), "Waiting for approval");
  assert.equal(pilotStatus({ status: "waiting_for_limit" }, state, 1000), "Waiting for quota");
  assert.equal(pilotStatus({ status: "waiting_for_network" }, state, 1000), "Waiting for network");
  assert.equal(pilotStatus(null, { config: defaults, phase: "stalled" }, 1000), "No progress");
});
