import { t } from "../i18n";
import { preferences } from "./preferences";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import * as vscode from "vscode";
import {
  CollaborationHost,
  connectCollaborationPeer,
  decodeCollaborationInvite,
  type SavedCollaborationPeer,
} from "./collaborationTransport";
import { CollaborationWorker } from "./collaborationWorker";
import { DaemonClient } from "./daemonClient";
import type { AgentStatus, AppEvent, RegisterCollaborationDevice } from "./types";
import { CLOUD_CONTINUITY_ENABLED, LAN_COLLABORATION_ENABLED, LOCAL_MODELS_ENABLED, DOCKER_SANDBOX_ENABLED } from "./featureFlags";

/** What a running service writes about itself into `daemon.json`. */
type Endpoint = {
  port: number;
  token: string;
  /** The name that its window gave to this process. */
  instance?: string | null;
  /** The version of the extension that started it. */
  version?: string | null;
};

const START_TIMEOUT_MS = 15_000;
const JOIN_TIMEOUT_MS = 3_000;
/** Exit code of a service that found another one at work on the same data. */
const ALREADY_RUNNING = 75;
/** Pauses before a service that stopped by itself is started again. */
const RESTART_DELAYS_MS = [1_000, 5_000, 15_000, 60_000, 300_000];
/** A service that ran this long was healthy, so the next pause is short again. */
const HEALTHY_RUN_MS = 10 * 60_000;
/** Three unanswered questions in a row mean that the service hangs. */
const HEALTH_CHECK_MS = 60_000;
const HEALTH_CHECK_LIMIT = 3;

// Changing the extension ID changes globalStorageUri. Upgraded installations
// must keep a single daemon lock and the absolute paths of existing worktrees.
export function daemonDataDir(storage: string): string {
  const current = path.join(storage, "daemon-data");
  if (path.basename(storage).toLowerCase() !== "darklight.octoai-infinite") return current;
  const previous = path.join(path.dirname(storage), "darklight.multiagent", "daemon-data");
  const hasDatabase = (dir: string) => fs.existsSync(dir) && fs.readdirSync(dir, { withFileTypes: true })
    .some(entry => entry.isFile() && /^(?:octoai-infinite|[a-z]+)\.db$/.test(entry.name));
  return !hasDatabase(current) && hasDatabase(previous) ? previous : current;
}

export class DaemonManager implements vscode.Disposable {
  private client: DaemonClient | null = null;
  private initializing: DaemonClient | null = null;
  private coordinatorClient: DaemonClient | null = null;
  private collaborationHost: CollaborationHost | null = null;
  private collaborationWorker: CollaborationWorker | null = null;
  private child: ChildProcessWithoutNullStreams | null = null;
  private startPromise: Promise<DaemonClient> | null = null;
  private restorePromise: Promise<void> | null = null;
  private collaborationRestored = false;
  private heartbeatTimer: NodeJS.Timeout | null = null;
  private restartTimer: NodeJS.Timeout | null = null;
  private restartAttempts = 0;
  private healthTimer: NodeJS.Timeout | null = null;
  private disposed = false;
  private stdoutBuffer = "";
  private stderrBuffer = "";
  private daemonErrorTail: string[] = [];
  private readonly events = new vscode.EventEmitter<AppEvent>();

  readonly onEvent = this.events.event;

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly output: Pick<vscode.OutputChannel, "appendLine">
  ) {}

  async getClient(): Promise<DaemonClient> {
    const local = await this.getLocalClient();
    if (!LAN_COLLABORATION_ENABLED) return local;
    await this.restoreCollaboration(local);
    return this.coordinatorClient ?? local;
  }

  async getLocalClient(): Promise<DaemonClient> {
    if (this.disposed) throw new Error(t("Infinite AI Workflow daemon manager is disposed"));
    if (this.client) return this.client;
    if (this.startPromise) return this.startPromise;

    this.startPromise = this.startDaemon()
      .catch((error) => {
        // Chats wait for the service, also when nobody looks at the window.
        this.scheduleRestart();
        throw error;
      })
      .finally(() => {
        this.startPromise = null;
      });
    return this.startPromise;
  }

  async createCollaborationInvite(): Promise<string> {
    if (!LAN_COLLABORATION_ENABLED) {
      throw new Error(t("Shared workspaces are temporarily unavailable."));
    }
    const local = await this.getLocalClient();
    if (this.coordinatorClient) {
      throw new Error("Leave the current shared workspace before hosting a new one.");
    }
    const identity = await this.deviceIdentity();
    if (!this.collaborationHost) {
      const hostId = this.context.globalState.get<string>(HOST_ID_KEY) ?? randomUUID();
      await this.context.globalState.update(HOST_ID_KEY, hostId);
      const host = new CollaborationHost(
        local,
        this.context.secrets,
        hostId,
        identity.name,
      );
      host.on("error", (error) =>
        this.output.appendLine(`[collaboration] host error: ${formatError(error)}`),
      );
      const preferredPort = this.context.globalState.get<number>(HOST_PORT_KEY, 0);
      let port: number;
      try {
        port = await host.start(preferredPort);
      } catch (error) {
        if (!preferredPort) throw error;
        this.output.appendLine(
          `[collaboration] saved port ${preferredPort} unavailable, selecting a new port`,
        );
        port = await host.start(0);
      }
      this.collaborationHost = host;
      await Promise.all([
        this.context.globalState.update(HOST_ENABLED_KEY, true),
        this.context.globalState.update(HOST_PORT_KEY, port),
      ]);
      await this.registerThisDevice(local);
      await this.startCollaborationWorker(local);
      this.startHeartbeat();
      this.output.appendLine(`[collaboration] hosting encrypted workspace on port ${port}`);
    }
    return this.collaborationHost.createInvite().text;
  }

  async joinCollaboration(inviteText: string): Promise<void> {
    if (!LAN_COLLABORATION_ENABLED) {
      throw new Error(t("Shared workspaces are temporarily unavailable."));
    }
    if (this.collaborationHost) {
      throw new Error("Stop hosting the current shared workspace before joining another one.");
    }
    const invite = decodeCollaborationInvite(inviteText);
    const local = await this.getLocalClient();
    const identity = await this.deviceIdentity();
    const connected = await connectCollaborationPeer(invite, identity.id);
    const coordinator = await DaemonClient.connectStream(connected.stream, connected.credential);
    try {
      await this.registerThisDevice(coordinator);
    } catch (error) {
      coordinator.dispose();
      throw error;
    }
    const saved: SavedCollaborationPeer = {
      v: 1,
      hostId: invite.hostId,
      hostName: invite.hostName,
      addresses: invite.addresses,
      port: invite.port,
      inviteId: invite.inviteId,
      deviceId: identity.id,
      credential: connected.credential,
    };
    await this.context.secrets.store(PEER_SECRET_KEY, JSON.stringify(saved));
    this.useCoordinatorClient(coordinator);
    await this.startCollaborationWorker(coordinator);
    this.collaborationRestored = true;
    this.startHeartbeat();
    this.output.appendLine(`[collaboration] joined ${invite.hostName}`);
  }

  async leaveCollaboration(): Promise<void> {
    this.coordinatorClient?.dispose();
    this.coordinatorClient = null;
    this.collaborationWorker?.dispose();
    this.collaborationWorker = null;
    await this.context.secrets.delete(PEER_SECRET_KEY);
    this.collaborationRestored = true;
    if (!this.collaborationHost && this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    this.output.appendLine("[collaboration] left shared workspace");
  }

  async stopCollaborationHost(): Promise<void> {
    this.collaborationHost?.dispose();
    this.collaborationHost = null;
    this.collaborationWorker?.dispose();
    this.collaborationWorker = null;
    await this.context.globalState.update(HOST_ENABLED_KEY, false);
    if (!this.coordinatorClient && this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  async revokeCollaborationDevice(deviceId: string): Promise<void> {
    await this.collaborationHost?.revokeDevice(deviceId);
    const client = await this.getClient();
    await client.revokeCollaborationDevice(deviceId);
  }

  async collaborationStatus(): Promise<{
    role: "standalone" | "host" | "member";
    connected: boolean;
    hostName: string | null;
    deviceId: string;
    deviceName: string;
  }> {
    const identity = await this.deviceIdentity();
    if (!LAN_COLLABORATION_ENABLED) {
      return {
        role: "standalone",
        connected: false,
        hostName: null,
        deviceId: identity.id,
        deviceName: identity.name,
      };
    }
    const saved = await this.savedPeer();
    return {
      role: this.coordinatorClient ? "member" : this.collaborationHost ? "host" : "standalone",
      connected: Boolean(this.coordinatorClient || this.collaborationHost),
      hostName: this.coordinatorClient ? saved?.hostName ?? null : this.collaborationHost ? identity.name : null,
      deviceId: identity.id,
      deviceName: identity.name,
    };
  }

  async ping(): Promise<void> {
    const client = await this.getClient();
    await client.ping();
  }

  async prepareShutdown(timeoutMs = 360_000): Promise<void> {
    // A disconnect during shutdown must not schedule another service.
    this.disposed = true;
    const client = this.client;
    // The service of another window goes on with its work.
    if (client && this.child) {
      try {
        await withTimeout(client.prepareShutdown(), timeoutMs);
        this.output.appendLine("[daemon] shutdown prepared");
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        this.output.appendLine(`[daemon] shutdown prepare skipped: ${message}`);
      }
    }
    this.dispose();
  }

  dispose(): void {
    this.disposed = true;
    if (this.restartTimer) clearTimeout(this.restartTimer);
    this.restartTimer = null;
    if (this.healthTimer) clearInterval(this.healthTimer);
    this.healthTimer = null;
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = null;
    this.coordinatorClient?.dispose();
    this.coordinatorClient = null;
    this.collaborationHost?.dispose();
    this.collaborationHost = null;
    this.collaborationWorker?.dispose();
    this.collaborationWorker = null;
    this.initializing?.dispose();
    this.initializing = null;
    this.client?.dispose();
    this.client = null;
    if (this.child && !this.child.killed) {
      this.child.kill();
    }
    this.child = null;
    this.events.dispose();
  }

  private get version(): string {
    return String(this.context.extension.packageJSON.version ?? "");
  }

  private async startDaemon(): Promise<DaemonClient> {
    const dataDir = daemonDataDir(this.context.globalStorageUri.fsPath);
    const endpointPath = path.join(dataDir, "daemon.json");
    fs.mkdirSync(dataDir, { recursive: true });
    return (await this.joinOtherWindow(endpointPath)) ?? this.startOwnDaemon(dataDir, endpointPath);
  }

  /**
   * All windows share their data, and a second service would continue the same
   * chats a second time. So a window uses the service of another one, and starts
   * its own as soon as that one ends.
   */
  private async joinOtherWindow(endpointPath: string): Promise<DaemonClient | null> {
    if (this.disposed) throw new Error(t("Infinite AI Workflow daemon manager is disposed"));
    const endpoint = readEndpoint(endpointPath);
    if (!endpoint || endpoint.version !== this.version) return null;
    // The file also outlives a service that was killed.
    const client = await DaemonClient.connect(endpoint.port, endpoint.token, JOIN_TIMEOUT_MS).catch(() => null);
    if (!client) return null;
    this.output.appendLine("[daemon] using the service of another window");
    const joinedAt = Date.now();
    const ended = () => {
      if (Date.now() - joinedAt >= HEALTHY_RUN_MS) this.restartAttempts = 0;
      this.scheduleRestart();
    };
    return this.useClient(client, ended, () => client.dispose());
  }

  /** Another window was faster. Its service may still be on its way. */
  private async waitForOtherWindow(endpointPath: string): Promise<DaemonClient> {
    const deadline = Date.now() + START_TIMEOUT_MS;
    while (Date.now() < deadline) {
      const client = await this.joinOtherWindow(endpointPath);
      if (client) return client;
      const other = readEndpoint(endpointPath);
      if (other && other.version !== this.version) {
        throw new Error(
          t("Infinite AI Workflow already runs in another VS Code window, in a different version. Reload that window, and this one follows by itself."),
        );
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    throw new Error(t("Another VS Code window is starting Infinite AI Workflow and does not come to an end. Reload that window."));
  }

  private async startOwnDaemon(dataDir: string, endpointPath: string): Promise<DaemonClient> {
    if (this.disposed) throw new Error(t("Infinite AI Workflow daemon manager is disposed"));
    const binary = this.resolveBinary();
    const instance = randomUUID();
    this.daemonErrorTail = [];

    this.output.appendLine(`[daemon] starting ${binary}`);
    const child = spawn(binary, [], {
      cwd: this.context.extensionPath,
      env: {
        ...process.env,
        OCTOAI_INFINITE_DATA_DIR: dataDir,
        OCTOAI_INFINITE_DAEMON_PORT: "0",
        // When this process dies without a goodbye, the service must not go on
        // without it, next to the one of the next window.
        OCTOAI_INFINITE_STOP_WITH_PARENT: "1",
        OCTOAI_INFINITE_INSTANCE: instance,
        OCTOAI_INFINITE_HOST_VERSION: this.version,
      },
      stdio: "pipe",
      windowsHide: true,
    });
    this.child = child;
    const startedAt = Date.now();
    let running: DaemonClient | null = null;
    let spawnError: Error | null = null;

    // Without a listener a failed start would surface as an uncaught exception
    // and the wait below would only end with a meaningless timeout.
    child.once("error", (error) => {
      spawnError = error;
      this.output.appendLine(`[daemon] could not run ${binary}: ${error.message}`);
    });
    child.stdin.on("error", () => undefined);
    child.stdout.on("data", (chunk) => this.appendDaemonOutput("out", chunk.toString()));
    child.stderr.on("data", (chunk) => this.appendDaemonOutput("err", chunk.toString()));
    child.once("exit", (code, signal) => {
      this.output.appendLine(`[daemon] exited code=${code ?? "null"} signal=${signal ?? "null"}`);
      // A newer service may already have replaced this one. Leave it alone.
      running?.dispose();
      if (running && this.client === running) this.client = null;
      if (this.child === child) this.child = null;
      if (!running) return;
      if (Date.now() - startedAt >= HEALTHY_RUN_MS) this.restartAttempts = 0;
      this.scheduleRestart();
    });

    try {
      const endpoint = await waitForEndpoint(endpointPath, instance, () => {
        if (this.disposed) throw new Error(t("Infinite AI Workflow daemon manager is disposed"));
        if (spawnError) {
          throw new Error(t("Infinite AI Workflow could not start its background service: {0}", spawnError.message));
        }
        if (child.exitCode !== null) {
          const detail = this.daemonErrorTail.at(-1);
          throw new Error(
            t("Infinite AI Workflow could not start its background service (code {0}){1}", child.exitCode, detail ? `: ${detail}` : ". " + t("Check the Infinite AI Workflow output log for details.")),
          );
        }
      });
      const client = await DaemonClient.connect(endpoint.port, endpoint.token);
      running = client;
      // A broken socket is not a healthy daemon session. Terminate the
      // associated child so a reconnect cannot leave an orphaned daemon
      // holding the database and agent processes open.
      const ended = () => {
        if (this.child === child && child.exitCode === null) child.kill();
      };
      return await this.useClient(client, ended, () => child.kill());
    } catch (err) {
      if (this.child === child) this.child = null;
      if (child.exitCode === ALREADY_RUNNING) return this.waitForOtherWindow(endpointPath);
      if (child.exitCode === null) child.kill();
      throw err;
    }
  }

  /** From here on the window works with `client`, until it disconnects or hangs. */
  private async useClient(client: DaemonClient, ended: () => void, hangs: () => void): Promise<DaemonClient> {
    if (this.disposed) {
      client.dispose();
      throw new Error(t("Infinite AI Workflow daemon manager is disposed"));
    }
    client.on("event", (event: AppEvent) => {
      if (!this.coordinatorClient) this.events.fire(event);
    });
    client.on("event_gap", (gap: unknown) =>
      this.events.fire({ type: "event_gap", data: gap } as AppEvent),
    );
    client.on("invalid_message", (reason: string) =>
      this.output.appendLine(`[daemon] unreadable message: ${reason}`),
    );
    client.once("disconnect", (err: Error) => {
      if (this.client === client) this.client = null;
      if (this.disposed) return;
      this.output.appendLine(`[daemon] disconnected: ${err.message}`);
      ended();
    });
    // The health timer starts only after setup. Until then, a silent service
    // must not hold the window open or leave a socket behind on a failed join.
    this.initializing = client;
    try {
      await withTimeout(this.configureClient(client), START_TIMEOUT_MS);
      if (this.disposed) throw new Error(t("Infinite AI Workflow daemon manager is disposed"));
      this.client = client;
      this.watchHealth(client, hangs);
      return client;
    } catch (error) {
      client.dispose();
      throw error;
    } finally {
      this.initializing = null;
    }
  }

  private async configureClient(client: DaemonClient): Promise<void> {
    if (!CLOUD_CONTINUITY_ENABLED) {
      const policy = await client.getCloudPolicy();
      if (policy.enabled) {
        await client.setCloudPolicy({ ...policy, enabled: false });
      }
    }
    if (!LOCAL_MODELS_ENABLED) {
      const policy = await client.getLocalModelPolicy();
      if (policy.use_local_fallback) await client.setLocalModelPolicy({ ...policy, use_local_fallback: false });
    }
    if (!DOCKER_SANDBOX_ENABLED) {
      const policy = await client.getSandboxPolicy();
      if (policy.default_backend !== "host") await client.setSandboxPolicy({ ...policy, default_backend: "host" });
    }
  }

  /**
   * Tasks run inside the service, and it continues interrupted ones as soon as it
   * is back. So a crash at night must not wait until someone looks at VS Code.
   */
  private scheduleRestart(): void {
    if (this.disposed || this.restartTimer) return;
    const delay = RESTART_DELAYS_MS[Math.min(this.restartAttempts, RESTART_DELAYS_MS.length - 1)];
    this.restartAttempts += 1;
    this.output.appendLine(`[daemon] starting again in ${delay / 1000} s`);
    this.restartTimer = setTimeout(() => {
      this.restartTimer = null;
      this.getLocalClient().then(
        // Whatever happened in between was missed, so everything is read again.
        () => { if (!this.disposed) this.events.fire({ type: "event_gap", data: null } as unknown as AppEvent); },
        (error) => {
          if (this.disposed) return;
          this.output.appendLine(`[daemon] restart failed: ${formatError(error)}`);
          this.scheduleRestart();
        },
      );
    }, delay);
  }

  /**
   * A hanging service keeps its tasks open without working on them. Counting
   * several misses keeps a computer that has just woken up from being mistaken
   * for one.
   */
  private watchHealth(client: DaemonClient, hangs: () => void): void {
    if (this.healthTimer) clearInterval(this.healthTimer);
    let missed = 0;
    let asking = false;
    const timer = setInterval(() => {
      if (this.client !== client) {
        clearInterval(timer);
        return;
      }
      if (asking) return;
      asking = true;
      withTimeout(client.ping(), HEALTH_CHECK_MS)
        .then(() => { missed = 0; })
        .catch(() => {
          if (this.disposed || this.client !== client) return;
          missed += 1;
          this.output.appendLine(`[daemon] no answer (${missed} of ${HEALTH_CHECK_LIMIT})`);
          if (missed >= HEALTH_CHECK_LIMIT) hangs();
        })
        .finally(() => { asking = false; });
    }, HEALTH_CHECK_MS);
    timer.unref();
    this.healthTimer = timer;
  }

  private appendDaemonOutput(kind: "out" | "err", chunk: string): void {
    if (kind === "out") {
      this.stdoutBuffer += chunk;
    } else {
      this.stderrBuffer += chunk;
    }
    let emitted = 0;
    for (;;) {
      const current = kind === "out" ? this.stdoutBuffer : this.stderrBuffer;
      const idx = current.indexOf("\n");
      if (idx < 0) break;
      const line = current.slice(0, idx).trimEnd();
      if (kind === "out") {
        this.stdoutBuffer = current.slice(idx + 1);
      } else {
        this.stderrBuffer = current.slice(idx + 1);
      }
      if (!line.trim()) continue;
      if (kind === "err") {
        this.daemonErrorTail.push(summarizeDaemonLine(line));
        this.daemonErrorTail = this.daemonErrorTail.slice(-8);
      }
      emitted += 1;
      if (emitted <= 20) {
        this.output.appendLine(`[daemon:${kind}] ${summarizeDaemonLine(line)}`);
      }
    }
    if (emitted > 20) {
      this.output.appendLine(`[daemon:${kind}] ${emitted - 20} additional log lines suppressed`);
    }
    const tail = kind === "out" ? this.stdoutBuffer : this.stderrBuffer;
    if (tail.length > 4096) {
      this.output.appendLine(`[daemon:${kind}] ${summarizeDaemonLine(tail)}`);
      if (kind === "out") {
        this.stdoutBuffer = "";
      } else {
        this.stderrBuffer = "";
      }
    }
  }

  private resolveBinary(): string {
    const configured = preferences()
      .get<string>("daemonPath", "")
      .trim();
    if (configured) {
      if (!fs.existsSync(configured)) {
        throw new Error(t("Configured Infinite AI Workflow daemon does not exist: {0}", configured));
      }
      return configured;
    }

    const target = currentTarget();
    const bundled = path.join(this.context.extensionPath, "bin", target, binaryName());
    if (fs.existsSync(bundled)) return bundled;

    for (const devBinary of devBinaryCandidates(this.context.extensionPath, target)) {
      if (fs.existsSync(devBinary)) return devBinary;
    }

    throw new Error(
      `No bundled am-daemon binary found for ${target}. Run npm run build:daemon -- --target=${target} && npm run copy-daemon -- --target=${target}, or set octoaiInfinite.daemonPath.`
    );
  }

  private async restoreCollaboration(local: DaemonClient): Promise<void> {
    if (this.collaborationRestored) return;
    if (this.restorePromise) return this.restorePromise;
    this.restorePromise = this.restoreCollaborationNow(local).finally(() => {
      this.restorePromise = null;
      this.collaborationRestored = true;
    });
    return this.restorePromise;
  }

  private async restoreCollaborationNow(local: DaemonClient): Promise<void> {
    if (this.context.globalState.get<boolean>(HOST_ENABLED_KEY, false)) {
      try {
        await this.createCollaborationInvite();
      } catch (error) {
        this.output.appendLine(
          `[collaboration] could not restore host: ${formatError(error)}`,
        );
      }
    }
    const saved = await this.savedPeer();
    if (!saved) return;
    try {
      const connected = await connectCollaborationPeer(saved, saved.deviceId);
      const coordinator = await DaemonClient.connectStream(
        connected.stream,
        connected.credential,
      );
      if (connected.credential !== saved.credential) {
        await this.context.secrets.store(
          PEER_SECRET_KEY,
          JSON.stringify({ ...saved, credential: connected.credential }),
        );
      }
      await this.registerThisDevice(coordinator);
      this.useCoordinatorClient(coordinator);
      await this.startCollaborationWorker(coordinator);
      this.startHeartbeat();
      this.output.appendLine(`[collaboration] reconnected to ${saved.hostName}`);
    } catch (error) {
      this.output.appendLine(
        `[collaboration] ${saved.hostName} is offline: ${formatError(error)}`,
      );
    }
    void local;
  }

  private useCoordinatorClient(client: DaemonClient): void {
    this.coordinatorClient?.dispose();
    this.coordinatorClient = client;
    client.on("event", (event: AppEvent) => this.events.fire(event));
    client.on("event_gap", (gap: unknown) =>
      this.events.fire({ type: "event_gap", data: gap } as AppEvent),
    );
    client.on("disconnect", (error: Error) => {
      if (this.coordinatorClient !== client || this.disposed) return;
      this.output.appendLine(`[collaboration] coordinator disconnected: ${error.message}`);
      this.coordinatorClient = null;
      this.collaborationWorker?.dispose();
      this.collaborationWorker = null;
    });
  }

  private async registerThisDevice(client: DaemonClient): Promise<void> {
    const input = await this.deviceRegistration();
    await client.registerCollaborationDevice(input);
  }

  private async startCollaborationWorker(coordinator: DaemonClient): Promise<void> {
    const identity = await this.deviceIdentity();
    this.collaborationWorker?.dispose();
    const local = await this.getLocalClient();
    const worker = new CollaborationWorker(
      coordinator,
      local,
      identity.id,
      this.output,
    );
    this.collaborationWorker = worker;
    worker.start();
  }

  private startHeartbeat(): void {
    if (this.heartbeatTimer) return;
    this.heartbeatTimer = setInterval(() => void this.heartbeat(), 15_000);
  }

  private async heartbeat(): Promise<void> {
    try {
      const input = await this.deviceRegistration();
      if (this.collaborationHost && this.client) {
        await this.client.heartbeatCollaborationDevice(input);
      }
      if (this.coordinatorClient) {
        await this.coordinatorClient.heartbeatCollaborationDevice(input);
      } else if (await this.savedPeer()) {
        this.collaborationRestored = false;
        if (this.client) await this.restoreCollaboration(this.client);
      }
    } catch (error) {
      this.output.appendLine(`[collaboration] heartbeat delayed: ${formatError(error)}`);
    }
  }

  private async deviceRegistration(): Promise<RegisterCollaborationDevice> {
    const identity = await this.deviceIdentity();
    const local = await this.getLocalClient();
    const agents: AgentStatus[] = await local.detectAgents().catch(() => []);
    return {
      id: identity.id,
      name: identity.name,
      hostname: os.hostname(),
      platform: currentTarget(),
      extension_version: String(this.context.extension.packageJSON.version ?? "unknown"),
      capabilities: agents.map((agent) => ({
        agent: agent.kind,
        installed: agent.installed,
        authenticated: agent.authenticated,
        version: agent.version,
      })),
    };
  }

  private async deviceIdentity(): Promise<{ id: string; name: string }> {
    let id = this.context.globalState.get<string>(DEVICE_ID_KEY);
    if (!id) {
      id = randomUUID();
      await this.context.globalState.update(DEVICE_ID_KEY, id);
    }
    const configured = preferences()
      .get<string>("collaboration.deviceName", "")
      .trim();
    return { id, name: configured || friendlyDeviceName() };
  }

  private async savedPeer(): Promise<SavedCollaborationPeer | null> {
    const raw = await this.context.secrets.get(PEER_SECRET_KEY);
    if (!raw) return null;
    try {
      const peer = JSON.parse(raw) as SavedCollaborationPeer;
      return peer.v === 1 && peer.deviceId && peer.credential ? peer : null;
    } catch {
      await this.context.secrets.delete(PEER_SECRET_KEY);
      return null;
    }
  }
}

const DEVICE_ID_KEY = "multiagent.collaboration.deviceId";
const HOST_ID_KEY = "multiagent.collaboration.hostId";
const HOST_PORT_KEY = "multiagent.collaboration.hostPort";
const HOST_ENABLED_KEY = "multiagent.collaboration.hostEnabled";
const PEER_SECRET_KEY = "multiagent.collaboration.peer.v1";

function friendlyDeviceName(): string {
  const hostname = os.hostname().replace(/\.local$/i, "").trim();
  return hostname || `${os.type()} device`;
}

function formatError(value: unknown): string {
  return value instanceof Error ? value.message : String(value);
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(t("timed out"))), timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function summarizeDaemonLine(line: string): string {
  const redacted = line
    .replace(/(token|authorization|api[_-]?key|password)=([^,\s]+)/gi, "$1=[redacted]")
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/g, "$1[redacted]");
  if (redacted.length <= 500) return redacted;
  return `${redacted.slice(0, 500)} ... [truncated]`;
}

export function currentTarget(platform = process.platform, arch = process.arch): string {
  const archPart =
    arch === "x64" || arch === "arm64"
      ? arch
      : arch === "ia32"
        ? "x86"
        : arch;
  return `${platform}-${archPart}`;
}

function binaryName(): string {
  return process.platform === "win32" ? "am-daemon.exe" : "am-daemon";
}

function devBinaryCandidates(extensionPath: string, target: string): string[] {
  const binary = binaryName();
  const triple = targetTriple(target);
  return [
    path.resolve(extensionPath, "target", triple, "release", binary),
    path.resolve(extensionPath, "target", "release", binary),
  ];
}

function targetTriple(target: string): string {
  switch (target) {
    case "darwin-arm64":
      return "aarch64-apple-darwin";
    case "darwin-x64":
      return "x86_64-apple-darwin";
    case "linux-x64":
      return "x86_64-unknown-linux-gnu";
    case "linux-arm64":
      return "aarch64-unknown-linux-gnu";
    case "win32-x64":
      return "x86_64-pc-windows-msvc";
    case "win32-arm64":
      return "aarch64-pc-windows-msvc";
    default:
      return target;
  }
}

/** The published address, or `null` when there is none or it is half written. */
export function readEndpoint(endpointPath: string): Endpoint | null {
  try {
    const parsed = JSON.parse(fs.readFileSync(endpointPath, "utf8")) as Endpoint;
    return typeof parsed.port === "number" && typeof parsed.token === "string" ? parsed : null;
  } catch {
    return null;
  }
}

async function waitForEndpoint(endpointPath: string, instance: string, checkChild: () => void): Promise<Endpoint> {
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (Date.now() < deadline) {
    checkChild();
    const endpoint = readEndpoint(endpointPath);
    if (endpoint?.instance === instance) return endpoint;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(t("The background service of Infinite AI Workflow did not get ready. Its address was expected in {0}.", endpointPath));
}
