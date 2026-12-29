// Test the installed ZIP with temporary storage, a fake Password Safe and a loopback model.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { chmod, mkdir, mkdtemp, readFile, realpath, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { currentTarget } from "../scripts/daemon-targets.mjs";

const { version, sponsor } = JSON.parse(await readFile("package.json", "utf8"));
const marketplace = process.argv.includes("--marketplace");
const rotation = process.argv.includes("--api-rotation");
const platform = { win32: "windows", darwin: "mac", linux: "linux" }[process.platform];
const cpu = process.arch === "x64" ? "x86_64" : process.arch;
const variant = `${version}-${platform}-${cpu}`;
const zip = marketplace
  ? `dist/jetbrains-marketplace/${version}/Infinite-AI-Workflow-${variant}.zip`
  : `dist/jetbrains/Infinite-AI-Workflow-JetBrains-${currentTarget()}-${version}.zip`;
// The IDE supplies a canonical project path. On macOS /var is a symlink.
const temp = await mkdtemp(join(await realpath(tmpdir()), "iaw-plugin-test-"));
const project = join(temp, "project");
const runtime = join(temp, "InfiniteAIWorkflow", "runtime");
let requests = 0;
const routes = [];
const server = createServer(async (req, res) => {
  requests++;
  if (rotation && req.url.startsWith("/rotation/")) {
    routes.push(req.url);
    let data = "";
    for await (const chunk of req) data += chunk;
    const body = JSON.parse(data);
    assert.ok(body.tools.length === 4);
    const path = "rotation.txt";
    const reply = (value) => res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(value));
    const tool = (id, name, input) => reply({ content: [{ type: "tool_use", id, name, input }] });
    const output = () => body.messages.at(-1).content[0].content;
    switch (routes.length) {
      case 1:
        return reply({ choices: [{ message: { role: "assistant", tool_calls: [{ type: "function", id: "create",
          function: { name: "edit_file", arguments: JSON.stringify({ path, old_text: "", new_text: "first edit" }) } }] } }] });
      case 2:
        assert.equal(body.messages.at(-1).content, "Edit saved");
        return res.writeHead(429, { "Retry-After": "120" }).end();
      case 3:
        assert.match(body.messages[0].content, /rotation\.txt/);
        // The handoff sends work state, the original user message and the
        // continuation instruction as separate entries in chronological order.
        assert.deepEqual(body.messages.slice(1, -1), [
          { role: "user", content: "Local rotation test" },
        ]);
        assert.match(body.messages.at(-1).content, /Verify uncertain outcomes/i);
        return tool("read", "read_file", { path });
      case 4:
        assert.equal(output(), "first edit");
        return tool("edit", "edit_file", { path, old_text: "first edit", new_text: "finished edit" });
      case 5:
        assert.equal(output(), "Edit saved");
        return tool("verify", "run_command", { command: ["git", "--version"] });
      case 6:
        assert.match(output(), /git version/);
        return tool("check", "read_file", { path });
      case 7:
        assert.equal(output(), "finished edit");
        return reply({ content: [{ type: "text", text: "Rotation reply" }] });
      default:
        assert.fail("Unexpected extra API call");
    }
  }
  assert.equal(req.url, "/v1/chat/completions");
  assert.equal(req.headers.authorization, "Bearer test-only");
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ choices: [{ message: { content: "Local test reply" } }], usage: {prompt_tokens: 26, completion_tokens: 7} }));
});
const secrets = new Map();
let child;
try {
  await mkdir(project);
  execFileSync(process.env.PYTHON || "python", ["-m", "zipfile", "-e", zip, temp]);
  const jar = join(temp, "InfiniteAIWorkflow", "lib", "workflow.jar");
  const resources = join(temp, "resources");
  execFileSync(process.env.PYTHON || "python", ["-m", "zipfile", "-e", jar, resources]);
  const xml = await readFile(join(resources, "META-INF", "plugin.xml"), "utf8");
  assert.ok(xml.includes('<idea-plugin url="https://jsonblack09.github.io/Infinite_AI_Workflow/">'));
  assert.ok(xml.includes(`<version>${marketplace ? variant : version}</version>`));
  assert.ok(xml.includes(`since-build="${marketplace ? "261" : "243"}"`));
  assert.match(xml, /<change-notes>[\s\S]+<\/change-notes>/);
  assert.doesNotMatch(xml, /@[A-Z]+@/);
  if (marketplace) {
    assert.ok(xml.includes(`id="com.intellij.modules.os.${platform}"`));
    assert.ok(xml.includes(`id="com.intellij.modules.arch.${cpu}"`));
  } else {
    assert.doesNotMatch(xml, /com\.intellij\.modules\.(os|arch)\./);
  }
  assert.deepEqual(
    await readFile(join(resources, "META-INF", "pluginIcon.svg")),
    await readFile("jetbrains/pluginIcon.svg"),
    "The plugin manager must use the dedicated logo",
  );
  const node = join(runtime, process.platform === "win32" ? "node.exe" : "node");
  if (process.platform !== "win32") await chmod(node, 0o700);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  child = spawn(node, ["host.cjs", project, join(temp, "store"), "en"], {
    cwd: runtime,
    windowsHide: true,
    stdio: ["pipe", "pipe", "inherit"],
    env: {
      ...process.env,
      // macOS resolves the default Keychain through HOME. The real IDE inherits
      // it. Keep the project, host storage and CLI profiles in the fixture.
      HOME: process.platform === "darwin" ? process.env.HOME : temp,
      USERPROFILE: temp,
      CODEX_HOME: join(temp, "codex"),
      CLAUDE_CONFIG_DIR: join(temp, "claude"),
    },
  });
  const reader = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  const send = (packet) => child.stdin.write(JSON.stringify(packet) + "\n");
  const ui = (id, message, op = "message") => send({ kind: "ui", data: { id, op, message } });
  const hasText = (packet, text) => (packet.message?.type === "threadEvents"
    ? packet.message.events : packet.message?.snapshot?.details?.events)?.some(e => e.text === text);
  async function until(match) {
    let timeout;
    const observed = new Set();
    const caller = new Error().stack?.split("\n")[2]?.trim();
    const deadline = new Promise((_, reject) => {
      timeout = setTimeout(() => reject(new Error(
        `Timed out ${caller} after ${requests} requests (${routes.length} rotation). Seen: ${[...observed].join(", ")}`,
      )), 30000);
    });
    try {
      for (;;) {
        const { value, done } = await Promise.race([reader.next(), deadline]);
        assert(!done, "Host exited before expected response");
        const packet = JSON.parse(value);
        observed.add([packet.kind, packet.op, packet.message?.type, packet.message?.snapshot?.loadState].filter(Boolean).join("/"));
        if (packet.kind === "error") throw Error(packet.text);
        if (packet.message?.type === "error") throw Error(packet.message.message);
        const snapshot = packet.message?.snapshot;
        if (snapshot?.loadState === "error") {
          const reason = String(snapshot.error || "Unknown error").replaceAll(temp, "<test>").slice(0, 400);
          throw Error("Failed to load the isolated project: " + reason);
        }
        if (packet.message?.type === "ping") ui(packet.id, { type: "pong" });
        if (match(packet)) return packet;
        if (packet.kind === "native") {
          if (packet.op === "secretSet") secrets.set(packet.key, packet.value);
          else assert.equal(packet.op, "secretGet");
          send({ kind: "reply", id: packet.id, value: secrets.get(packet.key) });
        }
      }
    } finally {
      clearTimeout(timeout);
    }
  }
  async function ready(id) {
    ui(id, { type: "ready" });
    const { message } = await until((p) => p.id === id && p.message?.snapshot?.loadState === "ready");
    assert.equal(message.snapshot.error, null);
    return message.snapshot;
  }
  async function change(message) {
    const requestId = randomUUID();
    ui(0, { ...message, requestId });
    const result = await until(p => p.message?.requestId === requestId);
    assert.ok(!result.message.error, result.message.error);
  }
  const sidebar = await until((p) => p.kind === "create");
  assert.equal(sidebar.id, 0);
  assert.equal(sidebar.sidebar, true);
  assert.equal((await ready(0)).repos.length, 1);
  const page = await readFile(join(runtime, "page.html"), "utf8");
  assert.ok(page.includes(sponsor.url) && page.includes("data:image/webp"));
  ui(0, { type: "openExternal", url: sponsor.url });
  const external = await until(p => p.kind === "native" && p.op === "external");
  assert.equal(external.url, sponsor.url);
  send({ kind: "reply", id: external.id, value: true });
  await change({ type: "setFavoriteModel", agent: "codex", model: "demo", favorite: true });
  await change({ type: "setShowChatTokens", enabled: true });
  ui(0, {
    type: "addModelConnection",
    requestId: "add",
    settings: {
      name: "Test",
      model: "test",
      protocol: "openai",
      key: "test-only",
      endpoint: "http://127.0.0.1:" + server.address().port + "/v1",
    },
  });
  const add = (await until((p) => p.message?.requestId === "add")).message;
  assert.ok(add.value, add.error);
  ui(0, { type: "newModelChat", id: add.value });
  const { id } = await until((p) => p.kind === "create" && !p.sidebar);
  const threadId = (await ready(id)).selectedThreadId;
  assert.match(threadId, /^model:/);
  const turn = { type: "sendModelChat", threadId, text: "Hello" };
  ui(id, { ...turn, requestId: "cancel" });
  const choose = await until((p) => p.op === "choose");
  send({ kind: "reply", id: choose.id, value: -1 });
  assert.match((await until((p) => p.message?.requestId === "cancel")).message.error, /license/i);
  assert.equal(requests, 0);
  ui(id, { ...turn, requestId: "send" });
  const license = await until((p) => p.op === "choose");
  assert.match(license.labels[1], /individual/);
  send({ kind: "reply", id: license.id, value: 1 });
  await until(p => p.id === id && hasText(p, "Local test reply"));
  const textStats = (await ready(id)).threads.find(t => t.id === threadId).modelChat.statistics;
  assert.deepEqual([textStats.input, textStats.output, textStats.messages], [26, 7, 1]);
  assert.equal(requests, 1);
  ui(id, { type: "setLanguage", language: "ru" });
  await until((p) => p.id === id && p.message?.type === "language" && p.message.language === "ru");
  ui(id, null, "close");
  await until((p) => p.kind === "focus" && p.id === 0);
  if (rotation) {
    const accounts = [];
    try {
      for (const protocol of ["openai", "anthropic"]) {
        const accountId = "smoke-" + randomUUID();
        ui(0, { type: "saveApiProfile", accountId, requestId: accountId, replace: false,
          settings: { name: protocol, model: "test", protocol, key: "", tools: true,
            endpoint: "http://127.0.0.1:" + server.address().port + "/rotation" } });
        const result = await until(p => p.message?.requestId === accountId);
        assert.ok(!result.message.error, result.message.error);
        accounts.push(accountId);
      }
      for (const commands of [false, true]) {
        const access = { rotation: true, files: true, commands };
        await change({ type: "setApiAccess", accountId: accounts[0], access });
        const updated = await ready(0);
        assert.deepEqual(updated.providerAccounts.find(a => a.id === accounts[0])?.api_access, access);
      }
      ui(0, { type: "newSession", agent: "model_api" });
      const tab = (await until(p => p.kind === "create" && !p.sidebar)).id;
      const draft = await ready(tab);
      assert.equal(draft.initialAgent, "model_api");
      assert.deepEqual(draft.favoriteModels.codex, ["demo"]);
      assert.ok(!("defaultRotationStrategy" in draft));
      assert.equal(draft.showChatTokens, true);
      ui(tab, { type: "submit", agent: "model_api", pinnedAccountId: accounts[0],
        rotateAccounts: true, rotationStrategy: "in_order", permission: "workspace_write",
        message: "Local rotation test", repoIds: [draft.repos[0].id], clientMessageId: randomUUID() });
      const pending = await until(p => p.id === tab && p.message?.snapshot?.details?.approvals?.length);
      const approval = pending.message.snapshot.details.approvals[0];
      assert.deepEqual(approval.command, ["git", "--version"]);
      ui(tab, { type: "resolveApproval", id: approval.id, decision: "allow" });
      await until(p => p.id === tab && hasText(p, "Rotation reply"));
      const ids = (await ready(tab)).threads.filter(t => !t.modelChat).map(t => t.id);
      ui(tab, {type:"chatStatistics", ids, tokensOnly:false, requestId:"stats"});
      const stats = (await until(p => p.message?.requestId === "stats")).message.value;
      assert.equal(stats.length, 2);
      assert.ok(stats.some(row => row.files && row.tools));
      assert.deepEqual(routes, [...Array(2).fill("/rotation/chat/completions"), ...Array(5).fill("/rotation/messages")]);
      ui(tab, null, "close");
      await until(p => p.kind === "focus" && p.id === 0);
      console.log("JetBrains API rotation passed: edits across HTTP 429, approved command and reply in one tab.");
    } finally {
      for (const accountId of accounts) {
        ui(0, { type: "deleteProviderAccount", accountId, requestId: "remove-" + accountId });
        const result = await until(p => p.message?.requestId === "remove-" + accountId);
        assert.ok(!result.message.error, result.message.error);
      }
    }
  }
  send({ kind: "shutdown" });
  assert.equal((await once(child, "exit"))[0], 0);
  console.log(
    "JetBrains ZIP passed: daemon, project, license gate, model request, response, language, tabs, shutdown.",
  );
} finally {
  if (child && child.exitCode === null && !child.signalCode) {
    child.stdin.end();
    await once(child, "exit");
  }
  server.close();
  await rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
