import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import net from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { bundle } from "./support";

const VSCODE = `
const calls = [];
class EventEmitter {
  constructor() { this.listeners = new Set(); this.event = (fn) => { this.listeners.add(fn); return { dispose: () => this.listeners.delete(fn) }; }; }
  fire(value) { for (const fn of [...this.listeners]) fn(value); }
  dispose() { this.listeners.clear(); }
}
module.exports = { calls, EventEmitter, workspace: { getConfiguration: () => ({ get: (_key, fallback) => fallback }) } };
`;

/** A service of another window. It accepts `token` and knows a few requests. */
async function service(token: string, stall?: (request: string) => boolean) {
  const sockets = new Set<net.Socket>();
  const asked: string[] = [];
  const server = net.createServer((socket) => {
    sockets.add(socket);
    let greeted = false;
    let text = "";
    socket.on("error", () => undefined);
    socket.on("data", (chunk) => {
      text += chunk.toString();
      for (let end = text.indexOf("\n"); end >= 0; end = text.indexOf("\n")) {
        const line = JSON.parse(text.slice(0, end));
        text = text.slice(end + 1);
        if (!greeted) {
          greeted = line.token === token;
          socket.write(`${JSON.stringify({ ok: greeted, error: greeted ? undefined : "invalid token" })}\n`);
          continue;
        }
        const name = typeof line.request === "string" ? line.request : Object.keys(line.request)[0];
        asked.push(name);
        if (stall?.(name)) continue;
        const answers: Record<string, unknown> = {
          ping: "pong",
          get_cloud_policy: { cloud_policy: { enabled: false } },
          get_local_model_policy: { local_model_policy: { use_local_fallback: false } },
          get_sandbox_policy: { sandbox_policy: { default_backend: "host" } },
          prepare_shutdown: "unit",
        };
        socket.write(`${JSON.stringify({ response: { id: line.id, ok: answers[name], err: null } })}\n`);
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    asked,
    sockets,
    port: (server.address() as net.AddressInfo).port,
    stop() {
      for (const socket of sockets) socket.destroy();
      server.close();
    },
  };
}

async function manager(endpoint: Record<string, unknown> | null) {
  const { DaemonManager } = await bundle("src/node/daemonManager.ts", VSCODE);
  const storage = mkdtempSync(path.join(tmpdir(), "octoai-infinite-storage-"));
  mkdirSync(path.join(storage, "daemon-data"));
  if (endpoint) writeFileSync(path.join(storage, "daemon-data", "daemon.json"), JSON.stringify(endpoint));
  const lines: string[] = [];
  const context = {
    // There is no service in this folder, so an own one cannot start.
    extensionPath: storage,
    globalStorageUri: { fsPath: storage },
    extension: { packageJSON: { version: "1.2.3" } },
  };
  const daemon = new DaemonManager(context, { appendLine: (line: string) => lines.push(line) });
  return { daemon, lines, remove: () => rmSync(storage, { recursive: true, force: true }) };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

test("the new extension ID reuses the existing chat store without moving worktrees", async () => {
  const { daemonDataDir } = await bundle("src/node/daemonManager.ts", VSCODE);
  const root = mkdtempSync(path.join(tmpdir(), "octoai-infinite-upgrade-"));
  const storage = path.join(root, "darklight.octoai-infinite");
  const current = path.join(storage, "daemon-data");
  const previous = path.join(root, "darklight.multiagent", "daemon-data");
  try {
    assert.equal(daemonDataDir(storage), current);
    mkdirSync(previous, { recursive: true });
    writeFileSync(path.join(previous, "daemon.lock"), "");
    assert.equal(daemonDataDir(storage), current);
    writeFileSync(path.join(previous, "octoai-infinite.db"), "");
    mkdirSync(current, { recursive: true });
    assert.equal(daemonDataDir(storage), previous);
    writeFileSync(path.join(current, "octoai-infinite.db"), "");
    assert.equal(daemonDataDir(storage), current);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("a second window works with the service of the first one", async () => {
  const other = await service("secret");
  const { daemon, lines, remove } = await manager({ port: other.port, token: "secret", version: "1.2.3" });
  try {
    const client = await daemon.getLocalClient();
    await client.ping();
    assert.ok(lines.includes("[daemon] using the service of another window"));
    assert.equal(lines.some((line) => line.startsWith("[daemon] starting ")), false);

    // Closing this window must not prepare the end of the service.
    const events: any[] = [];
    daemon.onEvent((event: any) => events.push(event));
    for (const socket of other.sockets) socket.write(`${JSON.stringify({ event_v2: { seq: 1, event: { type: "provider_accounts_changed", data: null } } })}\n`);
    await settle();
    assert.equal(events[0].type, "provider_accounts_changed");

    // The first window closes. This one takes over by itself.
    other.stop();
    await settle();
    assert.ok(lines.some((line) => line === "[daemon] starting again in 1 s"), lines.join("\n"));
    assert.equal(lines.filter((line) => line.startsWith("[daemon] disconnected")).length, 1);
  } finally {
    daemon.dispose();
    other.stop();
    remove();
  }
});

test("a window that only visits leaves the service running", async () => {
  const other = await service("secret");
  const { daemon, remove } = await manager({ port: other.port, token: "secret", version: "1.2.3" });
  try {
    await daemon.getLocalClient();
    await daemon.prepareShutdown();
    assert.equal(other.asked.includes("prepare_shutdown"), false);
  } finally {
    other.stop();
    remove();
  }
});

test("closing a window cancels an unfinished join without stopping the other service", async () => {
  let received!: () => void;
  const configuring = new Promise<void>((resolve) => { received = resolve; });
  const other = await service("secret", (name) => {
    if (name !== "get_cloud_policy") return false;
    received();
    return true;
  });
  const { daemon, lines, remove } = await manager({ port: other.port, token: "secret", version: "1.2.3" });
  try {
    const connecting = daemon.getLocalClient();
    await configuring;
    const failed = assert.rejects(connecting, /disposed/);
    await daemon.prepareShutdown();
    await failed;
    assert.deepEqual(other.asked, ["get_cloud_policy"]);
    assert.equal(lines.some((line) => line.includes("starting again")), false);
    await assert.rejects(daemon.getLocalClient(), /disposed/);
  } finally {
    daemon.dispose();
    other.stop();
    remove();
  }
});

test("an old address or another version is not joined", async () => {
  const other = await service("secret");
  try {
    for (const endpoint of [
      null,
      { port: other.port, token: "secret", version: "1.2.2" },
      { port: other.port, token: "secret" },
      { port: other.port, token: "outdated", version: "1.2.3" },
    ]) {
      const { daemon, lines, remove } = await manager(endpoint);
      await assert.rejects(daemon.getLocalClient(), /No bundled am-daemon binary/);
      // Chats wait for the service, so it is tried again without a click.
      assert.ok(lines.includes("[daemon] starting again in 1 s"));
      daemon.dispose();
      remove();
    }
  } finally {
    other.stop();
  }
});

test("a service that does not greet back is given up", async () => {
  const { DaemonClient } = await bundle("src/node/daemonClient.ts");
  const silent = net.createServer((socket) => socket.on("error", () => undefined));
  await new Promise<void>((resolve) => silent.listen(0, "127.0.0.1", resolve));
  const port = (silent.address() as net.AddressInfo).port;
  await assert.rejects(DaemonClient.connect(port, "secret", 100), /does not answer/);
  silent.close();

  const rude = net.createServer((socket) => socket.end());
  await new Promise<void>((resolve) => rude.listen(0, "127.0.0.1", resolve));
  await assert.rejects(DaemonClient.connect((rude.address() as net.AddressInfo).port, "secret", 2_000), /closed before/);
  rude.close();
});
