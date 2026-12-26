import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { once } from "node:events";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { currentTarget } from "./daemon-targets.mjs";

// Exercises the packaged binary and TypeScript wire client in disposable storage.
// The optional rotation test only talks to loopback and uses disposable vault entries.
const require = createRequire(import.meta.url);
const { DaemonClient } = require("../out/node/daemonClient.js");
const dataDir = await mkdtemp(path.join(os.tmpdir(), "octoai-infinite-daemon-smoke-"));
const binary = process.env.AM_DAEMON_BINARY || path.resolve("bin", currentTarget(), process.platform === "win32" ? "am-daemon.exe" : "am-daemon");
let child, client;
const daemonEnv = { ...process.env, OCTOAI_INFINITE_DATA_DIR: dataDir, OCTOAI_INFINITE_DAEMON_PORT: "0" };
async function connect() {
  child = spawn(binary, [], { windowsHide: true, stdio: "ignore", env: daemonEnv });
  const deadline = Date.now() + 30_000;
  let endpoint;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Daemon exited: ${child.exitCode}`);
    try { endpoint = JSON.parse(await readFile(path.join(dataDir, "daemon.json"), "utf8")); break; } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.ok(endpoint, "daemon must publish an endpoint");
  client = await DaemonClient.connect(endpoint.port, endpoint.token);
  await client.ping();
}
async function stop() {
  client?.dispose();
  if (child && child.exitCode === null) { const exited = once(child, "exit"); child.kill(); await exited; }
  await rm(path.join(dataDir, "daemon.json"), { force: true });
}
async function withApiProfiles(server, options, run) {
  const profiles = ["openai", "responses"].map(label => ({
    id: "smoke-" + randomUUID(), label, agent: "model_api", enabled: true, use_credits: false, auth_mode: "api_key",
  }));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const endpoint = "http://127.0.0.1:" + server.address().port;
  try {
    // Keep auto-discovered accounts out of this isolated run.
    await client.setLimitPolicy({ ...await client.getLimitPolicy(), accounts: profiles, dismissed_system_accounts: ["codex", "claude_code"] });
    for (const profile of profiles) {
      await client.setProviderAccountToken(profile.id, JSON.stringify({
        endpoint: endpoint + options.path, model: "loopback-model", protocol: profile.label,
        key: "test-only", tools: options.tools,
      }));
    }
    await run(profiles);
  } finally {
    server.close();
    const failures = [];
    for (const profile of profiles) {
      try { await client.deleteProviderAccount(profile.id); } catch { failures.push(profile.id); }
    }
    assert.deepEqual(failures, [], "could not remove smoke profiles");
  }
}

async function checkApiRotation() {
  const requests = [];
  const server = createServer(async (req, res) => {
    let data = "";
    for await (const chunk of req) data += chunk;
    requests.push({ path: req.url, body: data });
    if (req.url === "/v1/chat/completions") {
      res.writeHead(429, { "Retry-After": "120" }).end("temporary limit");
    } else {
      res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({
        output: [{ type: "message", content: [{ type: "output_text", text: "Loopback reply" }] }],
        usage: { input_tokens: 39, output_tokens: 2 },
      }));
    }
  });
  await withApiProfiles(server, { path: "/v1", tools: false }, async profiles => {
    await stop();
    await connect();
    const accounts = await client.providerAccountStatuses();
    assert.equal(accounts.length, 2);
    assert.ok(accounts.every(a => a.authenticated && a.agent === "model_api"));
    assert.doesNotMatch(JSON.stringify(await client.getLimitPolicy()), /test-only|loopback-model|127\.0\.0\.1/);
    const thread = await client.createAgentThread({
      title: "Rotation smoke", preferred_agent: "model_api", pinned_account_id: profiles[0].id,
      rotate_accounts: true, rotation_strategy: "in_order",
    });
    await client.sendThreadMessage(thread.id, "model_api", "read_only", "Remember my test request");
    const deadline = Date.now() + 40_000;
    let next;
    while (Date.now() < deadline) {
      next = (await client.listAgentThreads()).find(t => t.continued_from === thread.id);
      if (next?.status === "review") break;
      await new Promise(resolve => setTimeout(resolve, 300));
    }
    assert.equal(next?.status, "review");
    assert.equal(next.provider_account_id, profiles[1].id);
    assert.deepEqual(requests.map(r => r.path), ["/v1/chat/completions", "/v1/responses"]);
    assert.ok(requests.every(r => r.body.includes("Remember my test request")));
    assert.ok((await client.listThreadEvents(next.id)).some(e => e.text === "Loopback reply"));
    const stats = await client.chatStatistics([thread.id, next.id], false);
    const usage = stats.find(item => item.id === next.id);
    assert.deepEqual([usage.input, usage.output], [39, 2]);
    assert.equal(stats.find(item => item.id === thread.id).input, null);
    assert.equal(stats.reduce((sum, item) => sum + item.messages, 0), 1);
    assert.equal(usage.estimated_time, false);
    assert.ok((await client.providerAccountStatuses()).find(a => a.id === profiles[0].id)?.reset_at);
    console.log("API profiles survived restart. HTTP 429 switched protocols and preserved the request.");
  });
}

// One chat finishes normally. A second chat exhausts the same account before
// the first receives another message. No retry of the completed job is due.
async function checkCompletedChat() {
  const requests = [];
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    requests.push({ path: req.url, body });
    if (body.includes("Hit quota")) return res.writeHead(429, { "Retry-After": "120" }).end();
    const text = "Calendar ready";
    res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(
      req.url.endsWith("/responses")
        ? { output: [{ type: "message", content: [{ type: "output_text", text }] }] }
        : { choices: [{ message: { role: "assistant", content: text } }] },
    ));
  });
  await withApiProfiles(server, { path: "/v1", tools: false }, async profiles => {
    const waitFor = async (id, status, child = false) => {
      for (let i = 0; i < 160; i++) {
        const found = (await client.listAgentThreads()).find(t => (child ? t.continued_from : t.id) === id);
        if (found?.status === status) return found;
        await new Promise(resolve => setTimeout(resolve, 250));
      }
      assert.fail("Expected chat status " + status);
    };
    const start = async (index, objective, rotate_accounts) => {
      const { id } = await client.createAgentThread({
        title: objective, objective, preferred_agent: "model_api", pinned_account_id: profiles[index].id,
        rotate_accounts, rotation_strategy: "in_order",
      });
      await client.sendThreadMessage(id, "model_api", "read_only", objective);
      return id;
    };
    const follow = (id, message) => client.changeChatQueue(id, null, {
      type: "submit", delivery: "now", agent: "model_api", permission: "read_only",
      message, client_message_id: randomUUID(),
    });
    const first = await start(0, "Build calendar", true);
    await waitFor(first, "review");
    const sibling = await start(0, "Hit quota A", false);
    await waitFor(sibling, "waiting_for_limit");
    const context = await client.chatContext(first);
    assert.match(context, /Build calendar/);
    assert.match(context, /Calendar ready/);
    assert.equal(requests.length, 2);
    await follow(first, "Add timezone support");
    const next = await waitFor(first, "review", true);
    assert.deepEqual(requests.map(r => r.path), ["/v1/chat/completions", "/v1/chat/completions", "/v1/responses"]);
    assert.match(requests[2].body, /Build calendar/);
    assert.match(requests[2].body, /Add timezone support/);
    const other = await start(1, "Hit quota B", false);
    await waitFor(other, "waiting_for_limit");
    await follow(next.id, "Keep this request");
    await waitFor(next.id, "waiting_for_limit");
    assert.equal((await client.listQueuedTurns(next.id)).filter(q => q.message === "Keep this request").length, 1);
    assert.equal(requests.length, 4);
    await assert.rejects(client.deleteChatBranch(next.id, [next.id, sibling], true), /history changed/i);
    assert.ok(await client.getAgentThread(first));
    await client.deleteChatBranch(next.id, [next.id, first], true);
    assert.equal(await client.getAgentThread(first), null);
    assert.equal(await client.getAgentThread(next.id), null);
    assert.ok(await client.getAgentThread(sibling));
    console.log("Completed chat switched once, preserved context, waited at full exhaustion and deleted only its branch.");
  });
}

// Exercise the user-visible "Queue" delivery mode separately from automatic retries.
// Enqueue while the first model is waiting for its tool result, before returning 429.
async function checkQueuedEdit() {
  const file = { path: "rotation.txt" };
  const followUp = "Check the second phase";
  let thread, failure, step = 0;
  const server = createServer(async (req, res) => {
    try {
      let raw = "";
      for await (const chunk of req) raw += chunk;
      const body = JSON.parse(raw);
      const reply = value => res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(value));
      const tool = (name, args) => reply({ output: [{
        type: "function_call", name, arguments: JSON.stringify(args), call_id: "call-" + step,
      }] });
      const done = text => reply({ output: [{ type: "message", content: [{ type: "output_text", text }] }] });
      step++;
      assert.equal(req.url, step <= 2 ? "/chat/completions" : "/responses");
      switch (step) {
        case 1:
          return reply({ choices: [{ message: { role: "assistant", tool_calls: [{
            id: "create", type: "function", function: { name: "edit_file",
              arguments: JSON.stringify({ ...file, old_text: "", new_text: "first phase" }) },
          }] } }] });
        case 2:
          assert.equal(body.messages.at(-1).content, "Edit saved");
          await client.changeChatQueue(thread.id, null, {
            type: "submit", delivery: "after_task", agent: "model_api", permission: "workspace_write",
            message: followUp, client_message_id: randomUUID(),
          });
          assert.equal((await client.getChatQueue(thread.id)).items.length, 1);
          return res.writeHead(429, { "Retry-After": "120" }).end();
        case 3:
          assert.ok(raw.includes(file.path) && raw.includes("Continue the test"));
          assert.ok(!raw.includes(followUp), "future requests must wait for the current task");
          return tool("read_file", file);
        case 4:
          assert.equal(body.input.at(-1).output, "first phase");
          return tool("edit_file", { ...file, old_text: "first phase", new_text: "second phase" });
        case 5:
          assert.equal(body.input.at(-1).output, "Edit saved");
          return tool("read_file", file);
        case 6:
          assert.equal(body.input.at(-1).output, "second phase");
          return done("Task finished");
        case 7:
          assert.ok(raw.includes(followUp));
          return tool("read_file", file);
        case 8:
          assert.equal(body.input.at(-1).output, "second phase");
          return done("Queue finished");
        default:
          assert.fail("Unexpected extra API call");
      }
    } catch (error) {
      failure = error;
      res.writeHead(400).end();
    }
  });
  await withApiProfiles(server, { path: "", tools: true }, async profiles => {
    thread = await client.createAgentThread({
      title: "Queue smoke", preferred_agent: "model_api", pinned_account_id: profiles[0].id,
      rotate_accounts: true, rotation_strategy: "in_order",
    });
    await client.sendThreadMessage(thread.id, "model_api", "workspace_write", "Continue the test", randomUUID());
    const deadline = Date.now() + 40_000;
    while (Date.now() < deadline) {
      if (failure) throw failure;
      const next = (await client.listAgentThreads()).find(t => t.continued_from === thread.id);
      if (step === 8 && next?.status === "review") {
        assert.equal(next.provider_account_id, profiles[1].id);
        assert.deepEqual((await client.getChatQueue(next.id)).items, []);
        const events = await client.listThreadEvents(next.id);
        const stats = await client.chatStatistics([thread.id, next.id], false);
        assert.equal(stats.reduce((sum, item) => sum + item.messages, 0), 2);
        assert.ok(stats.some(item => item.tools && item.files));
        assert.equal(events.filter(e => e.text === "Queue finished").length, 1);
        console.log("Queued request ran once after the resumed edit and read the saved file.");
        return;
      }
      await new Promise(resolve => setTimeout(resolve, 200));
    }
    assert.fail("Timed out after " + step + " API calls during the queue test");
  });
}

// Run a real Codex CLI against a local Responses endpoint. An RPC total alone
// could come from the history fallback even when the live adapter is broken.
async function checkCodexUsage() {
  const { DatabaseSync } = await import("node:sqlite");
  let requests = 0;
  const server = createServer((req, res) => {
    req.resume();
    if (req.method !== "POST" || req.url !== "/v1/responses") {
      res.writeHead(404).end();
      return;
    }
    const id = "msg_" + ++requests;
    const item = { type: "message", id, role: "assistant", status: "completed",
      content: [{ type: "output_text", text: "Done", annotations: [] }] };
    const usage = { input_tokens: 42, output_tokens: 7, total_tokens: 49,
      input_tokens_details: { cached_tokens: 12 }, output_tokens_details: { reasoning_tokens: 2 } };
    const event = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
    res.writeHead(200, { "content-type": "text/event-stream" });
    event("response.created", { response: { id, status: "in_progress" } });
    event("response.output_item.added", { output_index: 0, item: { ...item, content: [] } });
    event("response.output_text.delta", { item_id: id, output_index: 0, content_index: 0, delta: "Done" });
    event("response.output_item.done", { output_index: 0, item });
    event("response.completed", { response: { id, status: "completed", output: [item], usage } });
    res.end();
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const url = "http://127.0.0.1:" + server.address().port;
    const home = path.join(dataDir, "codex");
    await mkdir(home);
    await writeFile(path.join(home, "config.toml"), `model_provider = "demo"
check_for_update_on_startup = false
[model_providers.demo]
name = "demo"
wire_api = "responses"
base_url = "${url}/v1"
requires_openai_auth = false
`);
    for (const key of Object.keys(daemonEnv)) {
      if (/^(OPENAI|ANTHROPIC|CODEX)_/i.test(key)) delete daemonEnv[key];
    }
    Object.assign(daemonEnv, { CODEX_HOME: home, HOME: dataDir, USERPROFILE: dataDir,
      HTTP_PROXY: "http://127.0.0.1:1", HTTPS_PROXY: "http://127.0.0.1:1", NO_PROXY: "127.0.0.1,localhost" });
    await connect();
    const { id } = await client.createAgentThread({ title: "Usage test", preferred_agent: "codex",
      permission: "read_only", model: "gpt-5", local_provider: "ollama", local_base_url: url, rotate_accounts: false });
    const db = new DatabaseSync(path.join(dataDir, "octoai-infinite.db"), { readOnly: true });
    try {
      const actual = db.prepare(`SELECT count(DISTINCT t.agent_session_id) AS sessions,
        sum(l.input_tokens) AS input, sum(l.output_tokens) AS output
        FROM agent_turns t LEFT JOIN usage_ledger l ON l.run_id=t.id WHERE t.thread_id=?`);
      for (const n of [1, 2]) {
        await client.sendThreadMessage(id, "codex", "read_only", "Reply briefly " + n);
        const deadline = Date.now() + 30_000;
        while (true) {
          const turns = await client.listThreadTurns(id);
          if (turns.length === n && turns.every(turn => turn.state === "completed")) break;
          assert.ok(!turns.some(turn => ["failed", "interrupted"].includes(turn.state)), "Codex turn failed");
          assert.ok(Date.now() < deadline, "Codex turn timed out");
          await new Promise(resolve => setTimeout(resolve, 200));
        }
        assert.equal(requests, n);
        assert.deepEqual({ ...actual.get(id) }, { sessions: 1, input: n * 42, output: n * 7 });
        for (const compact of [true, false]) {
          const [row] = await client.chatStatistics([id], compact);
          assert.deepEqual([row.input, row.output, row.partial], [n * 42, n * 7, false]);
        }
      }
      console.log("Codex CLI: two turns, one session, ledger and both statistics responses matched 49 then 98.");
    } finally { db.close(); }
  } finally { server.close(); }
}

try {
  await connect();
  const first = await client.createAgentThread({ title: "Smoke one", preferred_agent: "codex", pinned_account_id: "one", rotate_accounts: true });
  const second = await client.createAgentThread({ title: "Smoke two", preferred_agent: "claude_code", rotation_strategy: "in_order" });
  assert.equal(first.execution_backend, "host");
  assert.equal(first.pinned_account_id, "one");
  assert.equal(first.rotate_accounts, true);
  assert.equal(first.rotation_strategy, "weekly_balance");
  assert.equal(second.rotation_strategy, "in_order");
  assert.equal(client.queueAvailable, true);
  const queue = await client.getChatQueue(first.id);
  assert.equal(queue.enabled, false);
  assert.deepEqual(queue.items, []);
  await client.changeChatQueue(first.id, queue.revision, { type: "mode", enabled: true });
  await assert.rejects(client.changeChatQueue(first.id, queue.revision, { type: "mode", enabled: false }), /queue changed/i);
  assert.equal((await client.getChatQueue(second.id)).enabled, false);
  await client.updateAgentThread(second.id, { pinned_account_id: "two", rotate_accounts: false });
  await client.updateAgentThread(first.id, { title: "Renamed smoke session" });
  await client.reorderAgentThreads([second.id, first.id]);
  const ordered = await client.listAgentThreads();
  assert.deepEqual(ordered.map((thread) => thread.id), [second.id, first.id]);
  const accounts = await client.providerAccountStatuses();
  assert.ok(accounts.every((account) => typeof account.active === "boolean" && typeof account.installed === "boolean"));
  const catalog = await client.agentModelCatalog();
  assert.ok(catalog.some((provider) => provider.models.length > 0), "model catalog must contain discovered or fallback models");
  console.log(`Packaged daemon: ping, migrations, create, rename, reorder, account status, model discovery passed (${accounts.length} profiles; ${catalog.length} providers).`);
  await stop(); await connect();
  const persisted = await client.listAgentThreads();
  assert.deepEqual(persisted.map((thread) => thread.id), [second.id, first.id]);
  assert.equal(persisted[1].title, "Renamed smoke session");
  assert.deepEqual(persisted.map(thread => thread.pinned_account_id), ["two", "one"]);
  assert.deepEqual(persisted.map(thread => thread.rotate_accounts), [false, true]);
  assert.deepEqual(persisted.map(thread => thread.rotation_strategy), ["in_order", "weekly_balance"]);
  assert.equal((await client.getChatQueue(first.id)).enabled, true);
  console.log("Queue enabled for one chat, stale changes rejected and mode persisted across restart.");
  const unpinned = await client.updateAgentThread(first.id, { pinned_account_id: "" });
  assert.equal(unpinned.pinned_account_id, null);
  console.log("Session name, order and account choices persisted across daemon restart.");
  if (process.argv.includes("--api-rotation")) {
    await checkApiRotation();
    await checkCompletedChat();
    await checkQueuedEdit();
  }
  if (process.argv.includes("--codex-usage")) {
    await stop();
    await checkCodexUsage();
  }
} finally {
  await stop();
  assert.equal(path.dirname(path.resolve(dataDir)), path.resolve(os.tmpdir()));
  assert.ok(path.basename(dataDir).startsWith("octoai-infinite-daemon-smoke-"));
  await rm(dataDir, { recursive: true, force: true });
}
