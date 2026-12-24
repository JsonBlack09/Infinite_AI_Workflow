// Test the installed ZIP with temporary storage, a fake Password Safe and a loopback model.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { chmod, mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { currentTarget } from "../scripts/daemon-targets.mjs";

const { version } = JSON.parse(await readFile("package.json", "utf8"));
const marketplace = process.argv.includes("--marketplace");
const platform = { win32: "windows", darwin: "mac", linux: "linux" }[process.platform];
const cpu = process.arch === "x64" ? "x86_64" : process.arch;
const variant = `${version}-${platform}-${cpu}`;
const zip = marketplace
  ? `dist/jetbrains-marketplace/${version}/Infinite-AI-Workflow-${variant}.zip`
  : `dist/jetbrains/Infinite-AI-Workflow-JetBrains-${currentTarget()}-${version}.zip`;
const temp = await mkdtemp(join(tmpdir(), "iaw-plugin-test-"));
const project = join(temp, "project");
const runtime = join(temp, "InfiniteAIWorkflow", "runtime");
let requests = 0;
const server = createServer((req, res) => {
  requests++;
  assert.equal(req.url, "/v1/chat/completions");
  assert.equal(req.headers.authorization, "Bearer test-only");
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ choices: [{ message: { content: "Local test reply" } }] }));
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
      HOME: temp,
      USERPROFILE: temp,
      CODEX_HOME: join(temp, "codex"),
      CLAUDE_CONFIG_DIR: join(temp, "claude"),
    },
  });
  const reader = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  const send = (packet) => child.stdin.write(JSON.stringify(packet) + "\n");
  const ui = (id, message, op = "message") => send({ kind: "ui", data: { id, op, message } });
  async function until(match) {
    const timeout = setTimeout(() => child.kill(), 25000);
    try {
      for (;;) {
        const { value, done } = await reader.next();
        assert(!done, "Host exited before expected response");
        const packet = JSON.parse(value);
        if (packet.kind === "error") throw Error(packet.text);
        if (packet.message?.type === "error") throw Error(packet.message.message);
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
  const sidebar = await until((p) => p.kind === "create");
  assert.equal(sidebar.id, 0);
  assert.equal(sidebar.sidebar, true);
  assert.equal((await ready(0)).repos.length, 1);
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
  await until((p) => p.message?.snapshot?.details?.events.some((e) => e.text === "Local test reply"));
  assert.equal(requests, 1);
  ui(id, { type: "setLanguage", language: "ru" });
  await until((p) => p.id === id && p.message?.type === "language" && p.message.language === "ru");
  ui(id, null, "close");
  await until((p) => p.kind === "focus" && p.id === 0);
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
