import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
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
async function connect() {
  child = spawn(binary, [], { windowsHide: true, stdio: "ignore", env: { ...process.env, OCTOAI_INFINITE_DATA_DIR: dataDir, OCTOAI_INFINITE_DAEMON_PORT: "0" } });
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
async function checkApiRotation() {
  const profiles = ["openai", "responses"].map(label => ({
    id: "smoke-" + randomUUID(), label, agent: "model_api", enabled: true, use_credits: false, auth_mode: "api_key",
  }));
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
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const endpoint = "http://127.0.0.1:" + server.address().port + "/v1";
  try {
    // Keep auto-discovered accounts out of this isolated run.
    await client.setLimitPolicy({ ...await client.getLimitPolicy(), accounts: profiles, dismissed_system_accounts: ["codex", "claude_code"] });
    for (const profile of profiles) {
      await client.setProviderAccountToken(profile.id, JSON.stringify({
        endpoint, model: "loopback-model", protocol: profile.label, key: "test-only",
      }));
    }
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
    assert.ok((await client.providerAccountStatuses()).find(a => a.id === profiles[0].id)?.reset_at);
    console.log("API profiles survived restart. HTTP 429 switched protocols and preserved the request.");
  } finally {
    server.close();
    const failures = [];
    for (const profile of profiles) {
      try { await client.deleteProviderAccount(profile.id); } catch { failures.push(profile.id); }
    }
    assert.deepEqual(failures, [], "could not remove smoke profiles");
  }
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
  if (process.argv.includes("--api-rotation")) await checkApiRotation();
} finally {
  await stop();
  assert.equal(path.dirname(path.resolve(dataDir)), path.resolve(os.tmpdir()));
  assert.ok(path.basename(dataDir).startsWith("octoai-infinite-daemon-smoke-"));
  await rm(dataDir, { recursive: true, force: true });
}
