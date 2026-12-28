import { isDeepStrictEqual } from "node:util";
import { validMode, type GroupMode, accountGroups, changesQueueTarget, groupLabel, type AccountGroup } from "../accountGroups";
import type { AskDialog } from "../dialogs";
import { t } from "../i18n";
import { preferences } from "./preferences";
import { codexLoginLink } from "./codexLoginLink";
import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import * as vscode from "vscode";
import { isAccountProvider } from "../accountProviders";
import { apiConnection, CONNECTION, SECRET } from "./modelApi";
import { linkedAccountId, type ApiAccess, type ModelConnection, type ApiSettings } from "../modelChat";
import { CLOUD_CONTINUITY_ENABLED, LAN_COLLABORATION_ENABLED, LOCAL_MODELS_ENABLED, DOCKER_SANDBOX_ENABLED } from "./featureFlags";
import type { DaemonApi } from "./protocol";
import { earlierPrompts, TranscriptCache } from "./transcriptCache";
import type { PromptCursor, PromptPage } from "../promptHistory";
import { rotationDefaults } from "./accountSettings";
import { exportAccountSettings, importAccountSettings } from "./accountSettingsFiles";
import { exportChat } from "./chatExport";
import { accountRefusalText, newAccountRefusal, stoppedChat, stoppedChatText, type AccountRefusal } from "./accountNotices";
import type { DaemonManager } from "./daemonManager";
import type {
  AgentKind,
  AgentModelCatalog,
  AgentRunDefaults,
  AgentStatus,
  AgentThreadEvent,
  AgentThreadApplyResult,
  AgentThreadDiff,
  AgentThread,
  Repo,
  RotationStrategy,
  AppEvent,
  ApprovalDecision,
  CloudAvailability,
  CloudPolicy,
  CollaborationAssignment,
  ExecutionBackend,
  LimitPolicy,
  LocalModelPolicy,
  LocalModelStatus,
  LocalModelProvider,
  PermissionPolicy,
  ProviderUsage,
  ProviderAccountStatus,
  SandboxPolicy,
  SandboxRuntimeStatus,
  TaskBudget,
  ThreadDetails,
  WorkbenchDefaults,
  WorkbenchSnapshot,
  AutopilotConfig,
} from "./types";

const execFileAsync = promisify(execFile);
const SHOW_CHAT_TOKENS = "multiagent.showChatTokens";
const SELECTED_THREAD_KEY = "multiagent.selectedThreadId";

export type WebviewReply = (message: unknown) => void;

type SubmitMessage = {
  type: "submit";
  delivery?: import("./types").ChatDelivery;
  queueMode?: boolean;
  autopilot?: AutopilotConfig;
  message: string;
  /** Original input when a slash command was expanded for the provider. */
  commandText?: string;
  clientMessageId?: string | null;
  steerTurnId?: string | null;
  editEventId?: string | null;
  threadId?: string | null;
  repoIds?: string[];
  agent?: AgentKind;
  accountRoute?: string;
  pinnedAccountId?: string | null;
  rotateAccounts?: boolean;
  rotationStrategy?: RotationStrategy;
  permission?: PermissionPolicy;
  executionBackend?: ExecutionBackend;
  model?: string | null;
  reasoning?: string | null;
  localProvider?: LocalModelProvider | null;
  localBaseUrl?: string | null;
  taskBudget?: TaskBudget;
  deviceId?: string | null;
};

type WebviewMessage = (
  | {
      type:
        | "ready"
        | "refresh"
        | "newSession"
        | "browseChatFolder"
        | "connectLocalRepo"
        | "connectWorkspaceRepos";
    }
  | { type: "selectThread"; threadId: string | null }
  | SubmitMessage
  | { type: "setAutopilot"; threadId: string; config: AutopilotConfig; resume?: boolean }
  | { type: "editAutopilot"; threadId: string; editing: boolean }
  | { type: "chatQueue"; threadId: string; revision: number; action: import("./types").QueueControl }
  | { type: "saveAutopilotProfiles"; profiles: AutopilotConfig[] }
  | { type: "stopThread"; threadId: string }
  | { type: "changeTurnPermission"; threadId: string; turnId: string; permission: PermissionPolicy }
  | { type: "setAccountRotation"; threadId: string; enabled: boolean; strategy?: RotationStrategy }
  | { type: "deleteThread"; threadId: string; force?: boolean; parts?: string[] }
  | { type: "regenerateChatTitle"; threadId: string }
  | { type: "exportChat"; threadId: string }
  | { type: "chatStatistics"; ids: string[]; tokensOnly: boolean }
  | { type: "setShowChatTokens"; enabled: boolean }
  | { type: "setDefaults"; agent: AgentKind; permission: PermissionPolicy }
  | { type: "renameThread"; threadId: string; title: string }
  | { type: "assignRepos"; threadId: string; repoIds: string[] }
  | { type: "loadDiff"; threadId: string }
  | { type: "reviewVisibility"; threadId: string; visible: boolean }
  | { type: "setFavoriteModel"; agent: AgentKind; model: string; favorite: boolean }
  | { type: "setModelSelection"; agent: AgentKind; model: string; reasoning: string }
  | { type: "applyThreadChanges"; threadId: string }
  | { type: "deleteRepo"; repoId: string }
  | { type: "clearRepos" }
  | { type: "setAccountGroups"; groups: AccountGroup[]; previous: AccountGroup[]; mode?: GroupMode; previousMode?: GroupMode }
  | { type: "setLimitPolicy"; policy: LimitPolicy; preserveAccounts?: boolean }
  | { type: "activateProviderAccount"; accountId: string }
  | { type: "addSystemProviderAccount"; agent: AgentKind }
  | { type: "saveApiProfile"; accountId: string; settings: ApiSettings & { tools?: boolean }; replace: boolean; access?: ApiAccess }
  | { type: "setApiAccess"; accountId: string; access: ApiAccess }
  | { type: "enableModelAccess"; id: string; access: ApiAccess }
  | { type: "addProviderAccount"; account: import("./types").ProviderAccount }
  | { type: "updateProviderAccount"; accountId: string; patch: Partial<import("./types").ProviderAccount> }
  | { type: "reorderProviderAccounts"; orderedIds: string[] }
  | { type: "reorderThreads"; orderedIds: string[] }
  | { type: "setSandboxPolicy"; policy: SandboxPolicy }
  | { type: "setCloudPolicy"; policy: CloudPolicy }
  | { type: "setLocalModelPolicy"; policy: LocalModelPolicy }
  | { type: "sandboxLogin"; codex?: boolean }
  | { type: "signInAgent"; agent: AgentKind }
  | { type: "signInProviderAccount"; accountId: string }
  | { type: "copyProviderLoginLink" | "cancelProviderLoginLink"; accountId: string }
  | { type: "openProviderAccountCli"; accountId: string }
  | { type: "setProviderAccountToken"; accountId: string; token: string }
  | { type: "deleteProviderAccount"; accountId: string }
  | { type: "refreshReadiness" }
  | { type: "refreshAccountLimits" }
  | { type: "launchCloudHandoff"; threadId: string; agent?: AgentKind | null }
  | { type: "reclaimCloudRun"; threadId: string }
  | { type: "openPath"; path: string }
  | { type: "openExternal"; url: string }
  | { type: "copyChatText"; text: string }
  | { type: "openSettings" | "openPanel" }
  | { type: "exportAccountSettings" | "importAccountSettings" }
  | { type: "loadEarlierEvents"; threadId: string; beforeId: string }
  | { type: "earlierPrompts"; threadId: string; cursor: PromptCursor }
  | { type: "webviewError"; message: string }
  | { type: "deleteQueuedTurn"; id: string }
  | { type: "updateQueuedTurn"; id: string; message: string }
  | { type: "reorderQueuedTurns"; threadId: string; orderedIds: string[] }
  | { type: "resolveApproval"; id: string; decision: ApprovalDecision }
  | { type: "answerQuestions"; threadId: string; id: string; answers: Record<string, string[]> }
  | { type: "dismissQuestions"; threadId: string; id: string }
  | { type: "hostCollaboration" | "copyCollaborationInvite" }
  | { type: "joinCollaboration"; invite: string }
  | { type: "leaveCollaboration" }
  | { type: "revokeCollaborationDevice"; deviceId: string }
  | { type: "cancelCollaborationAssignment"; assignmentId: string }
  | { type: "dismissCollaborationAssignmentIssue"; assignmentId: string }
  | { type: "retryCollaborationAssignment"; assignmentId: string }
  | { type: "addCollaborationRepoAndRetry"; assignmentId: string }
  | { type: "applyCollaborationChangeSet"; changeSetId: string; overwrite?: boolean }
  | { type: "rejectCollaborationChangeSet"; changeSetId: string }) & { requestId?: string };

/**
 * A request that is never answered must not freeze the window for good: neither
 * the refreshes after it nor the actions queued behind it.
 */
const SNAPSHOT_DEADLINE_MS = 90_000;
const ACTION_DEADLINE_MS = 180_000;

const UNQUEUED_MESSAGE_TYPES = new Set<string>([
  "chatStatistics",
  "copyChatText",
  "exportChat",
  "exportAccountSettings",
  "ready",
  "loadEarlierEvents",
  "reviewVisibility",
  "refreshAccountLimits",
  "webviewError",
]);

const CLOUD_MESSAGE_TYPES = new Set<string>([
  "setCloudPolicy",
  "launchCloudHandoff",
  "reclaimCloudRun",
]);

const COLLABORATION_MESSAGE_TYPES = new Set<string>([
  "hostCollaboration",
  "copyCollaborationInvite",
  "joinCollaboration",
  "leaveCollaboration",
  "revokeCollaborationDevice",
  "cancelCollaborationAssignment",
  "dismissCollaborationAssignmentIssue",
  "retryCollaborationAssignment",
  "addCollaborationRepoAndRetry",
  "applyCollaborationChangeSet",
  "rejectCollaborationChangeSet",
]);

// Agent/sandbox detection shells out to CLIs, so we cache it briefly to keep the
// frequent event-driven refreshes from re-probing on every tick.
const DETECTION_TTL_MS = 60_000;

type DetectionCache = {
  at: number;
  agents: AgentStatus[];
  runDefaults: AgentRunDefaults[];
  limitPolicy: LimitPolicy | null;
  providerAccounts: ProviderAccountStatus[];
  sandboxPolicy: SandboxPolicy | null;
  sandboxRuntime: SandboxRuntimeStatus | null;
  cloudPolicy: CloudPolicy | null;
  cloudAvailability: CloudAvailability[];
  modelCatalog: AgentModelCatalog[];
  localModels: LocalModelStatus[];
  localModelPolicy: LocalModelPolicy | null;
  state: "loading" | "ready" | "error";
  accountState?: "loading" | "ready" | "error";
  modelState?: "loading" | "ready" | "error";
};

/** Transcript rows that say nothing about the state of the thread itself. */
const ROUTINE_THREAD_EVENTS = new Set([
  "assistant_text",
  "tool_use",
  "tool_result",
  "file_changed",
  "token_usage",
]);

type DiffCacheEntry = {
  state: "loading" | "ready" | "error";
  diff: AgentThreadDiff | null;
};

function detectionFields(cache: DetectionCache): Partial<WorkbenchSnapshot> {
  const { at, state, accountState, modelState, ...fields } = cache;
  return { ...fields, detectionState: state, accountDetectionState: accountState, modelDetectionState: modelState };
}

/** Only a visible editor needs expensive turn, repository and review queries.
 * Each open editor continues to collect its own bounded live transcript. */
export interface ChatEditor {
  threadId: string | null;
  transcript: TranscriptCache;
  details: ThreadDetails | null;
  visible(): boolean;
  models?: WorkbenchSnapshot["modelSelections"];
  queue: Promise<void>;
}

function checkedAccess(value: ApiAccess): ApiAccess {
  if (!value || typeof value.rotation !== "boolean" || typeof value.files !== "boolean" || typeof value.commands !== "boolean") {
    throw new Error(t("Connection unavailable."));
  }
  return { rotation: value.rotation, files: value.files, commands: value.commands };
}

export class WorkbenchController implements vscode.Disposable {
  private readonly snapshots = new vscode.EventEmitter<WorkbenchSnapshot>();
  private readonly threadEvents = new vscode.EventEmitter<AgentThreadEvent>();
  private readonly detectionUpdates = new vscode.EventEmitter<Partial<WorkbenchSnapshot>>();
  private readonly accountRequests = new vscode.EventEmitter<void>();
  private refreshTimer: NodeJS.Timeout | null = null;
  private readinessTimer: NodeJS.Timeout | null = null;
  private refreshInflight: Promise<void> | null = null;
  private refreshQueued = false;
  private refreshError: string | null = null;
  private windowFocused = vscode.window.state?.focused ?? true;
  private refreshDue = 0;
  private lastSnapshot: WorkbenchSnapshot | null = null;
  private readonly editors = new Set<ChatEditor>();
  private readonly pages = new TranscriptCache();

  watchEditor(editor: ChatEditor): vscode.Disposable {
    this.editors.add(editor);
    return { dispose: () => {
      this.editors.delete(editor);
      if (editor.threadId) this.reviews.delete(editor.threadId);
    } };
  }

  private invalidateTranscripts(): void {
    for (const editor of this.editors) editor.transcript.invalidate();
  }
  private transcriptClient: DaemonApi | null = null;
  private messageQueue: Promise<void> = Promise.resolve();
  private lastSyncedSettings = "";
  private disposed = false;
  private detectionCache: DetectionCache | null = null;
  private readonly authPendingAccounts = new Set<string>();
  private readonly signInProcesses = new Set<{ accountId: string; cancel(): void; closed: Promise<void> }>();
  private loginLink?: { accountId: string; session: ReturnType<typeof codexLoginLink> };
  private readonly authWatchTimers = new Map<string, NodeJS.Timeout>();
  private readonly reviews = new Set<string>();
  private gitSubscriptions: vscode.Disposable[] = [];
  private gitDiffTimer: NodeJS.Timeout | null = null;
  private diffRequests = new Map<string, Promise<void>>();
  private diffRefreshPending = new Set<string>();
  private diffCache = new Map<string, DiffCacheEntry>();
  private applyResults = new Map<string, AgentThreadApplyResult>();
  private autoApplyInFlight = new Set<string>();
  private autoAppliedThreads = new Set<string>();
  private repoAssignmentsPending = new Map<string, string[]>();
  private repoAssignmentsInFlight = new Map<string, Promise<void>>();
  private workspaceReposReady: Promise<void> | null = null;
  private autoConnectSuspended = false;

  askDialog: AskDialog = async () => undefined;
  readonly onSnapshot = this.snapshots.event;
  readonly onThreadEvent = this.threadEvents.event;
  readonly onDetectionUpdate = this.detectionUpdates.event;
  readonly onShowAccounts = this.accountRequests.event;

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly daemon: DaemonManager,
    private readonly output: Pick<vscode.OutputChannel, "appendLine">,
  ) {
    context.subscriptions.push(
      daemon.onEvent((event) => this.onDaemonEvent(event)),
      vscode.window.onDidChangeWindowState((state) => { this.windowFocused = state.focused; if (state.focused && vscode.workspace.isTrusted) void this.refresh(); }),
      vscode.workspace.onDidGrantWorkspaceTrust(() => void this.refresh()),
      vscode.workspace.onDidChangeWorkspaceFolders(() => {
        this.workspaceReposReady = null;
        this.autoConnectSuspended = false;
        void this.refresh();
      }),
      vscode.workspace.onDidChangeConfiguration((event) => {
        if (!event.affectsConfiguration("octoaiInfinite") && !event.affectsConfiguration("multiagent")) return;
        if (event.affectsConfiguration("octoaiInfinite.language")) {
          const settings = this.context.extension.packageJSON.contributes.configuration.properties;
          if (!Object.keys(settings).some(key => key !== "octoaiInfinite.language" && event.affectsConfiguration(key))) return;
        }
        this.lastSyncedSettings = "";
        this.invalidateDetection();
        void this.refresh();
      }),
    );
    this.watchGitChanges();
    this.readinessTimer = setInterval(() => { if (!this.disposed && this.windowFocused && vscode.workspace.isTrusted) void this.refresh(); }, 30_000);
    this.readinessTimer.unref();
  }

  dispose(): void {
    this.disposed = true;
    if (this.gitDiffTimer) clearTimeout(this.gitDiffTimer);
    for (const subscription of this.gitSubscriptions) subscription.dispose();
    if (this.readinessTimer) clearInterval(this.readinessTimer);
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
    for (const timer of this.authWatchTimers.values()) clearTimeout(timer);
    this.authWatchTimers.clear();
    this.loginLink?.session.cancel();
    this.loginLink = undefined;
    this.snapshots.dispose();
    this.threadEvents.dispose();
    this.detectionUpdates.dispose();
    this.accountRequests.dispose();
  }

  get currentSnapshot(): WorkbenchSnapshot | null {
    return this.lastSnapshot;
  }

  async handleMessage(
    message: WebviewMessage,
    reply?: WebviewReply,
    editor?: ChatEditor,
  ): Promise<void> {
    // Permission changes wait for the CLI. Keep Stop available during this wait.
    if (message.type === "changeTurnPermission" || message.type === "earlierPrompts") return this.handleMessageNow(message, reply, editor);
    // Run each editor's actions in order without blocking other conversations.
    // Pool and workspace operations still share a queue across all views.
    if (editor && ["submit", "chatQueue", "stopThread", "setAutopilot", "editAutopilot", "saveAutopilotProfiles", "setAccountRotation", "setModelSelection", "assignRepos", "resolveApproval", "answerQuestions", "dismissQuestions"].includes(message.type)) {
      const next = editor.queue.then(() => this.handleMessageNow(message, reply, editor));
      editor.queue = withDeadline(next, ACTION_DEADLINE_MS).then(() => undefined, () => undefined);
      return next;
    }
    // These don't change the chat. Waiting behind an action that takes long, or that asks the
    // user something, would leave a window that has just opened empty.
    if (UNQUEUED_MESSAGE_TYPES.has(message.type)) return this.handleMessageNow(message, reply);
    const next = this.messageQueue.then(() =>
      this.handleMessageNow(message, reply),
    );
    this.messageQueue = withDeadline(next, ACTION_DEADLINE_MS).then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  private async handleMessageNow(
    message: WebviewMessage,
    reply?: WebviewReply,
    editor?: ChatEditor,
  ): Promise<void> {
    let operationError: string | null = null;
    let result: Repo | import("../chatStatistics").ChatStatistics[] | PromptPage | undefined;
    try {
      if (!LAN_COLLABORATION_ENABLED && COLLABORATION_MESSAGE_TYPES.has(message.type)) {
        throw new Error(t("Shared workspaces are temporarily unavailable."));
      }
      if (!CLOUD_CONTINUITY_ENABLED && CLOUD_MESSAGE_TYPES.has(message.type)) {
        throw new Error(t("Cloud Continuity is temporarily unavailable."));
      }
      if (!LOCAL_MODELS_ENABLED && message.type === "setLocalModelPolicy") throw new Error(t("Local models are temporarily unavailable."));
      if (!DOCKER_SANDBOX_ENABLED && ["setSandboxPolicy", "sandboxLogin"].includes(message.type)) throw new Error(t("Docker Sandbox is temporarily unavailable."));
      switch (message.type) {
        case "copyChatText":
          if (typeof message.text !== "string") throw new Error(t("Missing clipboard text."));
          await vscode.env.clipboard.writeText(message.text);
          return;
        case "reviewVisibility":
          if (message.visible) this.reviews.add(message.threadId);
          else this.reviews.delete(message.threadId);
          return;
        case "changeTurnPermission": {
          this.assertTrusted();
          if (!editor?.threadId || editor.threadId !== message.threadId || !message.turnId ||
              !["read_only", "workspace_write", "autonomous"].includes(message.permission)) {
            throw new Error(t("The running task changed. Permissions were not applied."));
          }
          await this.withLocalClient(client => client.changeTurnPermission(message.threadId, message.turnId, message.permission));
          await this.refresh();
          return;
        }
        case "chatQueue": {
          this.assertTrusted();
          if (!editor?.threadId || editor.threadId !== message.threadId) throw new Error(t("Open this chat to manage its queue."));
          await this.withClient(client => client.changeChatQueue(message.threadId, message.revision, message.action));
          await this.refresh();
          return;
        }
        case "editAutopilot": {
          this.assertTrusted();
          if (!editor?.threadId || editor.threadId !== message.threadId) return;
          await this.withClient(client => client.editAutopilot(message.threadId, message.editing === true));
          return;
        }
        case "setAutopilot": {
          this.assertTrusted();
          if (!editor?.threadId || editor.threadId !== message.threadId) throw new Error(t("Open this chat to configure Autopilot."));
          await this.withClient(client => client.setAutopilot(message.threadId, message.config, message.resume === true));
          await this.refresh();
          return;
        }
        case "saveAutopilotProfiles": {
          this.assertTrusted();
          if (!editor || !Array.isArray(message.profiles) || message.profiles.length > 20 ||
              message.profiles.some(p => !p.profile?.trim() || p.profile.length > 60 || JSON.stringify(p).length > 68000)) {
            throw new Error(t("Use up to 20 named Autopilot profiles per workspace."));
          }
          await this.context.workspaceState.update("multiagent.autopilotProfiles", message.profiles.map(p => ({ ...p, enabled: false })));
          await this.refresh();
          return;
        }
        case "setAccountRotation": {
          this.assertTrusted();
          if (!editor?.threadId || editor.threadId !== message.threadId || typeof message.enabled !== "boolean") {
            throw new Error(t("Open this conversation before changing account switching."));
          }
          const updated = await this.withClient(client => client.updateAgentThread(message.threadId, {
            rotate_accounts: message.enabled,
            ...(message.strategy && { rotation_strategy: message.strategy }),
          }));
          if (updated.rotate_accounts !== message.enabled || (message.strategy && updated.rotation_strategy !== message.strategy)) {
            throw new Error(t("Update the Infinite AI Workflow service to change account switching."));
          }
          await this.refresh();
          return;
        }
        case "chatStatistics": {
          const allowed = new Set(this.lastSnapshot?.threads.map(thread => thread.id));
          if (!Array.isArray(message.ids)) return;
          const ids = [...new Set(message.ids.filter(id => allowed.has(id)))];
          result = ids.length ? await this.withClient(client => client.chatStatistics(ids, message.tokensOnly === true)) : [];
          return;
        }
        case "setShowChatTokens": {
          const showChatTokens = message.enabled === true;
          await this.context.globalState.update(SHOW_CHAT_TOKENS, showChatTokens);
          if (this.lastSnapshot) this.lastSnapshot = { ...this.lastSnapshot, showChatTokens };
          this.detectionUpdates.fire({ showChatTokens });
          return;
        }
        case "setFavoriteModel": {
          if (!isAccountProvider(message.agent) || typeof message.model !== "string" || !message.model.trim()
            || typeof message.favorite !== "boolean") throw new Error(t("Invalid model selection."));
          const current = this.context.workspaceState.get<WorkbenchSnapshot["favoriteModels"]>("multiagent.favoriteModels") ?? {};
          const models = new Set(current[message.agent] ?? []);
          if (message.favorite) models.add(message.model);
          else models.delete(message.model);
          const favoriteModels = { ...current, [message.agent]: [...models] };
          await this.context.workspaceState.update("multiagent.favoriteModels", favoriteModels);
          if (this.lastSnapshot) this.lastSnapshot = { ...this.lastSnapshot, favoriteModels };
          this.detectionUpdates.fire({ favoriteModels });
          return;
        }
        case "setModelSelection": {
          if (!isAccountProvider(message.agent) || typeof message.model !== "string" || typeof message.reasoning !== "string") throw new Error(t("Invalid model selection."));
          if (editor) {
            editor.models = { ...editor.models, [message.agent]: { model: message.model.trim(), reasoning: message.reasoning.trim() } };
            return;
          }
          const current = this.context.workspaceState.get<WorkbenchSnapshot["modelSelections"]>("multiagent.modelSelections") ?? {};
          const selected = { ...current, [message.agent]: { model: message.model.trim(), reasoning: message.reasoning.trim() } };
          await this.context.workspaceState.update("multiagent.modelSelections", selected);
          if (this.lastSnapshot) this.lastSnapshot = { ...this.lastSnapshot, modelSelections: selected };
          this.detectionUpdates.fire({ modelSelections: selected });
          return;
        }
        case "refresh":
          // Manual refresh should re-probe agents/sandbox, not serve the cache.
          this.invalidateDetection();
          this.workspaceReposReady = null;
          await this.refresh();
          return;
        case "ready":
          if (this.lastSnapshot?.trusted === vscode.workspace.isTrusted) reply?.({ type: "snapshot", snapshot: this.lastSnapshot });
          await this.refresh();
          return;
        case "earlierPrompts": {
          if (!editor?.threadId || editor.threadId !== message.threadId) return;
          result = await this.withClient(client => earlierPrompts(
            this.lastSnapshot?.threads ?? [], message.threadId, message.cursor,
            (id, page) => client.listThreadEvents(id, page),
          ));
          return;
        }
        case "loadEarlierEvents": {
          const { threadId, beforeId } = message;
          const page = await this.withClient((client) =>
            this.pages.earlier(threadId, beforeId, (id, page) => client.listThreadEvents(id, page)),
          );
          reply?.({ type: "earlierEvents", threadId, ...page });
          return;
        }
        case "webviewError":
          this.output.appendLine(`[window] ${String(message.message).slice(0, 4_000)}`);
          return;
        case "newSession":
          await this.selectThread(null);
          await this.refresh();
          return;
        case "selectThread":
          await this.selectThread(message.threadId);
          await this.refresh();
          return;
        case "submit":
          if (editor && (message.threadId ?? null) !== editor.threadId) {
            throw new Error(t("The conversation changed. Please send again."));
          }
          await this.submit(message, reply, editor);
          if (message.editEventId) {
            // The edited message and everything after it were replaced.
            editor?.transcript.invalidate();
            reply?.({type: "transcriptReset", threadId: message.threadId});
          }
          await this.refresh();
          return;
        case "stopThread":
          await this.withClient(async (client) => {
            const remote = (await client.listCollaborationAssignments(null, true))
              .find(
                (assignment) =>
                  assignment.thread_id === message.threadId &&
                  (assignment.status === "queued" || assignment.status === "running"),
              );
            if (remote) await client.cancelCollaborationAssignment(remote.id);
            else await client.stopAgentThread(message.threadId);
          });
          this.notice(reply, t("Stopped. The chat waits for you."));
          await this.refresh();
          return;
        case "regenerateChatTitle":
          await this.withLocalClient(async client => {
            await this.syncSettings(client);
            await client.regenerateChatTitle(message.threadId);
          });
          await this.refresh();
          return;
        case "renameThread": {
          const title = message.title.trim();
          if (!title || title.length > 200) throw new Error(t("Use a session name between 1 and 200 characters."));
          await this.withClient((client) => client.updateAgentThread(message.threadId, { title }));
          await this.refresh();
          return;
        }
        case "deleteThread": {
          const ids = message.parts ?? [message.threadId];
          await this.withClient((client) => message.parts
            ? client.deleteChatBranch(message.threadId, ids, !!message.force)
            : client.deleteAgentThread(message.threadId, !!message.force));
          const current = this.context.workspaceState.get<string | null>(
            SELECTED_THREAD_KEY,
            null,
          );
          if (current && ids.includes(current)) await this.selectThread(null);
          this.notice(reply, t("Deleted the session."));
          await this.refresh();
          return;
        }
        case "assignRepos":
          await this.assignRepos(message.threadId, message.repoIds);
          return;
        case "loadDiff":
          await this.loadDiff(message.threadId);
          return;
        case "applyThreadChanges": {
          const result = await this.withClient((client) =>
            client.applyThreadChanges(message.threadId),
          );
          this.applyResults.set(message.threadId, result);
          this.notice(
            reply,
            result.applied
              ? t("Applied managed changes to the visible repository.")
              : (result.blockers[0] ?? t("No managed changes to apply.")),
          );
          await this.refresh();
          return;
        }
        case "connectWorkspaceRepos":
          await this.connectWorkspaceRepos();
          await this.refresh();
          return;
        case "browseChatFolder":
          result = await this.pickWorkingFolder();
          return;
        case "connectLocalRepo":
          await this.connectLocalRepoInteractive(reply);
          return;
        case "deleteRepo":
          await this.deleteRepo(message.repoId);
          return;
        case "clearRepos":
          await this.clearRepos();
          return;
        case "setAccountGroups": {
          this.assertTrusted();
          await this.withLocalClient(async client => {
            const current = await client.getLimitPolicy();
            if (!isDeepStrictEqual(current.account_groups ?? [], message.previous) || (message.mode !== undefined && (!validMode(message.mode) || current.ungrouped_strategy !== message.previousMode))) throw new Error(t("Settings changed during review. Please import again."));
            const groups = accountGroups(message.groups, current.accounts ?? []);
            const used = (await client.listAgentThreads()).filter(a => a.handoff_state !== "continued").map(a => a.account_route?.split("@")[0]);
            if (current.account_groups?.some(g => used.includes(g.id) && !groups.some(item => item.id === g.id))) throw new Error(groupLabel("bound"));
            const saved = await client.setLimitPolicy({ ...current, account_groups: groups, ungrouped_strategy: message.mode ?? current.ungrouped_strategy });
            if (!isDeepStrictEqual(saved.account_groups, groups) || (message.mode && saved.ungrouped_strategy !== message.mode)) throw new Error(t("Update the Infinite AI Workflow service to change account switching."));
          });
          await this.refreshProviderAccounts();
          return;
        }
        case "setLimitPolicy":
          {
            const current = await this.withLocalClient((client) => client.getLimitPolicy());
            const policy = normalizeLimitPolicy({
              ...message.policy,
              account_groups: current.account_groups,
              ungrouped_strategy: current.ungrouped_strategy,
              auto_switch: current.auto_switch,
              ...(message.preserveAccounts && { accounts: current.accounts, dismissed_system_accounts: current.dismissed_system_accounts }),
            });
            const applied = await this.withLocalClient((client) =>
              client.setLimitPolicy(policy),
            );
            await this.mirrorLimitPolicyToConfig(applied);
            await this.refreshProviderAccounts();
          }
          return;
        case "setSandboxPolicy":
          {
            const applied = await this.withLocalClient((client) =>
              client.setSandboxPolicy(message.policy),
            );
            await this.mirrorSandboxPolicyToConfig(applied);
          }
          this.lastSyncedSettings = "";
          this.invalidateDetection();
          await this.refresh();
          return;
        case "setCloudPolicy":
          {
            const applied = await this.withLocalClient((client) =>
              client.setCloudPolicy({
                ...message.policy,
                enabled: CLOUD_CONTINUITY_ENABLED && message.policy.enabled,
              }),
            );
          // Mirror into VS Code settings so the next settings sync doesn't undo
          // what the user just applied from the in-webview sheet.
            await this.mirrorCloudPolicyToConfig(applied);
          }
          this.lastSyncedSettings = "";
          this.invalidateDetection();
          await this.refresh();
          return;
        case "setLocalModelPolicy":
          {
            const applied = await this.withLocalClient((client) =>
              client.setLocalModelPolicy(
                normalizeLocalModelPolicy({
                  ...message.policy,
                  auto_resume_cloud: CLOUD_CONTINUITY_ENABLED && message.policy.auto_resume_cloud,
                  switch_back_to_cloud: CLOUD_CONTINUITY_ENABLED && message.policy.switch_back_to_cloud,
                }),
              ),
            );
            await this.mirrorLocalModelPolicyToConfig(applied);
          }
          this.lastSyncedSettings = "";
          this.invalidateDetection();
          await this.refresh();
          return;
        case "sandboxLogin":
          await this.startSandboxLogin(!!message.codex, reply);
          return;
        case "signInAgent":
          await this.startAgentSignIn(message.agent, reply);
          return;
        case "activateProviderAccount":
          await this.withLocalClient(async (client) => {
            const account = (await client.providerAccountStatuses()).find((item) => item.id === message.accountId);
            if (!account?.installed || !account.authenticated) throw new Error(t("Sign in to an installed provider before switching accounts."));
            // Choosing a blocked account asks its provider once more.
            if (account.availability === "limited" && account.problem?.kind !== "blocked") throw new Error(t("This account is at its usage limit. Choose a ready account or wait for its reset."));
            await client.activateProviderAccount(message.accountId);
          });
          // Plans can expose different models; retain visible options while
          // refreshing the selected account's entitlements in the background.
          this.invalidateDetection();
          await this.refreshProviderAccounts();
          return;
        case "addSystemProviderAccount": {
          const id = await this.withLocalClient((client) => client.addSystemProviderAccount(message.agent));
          const accounts = await this.refreshProviderAccounts();
          if (!accounts.some(account => account.id === id && account.authenticated)) {
            await this.startProviderAccountSignIn(id, reply);
          }
          return;
        }
        case "setApiAccess": {
          this.assertTrusted();
          const access = checkedAccess(message.access);
          await this.withLocalClient(client => client.setApiAccess(message.accountId, access));
          await this.refreshProviderAccounts();
          return;
        }
        case "enableModelAccess":
        case "saveApiProfile": {
          this.assertTrusted();
          const linked = message.type === "enableModelAccess";
          const access = linked || message.access !== undefined ? checkedAccess(message.access!) : undefined;
          const replace = !linked && message.replace;
          const accountId = linked ? linkedAccountId(message.id) : message.accountId;
          let settings: ApiSettings & { tools?: boolean };
          if (linked) {
            // A webview may request enrollment by ID only. Never accept a destination
            // from it for credentials already held by the editor.
            const saved = this.context.globalState.get<ModelConnection>(CONNECTION + message.id);
            if (!saved || saved.id !== message.id || saved.oauth || saved.protocol === "vscode"
                || !(access?.rotation || access?.files || access?.commands)) throw new Error(t("Connection unavailable."));
            settings = { name: saved.name.slice(0, 80), protocol: saved.protocol, endpoint: saved.endpoint,
              model: saved.model, key: await this.context.secrets.get(SECRET + saved.id) ?? "" };
          } else {
            if (accountId.startsWith("linked-")) throw new Error(t("Connection unavailable."));
            settings = message.settings;
          }
          const { name, endpoint, model, protocol, location } = apiConnection(settings, accountId);
          const windowSize = settings.contextWindow;
          if (windowSize !== undefined && (!Number.isInteger(windowSize) || windowSize < 1024 || windowSize > 10000000)) {
            throw new Error(t("Context window in tokens (optional)") + " (1024 – 10000000)");
          }
          const key = settings.key.trim();
          if ((!key && location === "cloud") || /[^\x21-\x7e]/.test(key)) throw new Error(t("Enter an API key."));
          if (!/^[a-zA-Z0-9_-]{8,128}$/.test(accountId) || /^system-/i.test(accountId)
              || name.length > 80 || /[\x00-\x1f\x7f]/.test(name + model)) {
            throw new Error(t("Check the provider name, protocol and model ID."));
          }
          await this.withLocalClient(async client => {
            const policy = await client.getLimitPolicy();
            const accounts = policy.accounts ?? [];
            const existing = accounts.find(a => a.id.toLowerCase() === accountId.toLowerCase());
            if (replace && (existing?.agent !== "model_api" || existing.id !== accountId)) {
              throw new Error(t("Account was removed. Refresh and try again."));
            }
            if (!replace) {
              if (existing) throw new Error(t("Account already exists."));
              await client.setLimitPolicy(normalizeLimitPolicy({ ...policy, accounts: [...accounts, {
                id: accountId, agent: "model_api", label: name, auth_mode: "api_key", enabled: true, use_credits: false,
              }] }));
            }
            try {
              await client.setProviderAccountToken(accountId, JSON.stringify({ endpoint, protocol, model, key, context_window: windowSize, ...(access ? { access } : settings.tools === true ? { tools: true } : {}) }));
            } catch (error) {
              if (!replace) await client.deleteProviderAccount(accountId);
              throw error;
            }
          });
          await this.refreshProviderAccounts();
          return;
        }
        case "addProviderAccount":
        case "updateProviderAccount":
        case "reorderProviderAccounts": {
          await this.withLocalClient(async (client) => {
            const policy = await client.getLimitPolicy();
            let accounts = [...(policy.accounts ?? [])];
            if (message.type === "addProviderAccount") {
              if (accounts.some((account) => account.id === message.account.id)) throw new Error(t("Account already exists."));
              accounts.push(message.account);
            } else if (message.type === "updateProviderAccount") {
              if (!accounts.some((account) => account.id === message.accountId)) throw new Error(t("Account was removed. Refresh and try again."));
              accounts = accounts.map((account) => account.id === message.accountId ? { ...account, label: message.patch.label ?? account.label, enabled: message.patch.enabled ?? account.enabled, use_credits: message.patch.use_credits ?? account.use_credits } : account);
            } else {
              const ids = new Set(message.orderedIds);
              if (ids.size !== accounts.length || accounts.some((account) => !ids.has(account.id))) throw new Error(t("Accounts changed. Refresh before reordering."));
              accounts.sort((a, b) => message.orderedIds.indexOf(a.id) - message.orderedIds.indexOf(b.id));
            }
            await client.setLimitPolicy(normalizeLimitPolicy({ ...policy, accounts }));
          });
          const accounts = await this.refreshProviderAccounts();
          if (message.type !== "reorderProviderAccounts") {
            const id = message.type === "addProviderAccount" ? message.account.id : message.accountId;
            if (accounts.some(a => a.id === id && a.agent === "codex" && a.enabled && a.authenticated)) {
              void this.askForLimits(5 * 60);
            }
          }
          return;
        }
        case "reorderThreads":
          await this.withClient((client) => client.reorderAgentThreads(message.orderedIds));
          await this.refresh();
          return;
        case "signInProviderAccount":
          await this.startProviderAccountSignIn(message.accountId, reply);
          return;
        case "copyProviderLoginLink":
          await this.copyProviderLoginLink(message.accountId, reply);
          return;
        case "cancelProviderLoginLink":
          if (this.loginLink?.accountId === message.accountId) {
            this.stopAuthenticationWatch(message.accountId);
            this.publishDetection();
            this.notice(reply, t("Sign-in cancelled."));
          }
          return;
        case "openProviderAccountCli":
          await this.openProviderAccountCli(message.accountId, reply);
          return;
        case "setProviderAccountToken":
          await this.withLocalClient((client) =>
            client.setProviderAccountToken(message.accountId, message.token),
          );
          this.stopAuthenticationWatch(message.accountId);
          this.notice(reply, t("Claude account connected."));
          await this.refreshProviderAccounts();
          return;
        case "deleteProviderAccount":
          this.stopAuthenticationWatch(message.accountId);
          await this.closeSignInProcesses(message.accountId);
          await this.withLocalClient((client) =>
            client.deleteProviderAccount(message.accountId),
          );
          await this.refreshProviderAccounts();
          return;
        case "refreshReadiness":
          this.invalidateDetection();
          void this.askForLimits(15);
          await this.refresh();
          return;
        case "refreshAccountLimits":
          await this.askForLimits(5 * 60);
          return;
        case "launchCloudHandoff": {
          const run = await this.withClient((client) =>
            client.launchCloudHandoff(message.threadId, message.agent ?? null),
          );
          this.notice(
            reply,
            t("Started {0} cloud continuation.", labelAgent(run.agent_kind)),
          );
          await this.refresh();
          return;
        }
        case "reclaimCloudRun":
          await this.withClient((client) =>
            client.reclaimCloudRun(message.threadId),
          );
          this.notice(reply, t("Reclaimed the cloud run."));
          await this.refresh();
          return;
        case "openPath":
          await vscode.env.openExternal(vscode.Uri.file(message.path));
          return;
        case "openExternal": {
          const uri = vscode.Uri.parse(message.url);
          if (uri.scheme !== "https" || !uri.authority) {
            throw new Error(t("Only HTTPS links can be opened from the workbench."));
          }
          await vscode.env.openExternal(uri);
          return;
        }
        case "setDefaults": {
          this.assertTrusted();
          if (!isAccountProvider(message.agent) || !["read_only", "workspace_write", "autonomous"].includes(message.permission)) {
            throw new Error(t("Invalid chat defaults."));
          }
          const config = preferences();
          const current = getDefaults();
          if (current.agent !== message.agent) await config.update("defaultAgent", message.agent, vscode.ConfigurationTarget.Global);
          if (current.permission !== message.permission) await config.update("defaultPermission", message.permission, vscode.ConfigurationTarget.Global);
          await this.refresh();
          return;
        }
        case "exportChat":
          await this.withClient(client => exportChat(client, message.threadId, this.askDialog));
          return;
        case "exportAccountSettings":
          await this.withLocalClient(client => exportAccountSettings(client, this.context.workspaceState, this.askDialog));
          return;
        case "importAccountSettings": {
          const imported = await this.withLocalClient(client => importAccountSettings(client, this.context.workspaceState, this.askDialog));
          if (!imported) return;
          if (imported === "accounts") await this.refreshProviderAccounts();
          await this.refresh();
          if (imported === "accounts") this.accountRequests.fire();
          return;
        }
        case "openSettings":
          await vscode.commands.executeCommand("octoaiInfinite.openSettings");
          return;
        case "openPanel":
          await vscode.commands.executeCommand("octoaiInfinite.openWorkbench");
          return;
        case "deleteQueuedTurn":
          await this.withClient((client) =>
            client.deleteQueuedTurn(message.id),
          );
          await this.refresh();
          return;
        case "updateQueuedTurn":
          await this.withClient((client) =>
            client.updateQueuedTurn(message.id, message.message),
          );
          await this.refresh();
          return;
        case "reorderQueuedTurns":
          await this.withClient((client) =>
            client.reorderQueuedTurns(message.threadId, message.orderedIds),
          );
          await this.refresh();
          return;
        case "dismissQuestions":
        case "answerQuestions":
          this.assertTrusted();
          if (!editor?.threadId || editor.threadId !== message.threadId) {
            throw new Error(t("Open this conversation before answering."));
          }
          await this.withClient(async client => {
            if (message.type === "dismissQuestions") return client.dismissQuestions(message.threadId, message.id);
            const form = editor.details?.questions?.find(q => q.id === message.id)?.questions[0]?.mcp;
            if (form?.url && JSON.parse(message.answers.mcp[0]).action === "accept") {
              const live = (await client.listPendingQuestions()).find(q =>
                q.id === message.id && q.thread_id === message.threadId);
              if (live?.questions[0]?.mcp?.url !== form.url || !form.url.startsWith("https://") ||
                  !await vscode.env.openExternal(vscode.Uri.parse(form.url))) {
                throw new Error(t("Could not reach the provider. Check the URL and connection."));
              }
            }
            return client.answerQuestions(message.threadId, message.id, message.answers);
          });
          await this.refresh();
          return;
        case "resolveApproval":
          await this.withClient((client) =>
            client.resolveApproval(message.id, message.decision),
          );
          await this.refresh();
          return;
        case "hostCollaboration":
        case "copyCollaborationInvite": {
          this.assertTrusted();
          const invite = await this.daemon.createCollaborationInvite();
          await vscode.env.clipboard.writeText(invite);
          reply?.({ type: "collaborationInvite", invite });
          this.notice(reply, "Encrypted invite copied. It expires in 15 minutes.");
          await this.refresh();
          return;
        }
        case "joinCollaboration":
          this.assertTrusted();
          await this.daemon.joinCollaboration(message.invite.trim());
          this.workspaceReposReady = null;
          this.invalidateDetection();
          this.notice(reply, "Connected to the shared workspace.");
          await this.refresh();
          return;
        case "leaveCollaboration": {
          const status = await this.daemon.collaborationStatus();
          if (status.role === "host") await this.daemon.stopCollaborationHost();
          else await this.daemon.leaveCollaboration();
          this.workspaceReposReady = null;
          this.notice(reply, status.role === "host" ? "Stopped sharing." : "Left the shared workspace.");
          await this.refresh();
          return;
        }
        case "revokeCollaborationDevice": {
          const confirm = await vscode.window.showWarningMessage(
            "Remove this device from the shared workspace?",
            { modal: true, detail: "Its encrypted credential is revoked immediately and active work is cancelled." },
            "Remove Device",
          );
          if (confirm !== "Remove Device") return;
          await this.daemon.revokeCollaborationDevice(message.deviceId);
          this.notice(reply, "Device access revoked.");
          await this.refresh();
          return;
        }
        case "cancelCollaborationAssignment":
          await this.withClient((client) =>
            client.cancelCollaborationAssignment(message.assignmentId),
          );
          this.notice(reply, "Stopped the device assignment.");
          await this.refresh();
          return;
        case "dismissCollaborationAssignmentIssue":
          await this.withClient((client) =>
            client.cancelCollaborationAssignment(message.assignmentId),
          );
          this.notice(reply, "Removed the device issue.");
          await this.refresh();
          return;
        case "retryCollaborationAssignment":
          await this.withClient((client) =>
            client.retryCollaborationAssignment(message.assignmentId),
          );
          this.notice(reply, "Device work queued again.");
          await this.refresh();
          return;
        case "addCollaborationRepoAndRetry":
          await this.addCollaborationRepoAndRetry(message.assignmentId, reply);
          return;
        case "applyCollaborationChangeSet": {
          if (message.overwrite) {
            const confirm = await vscode.window.showWarningMessage(
              "Replace overlapping local files with the device version?",
              {
                modal: true,
                detail:
                  "Infinite AI Workflow keeps a recovery copy under its app data. Unrelated local files are not touched.",
              },
              "Overwrite & Keep Backup",
            );
            if (confirm !== "Overwrite & Keep Backup") return;
          }
          const change = await this.withClient((client) =>
            client.applyCollaborationChangeSet(message.changeSetId, !!message.overwrite),
          );
          this.notice(
            reply,
            change.status === "conflict"
              ? "Overlapping local edits found. Review them before choosing overwrite."
              : "Applied the device changes to the coordinator checkout.",
          );
          await this.refresh();
          return;
        }
        case "rejectCollaborationChangeSet":
          await this.withClient((client) =>
            client.rejectCollaborationChangeSet(message.changeSetId),
          );
          this.notice(reply, "Rejected the returned changes.");
          await this.refresh();
          return;
      }
    } catch (err) {
      const text = friendlyError(err);
      operationError = text;
      if (message.type === "changeTurnPermission" && message.requestId) {
        await this.refresh();
        return;
      }
      if (!reply && (message.type === "exportAccountSettings" || message.type === "importAccountSettings")) {
        void vscode.window.showErrorMessage(text);
      }
      this.output.appendLine(`[workbench] ${text}`);
      // The request result restores the draft and opens the delivery choices.
      // Avoid leaving a second, persistent error banner behind after a retry.
      if (message.type === "submit" && message.requestId && message.steerTurnId && text.includes("Live input unavailable")) {
        await this.refresh();
        return;
      }
      reply?.(
        message.type === "assignRepos"
          ? {
              type: "repoAssignmentFailed",
              threadId: message.threadId,
              message: text,
            }
          : { type: "error", message: text },
      );
      // Action failures are transient UI feedback, not a fatal snapshot state.
      // Keeping them out of the snapshot avoids duplicate/sticky error banners.
      await this.refresh();
    } finally {
      if (message.requestId) reply?.({ type: "operationResult", requestId: message.requestId, error: operationError, ...(result && { value: result }) });
    }
  }

  private assignRepos(threadId: string, repoIds: string[]): Promise<void> {
    if (repoIds.length !== 1) throw new Error(t("Choose a working folder before starting the agent."));
    // Webview messages are delivered independently, so rapid folder changes
    // can overlap. Keep only the newest queued value and drain one write at a
    // time; every caller waits until the final value has been persisted.
    this.repoAssignmentsPending.set(threadId, [...repoIds]);
    const inFlight = this.repoAssignmentsInFlight.get(threadId);
    if (inFlight) return inFlight;

    const run = this.drainRepoAssignments(threadId).finally(() => {
      this.repoAssignmentsInFlight.delete(threadId);
    });
    this.repoAssignmentsInFlight.set(threadId, run);
    return run;
  }

  private async drainRepoAssignments(threadId: string): Promise<void> {
    try {
      while (true) {
        const repoIds = this.repoAssignmentsPending.get(threadId);
        if (!repoIds) break;
        this.repoAssignmentsPending.delete(threadId);
        await this.withClient((client) =>
          client.assignThreadRepos(threadId, repoIds),
        );
      }
      this.diffCache.delete(threadId);
      await this.refresh();

      // A selection can arrive while refresh is yielding to the daemon. Drain
      // it before resolving the shared promise so no last click is stranded.
      if (this.repoAssignmentsPending.has(threadId)) {
        await this.drainRepoAssignments(threadId);
      }
    } catch (err) {
      this.repoAssignmentsPending.delete(threadId);
      throw err;
    }
  }

  private showChatTokens(): boolean {
    const { globalState, workspaceState } = this.context;
    const saved = globalState?.get<boolean>(SHOW_CHAT_TOKENS);
    if (saved !== undefined) return saved;
    // Leave an untouched profile unset until we open a workspace with a saved choice.
    const legacy = workspaceState?.get<boolean>(SHOW_CHAT_TOKENS);
    if (typeof legacy !== "boolean") return false;
    globalState?.update(SHOW_CHAT_TOKENS, legacy).then(undefined, err =>
      this.output.appendLine(`[workbench] chat token preference: ${formatError(err)}`));
    return legacy;
  }

  refresh(error: string | null = null): Promise<void> {
    if (this.disposed) return Promise.resolve();
    if (error) this.refreshError = error;
    this.refreshQueued = true;
    if (this.refreshInflight) return this.refreshInflight;
    this.refreshInflight = (async () => {
      do {
        this.refreshQueued = false;
        const nextError = this.refreshError;
        this.refreshError = null;
        const snapshot = await withDeadline(this.snapshot(nextError), SNAPSHOT_DEADLINE_MS).catch((err) => {
          this.output.appendLine(`[workbench] refresh failed: ${formatError(err)}`);
          const message = t("The Infinite AI Workflow service is not answering. It is asked again automatically.");
          return this.lastSnapshot
            ? { ...this.lastSnapshot, loadState: "error" as const, error: message }
            : emptySnapshot(true, getDefaults(), message);
        });
        if (!this.disposed) {
          this.lastSnapshot = { ...snapshot, showChatTokens: this.showChatTokens() };
          this.snapshots.fire(this.lastSnapshot);
        }
      } while (this.refreshQueued && !this.disposed);
    })().finally(() => { this.refreshInflight = null; });
    return this.refreshInflight;
  }

  async connectLocalRepoInteractive(reply?: WebviewReply): Promise<string | undefined> {
    const repo = await this.pickWorkingFolder();
    if (repo) reply?.({ type: "repoConnected", repo });
    return repo?.id;
  }

  private async pickWorkingFolder(): Promise<Repo | undefined> {
    this.assertTrusted();
    if ((await this.daemon.collaborationStatus()).role === "member") {
      throw new Error(
        "Repositories are managed by the shared-workspace host. Keep a matching clone open locally so this device can run assignments.",
      );
    }
    const picked = await vscode.window.showOpenDialog({
      canSelectFiles: false,
      canSelectFolders: true,
      canSelectMany: false,
      openLabel: t("Select Folder"),
      title: t("Choose a Working Folder for Chat"),
    });
    const folder = picked?.[0]?.fsPath;
    if (!folder) return;

    const client = await this.daemon.getClient();
    const project = await client.ensureWorkbenchProject();
    const repo = await client.connectLocalRepo({
      project_id: project.id,
      path: folder,
    });
    await this.refresh();
    return repo;
  }

  private async addCollaborationRepoAndRetry(
    assignmentId: string,
    reply?: WebviewReply,
  ): Promise<void> {
    this.assertTrusted();
    const status = await this.daemon.collaborationStatus();
    const client = await this.daemon.getClient();
    const assignment = (await client.listCollaborationAssignments(null, false)).find(
      (item: CollaborationAssignment) => item.id === assignmentId,
    );
    if (!assignment) throw new Error("This device assignment no longer exists.");
    if (assignment.device_id !== status.deviceId) {
      throw new Error(`Open Infinite AI Workflow on ${assignment.device_name} to add its repository clone.`);
    }

    const picked = await vscode.window.showOpenDialog({
      canSelectFiles: false,
      canSelectFolders: true,
      canSelectMany: false,
      openLabel: "Add Clone and Retry",
      title: "Choose the Matching Repository Clone",
    });
    const folder = picked?.[0]?.fsPath;
    if (!folder) return;
    const root = await requiredGitRoot(folder);
    const alreadyOpen = (vscode.workspace.workspaceFolders ?? []).some(
      (workspaceFolder) => comparablePath(workspaceFolder.uri.fsPath) === comparablePath(root),
    );
    if (!alreadyOpen) {
      const added = vscode.workspace.updateWorkspaceFolders(
        vscode.workspace.workspaceFolders?.length ?? 0,
        0,
        { uri: vscode.Uri.file(root), name: path.basename(root) },
      );
      if (!added) {
        throw new Error(
          "VS Code could not add that clone to this workspace. Add it with File > Add Folder to Workspace, then retry.",
        );
      }
    }
    await client.retryCollaborationAssignment(assignmentId);
    this.notice(reply, `${path.basename(root)} added. Device work queued again.`);
    await this.refresh();
  }

  async contextDraft(id: string) {
    return this.withClient(async client => {
      const thread = await client.getAgentThread(id);
      if (!thread) throw new Error(t("This chat is no longer available."));
      const repos = await client.listThreadRepos(id);
      return {
        initialDraft: await client.chatContext(id),
        // An older chat may span several projects. Let the user choose instead of guessing.
        initialRepoIds: repos.length > 1 ? [] : repos[0] ? [repos[0].repo_id] : undefined,
        initialPermission: thread.permission,
      };
    });
  }

  async newSession(): Promise<void> {
    await this.selectThread(null);
    await this.refresh();
  }

  private async snapshot(error: string | null): Promise<WorkbenchSnapshot> {
    const defaults = getDefaults();
    if (!vscode.workspace.isTrusted) {
      return emptySnapshot(
        false,
        defaults,
        t("Trust this workspace to connect folders and run agent CLIs."),
      );
    }

    try {
      const client = await this.daemon.getClient();
      const localClient = await this.daemon.getLocalClient();
      const collaborationStatus = await this.daemon.collaborationStatus();
      await this.syncSettings(localClient);
      const project = await client.ensureWorkbenchProject();
      // Connecting workspace repos shells out to git and rarely changes mid-session;
      // do it once rather than on every event-driven refresh.
      if (collaborationStatus.role !== "member") {
        await this.ensureWorkspaceRepos(client, project.id);
      }

      // Fast path: threads/repos are cheap DB reads; agent + sandbox detection is
      // expensive (CLI probes) so it comes from a short-lived cache.
      const requestedThread = this.context.workspaceState.get<string | null>(SELECTED_THREAD_KEY);
      const [allThreads, repos, detection, questions, approvals, pilots] = await Promise.all([
        client.listAgentThreads(project.id),
        client.listRepos(project.id),
        this.detect(localClient),
        client.listPendingQuestions().catch(() => []),
        client.listPendingApprovals().catch(() => []),
        client.listAutopilots?.().catch(() => undefined),
      ]);
      const threads = filterAgentThreads(allThreads);
      const {
        agents,
        runDefaults,
        limitPolicy,
        providerAccounts,
        sandboxPolicy,
        sandboxRuntime,
        cloudPolicy,
        cloudAvailability,
        modelCatalog,
        localModels,
        localModelPolicy,
        state: detectionState,
      } = detection;
      for (const thread of threads) {
        this.maybeAutoApplyThread(thread);
      }

      const selectedThreadId = pickSelectedThread(requestedThread, threads);
      // A newer selection may refer to a chat created after this list was read.
      if (selectedThreadId !== requestedThread && requestedThread === this.context.workspaceState.get(SELECTED_THREAD_KEY)) {
        await this.selectThread(selectedThreadId);
      }

      // Another connection may have missed events of this conversation.
      if (this.transcriptClient !== client) {
        this.transcriptClient = client;
        this.invalidateTranscripts();
      }
      const [collaborationSnapshot] = await Promise.all([
        client.collaborationSnapshot(null, false),
        ...[...this.editors].map(async (editor) => {
          const id = editor.threadId;
          if (!id || !editor.visible() || !threads.some((thread) => thread.id === id)) return;
          const details = await loadThreadDetails(client, id, editor.transcript, this.output, approvals,
            this.diffCache.get(id) ?? null, this.applyResults.get(id) ?? null);
          if (editor.threadId === id && this.transcriptClient === client) {
            editor.details = { ...details, autopilot: pilots?.[id], questions: questions.filter(q => q.thread_id === id) };
          }
        }),
      ]);

      const defaultRepoIds = pickDefaultRepoIds(repos);
      return {
        loadState: "ready",
        trusted: true,
        defaults,
        project,
        selectedThreadId,
        // A chat list must not distribute attachments and long context
        // summaries to every editor. The transcript is loaded separately.
        autopilotAvailable: !!pilots,
        queueAvailable: !!client.queueAvailable,
        canKeepAwake: process.platform === "win32",
        autopilotProfiles: this.context.workspaceState.get<AutopilotConfig[]>("multiagent.autopilotProfiles") ?? [],
        threads: threads.map(thread => ({
          ...thread,
          autopilot_due: !!pilots?.[thread.id]?.due_at,
          autopilot_waiting: pilots?.[thread.id]?.phase === "help_wait",
          needs_answer: questions.some(q => q.thread_id === thread.id),
          needs_approval: approvals.some(a => a.thread_id === thread.id),
          objective: (thread.objective ?? "").split("<octoai-attachments>", 1)[0].slice(0, 2048),
          progress: "", decisions: "", open_questions: "", next_actions: "",
        })),
        repos,
        agents,
        runDefaults,
        favoriteModels: this.context.workspaceState?.get<WorkbenchSnapshot["favoriteModels"]>("multiagent.favoriteModels"),
        modelSelections: this.context.workspaceState?.get<WorkbenchSnapshot["modelSelections"]>("multiagent.modelSelections"),
        modelCatalog,
        localModels,
        localModelPolicy,
        detectionState,
        accountDetectionState: detection.accountState,
        modelDetectionState: detection.modelState,
        defaultRepoIds,
        limitPolicy,
        providerAccounts,
        authPendingAccountIds: [...this.authPendingAccounts],
        loginLinkAccountId: this.loginLink?.accountId ?? null,
        sandboxPolicy,
        sandboxRuntime,
        cloudPolicy,
        cloudAvailability,
        details: null,
        collaboration: {
          ...collaborationSnapshot,
          role: collaborationStatus.role,
          connected: collaborationStatus.connected,
          host_name: collaborationStatus.hostName,
          device_id: collaborationStatus.deviceId,
          device_name: collaborationStatus.deviceName,
        },
        error,
        // Probes can finish while thread details are loading; use their newest values.
        ...detectionFields(this.detectionCache ?? detection),
      };
    } catch (err) {
      // A transient connection failure must not erase already loaded conversations or accounts.
      if (this.lastSnapshot?.trusted) return { ...this.lastSnapshot, loadState: "error", error: formatError(err) };
      return emptySnapshot(true, defaults, formatError(err));
    }
  }

  private async submit(message: SubmitMessage, reply?: WebviewReply, editor?: ChatEditor): Promise<void> {
    this.assertTrusted();
    const text = message.message.trim();
    if (!text) return;

    const client: DaemonApi = await this.daemon.getClient();
    const collaborationStatus = await this.daemon.collaborationStatus();
    // The user can change extension settings and submit immediately; mirror
    // the effective values before admitting this turn to the daemon.
    await this.syncSettings(await this.daemon.getLocalClient());
    const project = await client.ensureWorkbenchProject();
    if (collaborationStatus.role !== "member") {
      await this.ensureWorkspaceRepos(client, project.id);
    }
    const defaults = getDefaults();
    if (!LOCAL_MODELS_ENABLED && message.localProvider) throw new Error(t("Local models are temporarily unavailable. Choose a provider model to continue."));
    if (!DOCKER_SANDBOX_ENABLED && message.executionBackend === "docker_sandbox") throw new Error(t("Docker Sandbox is temporarily unavailable. Choose host execution to continue."));
    const agent = message.agent ?? defaults.agent;
    // Explicit Auto clears the pin once. A follow-up without a menu choice
    // must not overwrite an account selected while the editor was refreshing.
    const pinned = message.pinnedAccountId === undefined ? undefined : message.pinnedAccountId?.trim() || "";
    const rotation = {
      ...(message.accountRoute !== undefined && { account_route: message.accountRoute }),
      ...(pinned !== undefined && { pinned_account_id: pinned }),
      rotate_accounts: message.rotateAccounts,
      rotation_strategy: message.rotationStrategy,
    };
    if (message.threadId && this.currentSnapshot?.threads.find(t => t.id === message.threadId)?.handoff_state === "continued") {
      throw new Error(t("This part of the chat is archived. Send your message in the latest part."));
    }
    if (pinned) {
      const account = (await client.getLimitPolicy()).accounts?.find((item) => item.id === pinned);
      if (!account?.enabled || account.agent !== agent) throw new Error(t("Choose an enabled account for this agent."));
    }
    // A custom, older daemon may silently ignore unknown JSON fields.
    const checkAccount = (thread: Pick<AgentThread, "account_route" | "pinned_account_id" | "rotate_accounts" | "rotation_strategy">) => {
      if ((message.accountRoute !== undefined && (thread?.account_route ?? "") !== message.accountRoute)
        || (pinned !== undefined && (thread?.pinned_account_id ?? "") !== pinned)
        || (message.rotationStrategy !== undefined && thread?.rotation_strategy !== message.rotationStrategy)
        || (message.rotateAccounts !== undefined && thread?.rotate_accounts !== message.rotateAccounts)) {
        throw new Error(t("The running Infinite AI Workflow service did not confirm the selected account. Update the service before sending."));
      }
    };
    const permission = message.permission ?? defaults.permission;
    const submission = message.delivery && message.clientMessageId ? {
      type: "submit" as const, delivery: message.delivery, message: text, agent, permission,
      turn: message.steerTurnId ?? null, client_message_id: message.clientMessageId,
    } : undefined;
    if ((message.delivery || message.queueMode) && !client.queueAvailable) {
      throw new Error(t("Restart all VS Code windows to load the message queue service."));
    }
    // Future messages and live instructions cannot rewrite settings on the current job.
    if (message.threadId && submission && (submission.delivery !== "now" || submission.turn)) {
      if (message.accountRoute !== undefined || pinned) {
        const current = await client.getAgentThread(message.threadId);
        if (!current || changesQueueTarget(current, message.accountRoute, pinned)) throw new Error(groupLabel("queueTarget"));
      }
      await client.changeChatQueue(message.threadId, null, submission);
      return;
    }
    const executionBackend = sanitizeBackend(
      agent,
      message.executionBackend ?? defaults.execution_backend,
    );
    const localProvider =
      LOCAL_MODELS_ENABLED && agent === "codex"
        ? sanitizeLocalProvider(
            message.localProvider ?? defaults.local_provider,
          )
        : null;
    const localBaseUrl = localProvider
      ? (blankToNull(message.localBaseUrl ?? defaults.local_base_url) ??
        defaultLocalBaseUrl(localProvider))
      : null;
    const rawModel = blankToNull(message.model ?? defaults.model);
    const model = sanitizeModelForAgent(agent, rawModel, localProvider);
    const reasoning = agent === "model_api" ? null : blankToNull(message.reasoning ?? defaults.reasoning);
    if (localProvider && !model) {
      throw new Error(
        t("Choose a local model before running with Ollama or LM Studio."),
      );
    }

    const repos = await client.listRepos(project.id).catch(() => []);
    if (!message.threadId && (message.repoIds?.length ?? 0) > 1) {
      throw new Error(t("Choose a working folder before starting the agent."));
    }
    const repoIds = resolveSubmittedRepoIds(message.repoIds, repos);
    const targetDeviceId =
      message.deviceId ??
      (collaborationStatus.role === "member"
        ? collaborationStatus.deviceId
        : null);
    if (message.editEventId) {
      if (!message.threadId || targetDeviceId) throw new Error(t("Edit messages on the device running this task."));
      checkAccount(await client.updateAgentThread(message.threadId, {
        preferred_agent: agent, ...rotation, permission, execution_backend: executionBackend,
        model, reasoning, local_provider: localProvider, local_base_url: localBaseUrl,
        task_budget: message.taskBudget,
      }));
      await client.editThreadMessage(message.threadId, message.editEventId, agent, permission, text, blankToNull(message.clientMessageId ?? null));
      if (!editor) await this.selectThread(message.threadId);
      return;
    }
    let threadId = message.threadId;
    let deviceId = targetDeviceId;
    if (threadId) {
      const currentRepos = await client.listThreadRepos(threadId).catch(() => []);
      if (!currentRepos.some((repo) => !!repo.worktree_path)) {
        await client.assignThreadRepos(threadId, repoIds);
      }
      checkAccount(await client.updateAgentThread(threadId, {
        preferred_agent: agent,
        ...rotation,
        permission,
        execution_backend: executionBackend,
        model,
        reasoning,
        local_provider: localProvider,
        local_base_url: localBaseUrl,
        task_budget: message.taskBudget,
      }));
      const activeAssignments = await client.listCollaborationAssignments(null, true).catch(() => []);
      if (activeAssignments.some((assignment) => assignment.thread_id === threadId)) {
        // An existing assignment receives a follow-up through the message queue.
        deviceId = null;
      }
    } else {
      const thread = await client.createAgentThread({
        project_id: project.id,
        title: t("New chat"),
        auto_title: true,
        objective: text,
        repo_ids: repoIds,
        preferred_agent: agent,
        ...rotation,
        permission,
        execution_backend: executionBackend,
        model,
        reasoning,
        local_provider: localProvider,
        local_base_url: localBaseUrl,
        task_budget: message.taskBudget,
      });
      checkAccount(thread);
      threadId = thread.id;
      if (message.autopilot) await client.setAutopilot(threadId, message.autopilot, false);
      if (message.queueMode) await client.changeChatQueue(threadId, 0, { type: "mode", enabled: true });
      if (editor) {
        editor.threadId = threadId;
        reply?.({ type: "threadBound", threadId });
      }
    }
    if (!editor) await this.selectThread(threadId);

    // Start the provider without waiting for a full workspace refresh. Only the
    // sending view should get the draft back, even if it has switched chats.
    const clientMessageId = blankToNull(message.clientMessageId ?? null);
    const start = async (id: string) => {
      const service = await this.daemon.getClient();
      if (deviceId) {
        await service.createCollaborationAssignment({
          thread_id: id,
          device_id: deviceId,
          agent,
          permission,
          execution_backend: executionBackend,
          message: text,
          client_message_id: clientMessageId,
        });
      } else if (message.threadId && submission) {
        await service.changeChatQueue(id, null, submission);
      } else if (message.threadId) {
        await service.sendThreadMessage(id, agent, permission, text, clientMessageId, message.steerTurnId);
      } else {
        await service.runAgentThread(id, agent, permission, text, executionBackend, clientMessageId);
      }
    };
    void start(threadId).then(
      () => this.refresh(),
      (error) => {
        this.output.appendLine(`[workbench] ${formatError(error)}`);
        reply?.({
          type: "submitFailed",
          threadId,
          clientMessageId,
          text: message.commandText ?? text,
          message: friendlyError(error),
        });
        return this.refresh();
      },
    );
  }

  private async connectWorkspaceRepos(): Promise<void> {
    this.assertTrusted();
    if ((await this.daemon.collaborationStatus()).role === "member") {
      throw new Error(
        "The host owns the shared repository list. Open matching local clones for device assignments.",
      );
    }
    const client = await this.daemon.getClient();
    const project = await client.ensureWorkbenchProject();
    this.autoConnectSuspended = false;
    await this.autoConnectWorkspaceRepos(client, project.id, true);
  }

  private async deleteRepo(repoId: string): Promise<void> {
    this.assertTrusted();
    const client = await this.daemon.getClient();
    await client.deleteRepo(repoId);
    // Otherwise the next auto-connect pass would immediately reconnect a
    // workspace folder the user just disconnected.
    this.autoConnectSuspended = true;
    await this.refresh();
  }

  private async clearRepos(): Promise<void> {
    this.assertTrusted();
    const client = await this.daemon.getClient();
    const project = await client.ensureWorkbenchProject();
    const repos = await client.listRepos(project.id).catch(() => []);
    if (repos.length === 0) return;
    const accept = t("Disconnect All");
    const confirm = await vscode.window.showWarningMessage(
      t("Disconnect all connected folders ({0})?", repos.length),
      {
        modal: true,
        detail:
          t("Sessions keep their transcripts but lose their folder assignments. Nothing is deleted from disk."),
      },
      accept,
    );
    if (confirm !== accept) return;
    await client.clearProjectRepos(project.id);
    this.autoConnectSuspended = true;
    await this.refresh();
  }

  // Auto-connect must run at most once per workspace: `refresh()` and `submit()`
  // can overlap, and two concurrent runs both observe an empty repo list and
  // connect the same folder twice.
  private ensureWorkspaceRepos(
    client: DaemonApi,
    projectId: string,
  ): Promise<void> {
    if (this.autoConnectSuspended) return Promise.resolve();
    if (!this.workspaceReposReady) {
      this.workspaceReposReady = this.autoConnectWorkspaceRepos(
        client,
        projectId,
      ).catch((err) => {
        this.workspaceReposReady = null;
        throw err;
      });
    }
    return this.workspaceReposReady;
  }

  private async autoConnectWorkspaceRepos(
    client: DaemonApi,
    projectId: string,
    notifyErrors = false,
  ): Promise<void> {
    const folders = vscode.workspace.workspaceFolders ?? [];
    if (!folders.length) return;

    // Refresh Git availability once per workspace load, including the first
    // commit made in a previously empty folder. The daemon reuses existing IDs.
    const connected = new Set<string>();
    for (const folder of folders) {
      try {
        const selected = folder.uri.fsPath;
        const key = comparablePath(selected);
        if (connected.has(key)) continue;
        await client.connectLocalRepo({ project_id: projectId, path: selected });
        connected.add(key);
      } catch (err) {
        if (notifyErrors) {
          vscode.window.showWarningMessage(
            t("Could not connect {0}: {1}", folder.name, formatError(err)),
          );
        }
      }
    }
  }

  private async startSandboxLogin(
    codex: boolean,
    reply?: WebviewReply,
  ): Promise<void> {
    this.assertTrusted();
    const client = await this.daemon.getClient();
    const prompt = codex
      ? await client.codexSandboxLogin()
      : await client.sandboxLogin();
    const promptUri = vscode.Uri.parse(prompt.url);
    if (promptUri.scheme !== "https" || !promptUri.authority) {
      throw new Error(t("Sandbox sign-in returned an invalid HTTPS URL."));
    }
    reply?.({ type: "sandboxLoginPrompt", prompt, codex });
    await vscode.env.openExternal(promptUri);
  }

  private async startAgentSignIn(
    agent: AgentKind,
    reply?: WebviewReply,
  ): Promise<void> {
    this.assertTrusted();
    const client = await this.daemon.getClient();
    const statuses: AgentStatus[] = await client
      .detectAgents()
      .catch(() => []);
    const status = statuses.find((item) => item.kind === agent);
    const binary = status?.binary_path;
    if (!status?.installed || !binary) {
      this.notice(
        reply,
        t("{0} CLI is not installed or could not be found.", labelAgent(agent)),
      );
      return;
    }
    const terminal = vscode.window.createTerminal(t("{0} Sign In", labelAgent(agent)));
    terminal.show(true);
    terminal.sendText(signInCommand(agent, binary, vscode.env.shell), true);
    this.notice(reply, t("Opened {0} sign-in in a terminal.", labelAgent(agent)));
  }

  private trackSignIn(accountId: string, cancel: () => void, closed: Promise<void>): void {
    const process = { accountId, cancel, closed };
    this.signInProcesses.add(process);
    void closed.then(() => this.signInProcesses.delete(process));
  }

  private async closeSignInProcesses(accountId: string): Promise<void> {
    // Keep tracking cancelled sessions until their files are released, including
    // when the user clicks Cancel immediately before removing the account.
    const pending = [...this.signInProcesses].filter(p => p.accountId === accountId);
    for (const p of pending) p.cancel();
    if (pending.length) await withDeadline(Promise.all(pending.map(p => p.closed)), 10_000);
  }

  private async copyProviderLoginLink(accountId: string, reply?: WebviewReply): Promise<void> {
    this.assertTrusted();
    if (vscode.env.remoteName) throw new Error(t("Open a local VS Code window to sign in through your browser."));
    if (this.loginLink && this.loginLink.accountId !== accountId || !this.loginLink && this.authPendingAccounts.has(accountId)) {
      throw new Error(t("Finish or cancel the sign-in in the other window first."));
    }
    const existing = this.loginLink;
    if (!existing) {
      const launch = await this.withLocalClient(client => client.providerAccountAuthLaunch(accountId));
      if (this.disposed || launch.agent !== "codex" || launch.account_id !== accountId) {
        throw new Error(t("Sign-in failed. Try signing in again."));
      }
      const session = codexLoginLink(launch);
      this.trackSignIn(accountId, session.cancel, session.closed);
      this.loginLink = { accountId, session };
      this.authPendingAccounts.add(accountId);
      void session.done.then(async success => {
        if (this.disposed || this.loginLink?.session !== session) return;
        this.loginLink = undefined;
        this.authPendingAccounts.delete(accountId);
        this.publishDetection();
        if (!success) {
          this.notice(reply, t("Sign-in cancelled or timed out."));
          return;
        }
        this.invalidateDetection();
        const accounts = await this.refreshProviderAccounts();
        if (accounts.some(a => a.id === accountId && a.authenticated)) {
          this.notice(reply, t("{0} connected.", launch.label));
          void this.askForLimits(5 * 60);
        } else this.notice(reply, t("Could not verify sign-in. Sign in again or retry the account check."));
      }).catch(() => this.notice(reply, t("Could not verify sign-in. Sign in again or retry the account check.")));
    }
    const current = this.loginLink!;
    const link = await current.session.link;
    if (!link || this.loginLink !== current) throw new Error(t("Sign-in failed. Try signing in again."));
    try { await vscode.env.clipboard.writeText(link); }
    catch {
      if (!existing && this.loginLink === current) this.stopAuthenticationWatch(accountId);
      throw new Error(t("Copy failed"));
    }
    this.publishDetection();
    this.notice(reply, t("Copied") + ". " + t("Finish signing in to {0} in your browser.", "Codex"));
  }

  private async startProviderAccountSignIn(
    accountId: string,
    reply?: WebviewReply,
  ): Promise<void> {
    this.assertTrusted();
    if (this.authPendingAccounts.has(accountId)) return;
    const launch = await this.withLocalClient((client) =>
      client.providerAccountAuthLaunch(accountId),
    );
    const terminal = vscode.window.createTerminal({
      name: `${labelAgent(launch.agent)}: ${launch.label}`,
      shellPath: launch.binary,
      shellArgs: launch.args,
      env: Object.fromEntries(launch.env),
      message: launch.instructions,
    });
    const processId = terminal.processId;
    const closed = new Promise<void>(resolve => {
      const subscription = vscode.window.onDidCloseTerminal(closedTerminal => {
        if (closedTerminal !== terminal) return;
        subscription.dispose();
        resolve();
      });
    }).then(async () => {
      // On Windows VS Code can close the terminal before its shell releases
      // the isolated profile. Signal 0 only checks whether the process exists.
      if (process.platform !== "win32") return;
      const pid = await processId;
      if (!pid) return;
      for (let attempt = 0; attempt < 100; attempt++) {
        try { process.kill(pid, 0); }
        catch { return; }
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    });
    this.trackSignIn(accountId, () => terminal.dispose(), closed);
    terminal.show(true);
    this.authPendingAccounts.add(accountId);
    this.notice(reply, t("Waiting for {0} sign-in…", launch.label));
    await this.refresh();
    this.watchProviderAuthentication(accountId, launch.label, reply);
  }

  private watchProviderAuthentication(
    accountId: string,
    label: string,
    reply?: WebviewReply,
  ): void {
    this.stopAuthenticationWatch(accountId, false);
    this.authPendingAccounts.add(accountId);
    const startedAt = Date.now();
    const check = async () => {
      if (this.disposed || !this.authPendingAccounts.has(accountId)) return;
      try {
        const statuses = await this.refreshProviderAccounts();
        if (this.disposed || !this.authPendingAccounts.has(accountId)) return;
        const status = statuses.find((item) => item.id === accountId);
        if (!status) {
          this.stopAuthenticationWatch(accountId);
          return;
        }
        if (status.authenticated) {
          this.stopAuthenticationWatch(accountId);
          this.invalidateDetection();
          this.notice(reply, t("{0} connected.", label));
          if (status.agent === "codex") void this.askForLimits(5 * 60);
          await this.refresh();
          return;
        }
      } catch (err) {
        this.output.appendLine(
          `[workbench] account sign-in check delayed: ${formatError(err)}`,
        );
      }
      if (this.disposed || !this.authPendingAccounts.has(accountId)) return;
      if (Date.now() - startedAt >= 10 * 60_000) {
        this.stopAuthenticationWatch(accountId);
        this.notice(reply, t("Sign-in is still open for {0}. Refresh after finishing.", label));
        await this.refresh();
        return;
      }
      const delay = Date.now() - startedAt < 15_000 ? 750 : 1_500;
      this.authWatchTimers.set(accountId, setTimeout(() => void check(), delay));
    };
    this.authWatchTimers.set(accountId, setTimeout(() => void check(), 500));
  }

  private stopAuthenticationWatch(accountId: string, clearPending = true): void {
    if (clearPending && this.loginLink?.accountId === accountId) {
      this.loginLink.session.cancel();
      this.loginLink = undefined;
    }
    const timer = this.authWatchTimers.get(accountId);
    if (timer) clearTimeout(timer);
    this.authWatchTimers.delete(accountId);
    if (clearPending) this.authPendingAccounts.delete(accountId);
  }

  private async refreshProviderAccounts(): Promise<ProviderAccountStatus[]> {
    const client = await this.daemon.getLocalClient();
    const revision = ++this.accountRevision;
    const providerAccounts = await client.providerAccountStatuses();
    // Status discovery may register a shared sign-in. Read its resulting policy.
    const currentPolicy = await client.getLimitPolicy();
    if (this.detectionCache && revision === this.accountRevision) {
      this.detectionCache = {
        ...this.detectionCache,
        limitPolicy: normalizeLimitPolicy(currentPolicy),
        providerAccounts,
        accountState: "ready",
      };
    }
    if (this.detectionCache?.at === 0) this.detect(client);
    if (this.lastSnapshot?.trusted) this.publishDetection();
    else await this.refresh();
    return providerAccounts;
  }

  private async openProviderAccountCli(
    accountId: string,
    reply?: WebviewReply,
  ): Promise<void> {
    this.assertTrusted();
    const launch = await this.withLocalClient((client) =>
      client.providerAccountToolingLaunch(accountId),
    );
    const terminal = vscode.window.createTerminal({
      name: `${labelAgent(launch.agent)} tools: ${launch.label}`,
      shellPath: launch.binary,
      shellArgs: launch.args,
      env: Object.fromEntries(launch.env),
      message: launch.instructions,
    });
    terminal.show(true);
    this.notice(reply, t("Opened {0} CLI.", launch.label));
  }

  private watchGitChanges(): void {
    type Repository = { rootUri: vscode.Uri; state: { onDidChange: vscode.Event<void> } };
    const extension = vscode.extensions?.getExtension<{ getAPI(version: number): { repositories: Repository[]; onDidOpenRepository: vscode.Event<Repository>; onDidCloseRepository: vscode.Event<Repository> } }>("vscode.git");
    if (!extension) return;
    void Promise.resolve(extension.activate()).then((git) => {
      if (this.disposed) return;
      // The API hands out a new object for the same repository every time.
      const listeners = new Map<string, vscode.Disposable>();
      const detach = (repo: Repository) => {
        listeners.get(repo.rootUri.fsPath)?.dispose();
        listeners.delete(repo.rootUri.fsPath);
      };
      const listen = (repo: Repository) => repo.state.onDidChange(() => {
        if (!this.reviews.size || !vscode.workspace.isTrusted || this.disposed) return;
        const root = path.resolve(repo.rootUri.fsPath).toLowerCase();
        if (!this.lastSnapshot?.repos.some((item) => item.local_path && path.resolve(item.local_path).toLowerCase() === root)) return;
        const matching = [...this.editors].filter((editor) => editor.visible() && editor.threadId && this.reviews.has(editor.threadId)
          && editor.details?.repos.some((link) => link.worktree_path && path.resolve(link.worktree_path).toLowerCase() === root));
        if (!matching.length) return;
        if (this.gitDiffTimer) clearTimeout(this.gitDiffTimer);
        this.gitDiffTimer = setTimeout(() => {
          this.gitDiffTimer = null;
          for (const editor of matching) {
            if (editor.threadId && this.reviews.has(editor.threadId) && !this.disposed) void this.loadDiff(editor.threadId);
          }
        }, 250);
      });
      const attach = (repo: Repository) => {
        detach(repo);
        listeners.set(repo.rootUri.fsPath, listen(repo));
      };
      const api = git.getAPI(1);
      api.repositories.forEach(attach);
      this.gitSubscriptions.push(api.onDidOpenRepository(attach), api.onDidCloseRepository(detach), {
        dispose: () => listeners.forEach((listener) => listener.dispose()),
      });
    }).catch((error) => this.output.appendLine(`[workbench] Git change tracking unavailable: ${formatError(error)}`));
  }

  private async loadDiff(threadId: string): Promise<void> {
    const existing = this.diffRequests.get(threadId);
    if (existing) { this.diffRefreshPending.add(threadId); return existing; }
    const task = (async () => {
      do {
        this.diffRefreshPending.delete(threadId);
        await this.readDiff(threadId);
      } while (!this.disposed && this.diffRefreshPending.has(threadId));
    })().finally(() => this.diffRequests.delete(threadId));
    this.diffRequests.set(threadId, task);
    return task;
  }

  private async readDiff(threadId: string): Promise<void> {
    this.diffCache.set(threadId, { state: "loading", diff: null });
    await this.refresh();
    try {
      const diff = await this.withClient((client) =>
        client.threadDiff(threadId),
      );
      this.diffCache.set(threadId, { state: "ready", diff });
    } catch (err) {
      this.output.appendLine(
        `[workbench] threadDiff failed: ${formatError(err)}`,
      );
      this.diffCache.set(threadId, { state: "error", diff: null });
    }
    await this.refresh();
  }

  private async withClient<T>(
    fn: (client: DaemonApi) => Promise<T>,
  ): Promise<T> {
    this.assertTrusted();
    const client = await this.daemon.getClient();
    return fn(client);
  }

  async bindChatGroups(changes: Map<string, string>) {
    this.assertTrusted();
    await this.withLocalClient(async client => {
      const policy = await client.getLimitPolicy();
      for (const [id, route] of changes) {
        if (route && !policy.account_groups?.some(g => g.id === route)) throw new Error(t("Invalid session groups."));
        const saved = await client.updateAgentThread(id, { account_route: route || "auto", pinned_account_id: "" });
        if (saved.account_route !== (route || "auto")) throw new Error(t("Update the Infinite AI Workflow service to change account switching."));
      }
    });
  }

  private async withLocalClient<T>(
    fn: (client: DaemonApi) => Promise<T>,
  ): Promise<T> {
    this.assertTrusted();
    return fn(await this.daemon.getLocalClient());
  }

  private detectInflight: Promise<DetectionCache> | null = null;
  private detectionRevision = 0;
  private accountRevision = 0;
  private accountEventRefresh: Promise<void> | null = null;
  private accountEventRefreshQueued = false;

  /** The numbers on screen stay when this fails, so nobody has to be told. */
  private async askForLimits(maxAgeSecs: number): Promise<void> {
    try {
      await this.withLocalClient((client) => client.refreshAccountLimits(maxAgeSecs));
    } catch (err) {
      this.output.appendLine(`[workbench] account limits were not requested: ${formatError(err)}`);
    }
  }

  private refreshAccountsAfterTransition(): void {
    if (this.disposed) return;
    this.accountEventRefreshQueued = true;
    if (this.accountEventRefresh) return;
    this.accountEventRefresh = (async () => {
      do {
        this.accountEventRefreshQueued = false;
        try { await this.refreshProviderAccounts(); }
        catch (err) { this.output.appendLine(`[workbench] account transition refresh failed: ${formatError(err)}`); }
      } while (this.accountEventRefreshQueued && !this.disposed);
    })()
      .finally(() => { this.accountEventRefresh = null; });
  }

  private invalidateDetection(): void {
    this.detectionRevision++;
    // Keep the last successful values on screen while probes run.
    if (this.detectionCache) this.detectionCache = { ...this.detectionCache, at: 0 };
  }

  /**
   * Agent/sandbox detection shells out to CLIs and can take seconds, so it must
   * never block a snapshot. Serve the last-known values immediately; when stale,
   * kick off a background re-probe that patches its fields as they arrive.
   */
  private detect(client: DaemonApi): DetectionCache {
    const cached = this.detectionCache;
    if (cached) {
      if (Date.now() - cached.at >= DETECTION_TTL_MS && !this.detectInflight) {
        void this.runDetection(client).then(() => this.finishDetection(client));
      }
      return cached;
    }
    const loading = emptyDetectionCache("loading");
    this.detectionCache = loading;
    void this.runDetection(client).then(() => this.finishDetection(client));
    return loading;
  }

  private runDetection(client: DaemonApi): Promise<DetectionCache> {
    if (this.detectInflight) return this.detectInflight;
    const accountRevision = this.accountRevision;
    const detectionRevision = this.detectionRevision;
    if (!this.detectionCache) this.detectionCache = emptyDetectionCache("loading");
    const publish = (patch: Partial<DetectionCache>, accounts = false) => {
      if (this.disposed || detectionRevision !== this.detectionRevision || (accounts && accountRevision !== this.accountRevision)) return;
      this.detectionCache = { ...this.detectionCache!, ...patch };
      // Publish only detection fields; no database reads or transcript transfer.
      this.publishDetection();
    };
    this.detectInflight = (async () => {
      let probeFailed = false;
      const [
        agents,
        runDefaults,
        modelCatalog,
        localModels,
        limitPolicy,
        providerAccounts,
        sandboxPolicy,
        sandboxRuntime,
        cloudPolicy,
        cloudAvailability,
        localModelPolicy,
      ] = await Promise.all([
        client
          .detectAgents()
          .then(filterAgentStatuses)
          .then((agents) => { publish({ agents }); return agents; })
          .catch((err) => {
            probeFailed = true;
            this.output.appendLine(
              `[workbench] agent detection failed: ${formatError(err)}`,
            );
            return this.detectionCache?.agents ?? [];
          }),
        client
          .agentRunDefaults()
          .then(filterRunDefaults)
          .then((runDefaults) => { publish({ runDefaults }); return runDefaults; })
          .catch(() => this.detectionCache?.runDefaults ?? []),
        client
          .agentModelCatalog()
          .then(filterModelCatalog)
          .then((modelCatalog) => { publish({ modelCatalog, modelState: "ready" }); return modelCatalog; })
          .catch((err) => {
            probeFailed = true;
            this.output.appendLine(`[workbench] model detection failed: ${formatError(err)}`);
            publish({ modelState: "error" });
            return this.detectionCache?.modelCatalog ?? [];
          }),
        LOCAL_MODELS_ENABLED ? client.detectLocalModels().catch(() => []) : Promise.resolve([]),
        client
          .getLimitPolicy()
          .then(normalizeLimitPolicy)
          .then((limitPolicy) => { publish({ limitPolicy }, true); return limitPolicy; })
          .catch(() => { probeFailed = true; return this.detectionCache?.limitPolicy ?? null; }),
        client.providerAccountStatuses().then(async (providerAccounts) => {
          publish({ providerAccounts, accountState: "ready" }, true);
          // Another window or an older service may have changed the pool during the probes.
          const limitPolicy = normalizeLimitPolicy(await client.getLimitPolicy());
          publish({ limitPolicy }, true);
          return providerAccounts;
        }).catch((err) => {
          probeFailed = true;
          this.output.appendLine(`[workbench] account detection failed: ${formatError(err)}`);
          publish({ accountState: "error" }, true);
          return this.detectionCache?.providerAccounts ?? [];
        }),
        client.getSandboxPolicy().catch(() => null),
        DOCKER_SANDBOX_ENABLED ? client.detectSandboxRuntime().catch(() => null) : Promise.resolve(null),
        client
          .getCloudPolicy()
          .then(normalizeCloudPolicy)
          .catch(() => null),
        CLOUD_CONTINUITY_ENABLED ? client
          .cloudAvailability()
          .then(filterCloudAvailability)
          .catch(() => []) : Promise.resolve([]),
        client
          .getLocalModelPolicy()
          .then(normalizeLocalModelPolicy)
          .catch(() => null),
      ]);
      const next: DetectionCache = {
        at: Date.now(),
        agents,
        runDefaults,
        limitPolicy: this.detectionCache?.limitPolicy ?? limitPolicy,
        providerAccounts,
        sandboxPolicy,
        sandboxRuntime,
        cloudPolicy,
        cloudAvailability,
        modelCatalog,
        localModels,
        localModelPolicy,
        state: probeFailed ? "error" : "ready",
        accountState: this.detectionCache?.accountState,
        modelState: this.detectionCache?.modelState,
      };
      if (accountRevision !== this.accountRevision && this.detectionCache) {
        next.providerAccounts = this.detectionCache.providerAccounts;
        next.limitPolicy = this.detectionCache.limitPolicy;
      }
      if (detectionRevision !== this.detectionRevision) {
        // An account switch or settings edit invalidated this probe. Keep it stale
        // so the changed entitlement gets its own probe as soon as this one ends.
        this.detectionCache = { ...this.detectionCache!, at: 0 };
      } else this.detectionCache = next;
      return this.detectionCache;
    })()
      .catch((err) => {
        this.output.appendLine(
          `[workbench] detection failed: ${formatError(err)}`,
        );
        const failed = { ...(this.detectionCache ?? emptyDetectionCache("error")), at: detectionRevision === this.detectionRevision ? Date.now() : 0, state: "error" as const };
        this.detectionCache = failed;
        return failed;
      })
      .finally(() => {
        this.detectInflight = null;
      });
    return this.detectInflight;
  }

  private publishDetection(): void {
    if (this.disposed || !this.detectionCache || !this.lastSnapshot?.trusted) return;
    const patch = { ...detectionFields(this.detectionCache), authPendingAccountIds: [...this.authPendingAccounts],
      loginLinkAccountId: this.loginLink?.accountId ?? null };
    this.lastSnapshot = { ...this.lastSnapshot, ...patch };
    this.detectionUpdates.fire(patch);
  }

  private finishDetection(client: DaemonApi): void {
    this.publishDetection();
    if (!this.disposed && this.detectionCache?.at === 0) this.detect(client);
  }

  private async syncSettings(client: DaemonApi): Promise<void> {
    const settings = getSettingsSnapshot();
    const encoded = JSON.stringify(settings);
    if (encoded === this.lastSyncedSettings) return;

    const [limitPolicy, sandboxPolicy, cloudPolicy, localModelPolicy] =
      await Promise.all([
        client.getLimitPolicy().catch(() => null),
        client.getSandboxPolicy().catch(() => null),
        client.getCloudPolicy().catch(() => null),
        client.getLocalModelPolicy().catch(() => null),
      ]);
    if (limitPolicy) {
      await client.setLimitPolicy(
        normalizeLimitPolicy({
          ...limitPolicy,
          resume_with_earliest: settings.resumeWithEarliestAgent,
          agent_profiles: settings.agentProfiles,
        }),
      );
    }
    if (cloudPolicy) {
      await client.setCloudPolicy(
        normalizeCloudPolicy({
          ...cloudPolicy,
          enabled: CLOUD_CONTINUITY_ENABLED && settings.cloudAutoCarryover,
          continue_on_sleep: settings.cloudCarryOverOnSleep,
          continue_on_shutdown: settings.cloudCarryOverOnShutdown,
          allow_cross_provider:
            settings.cloudProviderStrategy === "switch_provider",
          provider_priority: settings.cloudProviderPriority,
          require_approval: settings.cloudRequireApproval,
          max_concurrent_cloud_runs: settings.cloudMaxConcurrentRuns,
          codex_env_id: blankToNull(settings.cloudCodexEnvId),
        }),
      );
    }
    if (localModelPolicy) {
      await client.setLocalModelPolicy(
        normalizeLocalModelPolicy({
          ...localModelPolicy,
          auto_resume_cloud: CLOUD_CONTINUITY_ENABLED && settings.localAutoResumeCloud,
          use_local_fallback: LOCAL_MODELS_ENABLED && settings.localUseFallback,
          switch_back_to_cloud: CLOUD_CONTINUITY_ENABLED && settings.localSwitchBackToCloud,
          probe_interval_secs: settings.localProbeIntervalSeconds,
          ollama_base_url:
            blankToNull(settings.localOllamaBaseUrl) ??
            localModelPolicy.ollama_base_url,
          lm_studio_base_url:
            blankToNull(settings.localLmStudioBaseUrl) ??
            localModelPolicy.lm_studio_base_url,
        }),
      );
    }
    if (sandboxPolicy) {
      await client.setSandboxPolicy({
        ...sandboxPolicy,
        default_backend: DOCKER_SANDBOX_ENABLED ? settings.defaultExecutionBackend : "host",
        max_concurrent_sandboxes: settings.sandboxMaxConcurrent,
        cpus: settings.sandboxCpus,
        memory: settings.sandboxMemory,
        network_preset: settings.sandboxNetworkPreset,
      });
    }
    this.lastSyncedSettings = encoded;
  }

  /**
   * The VS Code settings are the durable source of truth for the cloud
   * carryover policy (syncSettings pushes them to the daemon on every change),
   * so a policy applied from the webview sheet must be written back to the
   * configuration or the next sync would silently revert it.
   */
  private async mirrorCloudPolicyToConfig(policy: CloudPolicy): Promise<void> {
    const config = preferences();
    const target = vscode.ConfigurationTarget.Global;
    await Promise.all([
      config.update("cloud.autoCarryover", policy.enabled, target),
      config.update("cloud.carryOverOnSleep", policy.continue_on_sleep, target),
      config.update(
        "cloud.carryOverOnShutdown",
        policy.continue_on_shutdown,
        target,
      ),
      config.update(
        "cloud.providerStrategy",
        policy.allow_cross_provider ? "switch_provider" : "same_provider",
        target,
      ),
      config.update(
        "cloud.providerPriority",
        normalizeAgentPriority(policy.provider_priority),
        target,
      ),
      config.update("cloud.requireApproval", policy.require_approval, target),
      config.update(
        "cloud.maxConcurrentRuns",
        policy.max_concurrent_cloud_runs,
        target,
      ),
      config.update("cloud.codexEnvId", policy.codex_env_id ?? "", target),
    ]);
  }

  private async mirrorLimitPolicyToConfig(policy: LimitPolicy): Promise<void> {
    const config = preferences();
    const target = vscode.ConfigurationTarget.Global;
    const updates: Array<[string, unknown]> = [
      ["autoResumeOnLimitReset", policy.resume_with_earliest],
      ...(["claude_code", "codex"] as const).flatMap((agent) => {
        const profile = policy.agent_profiles?.find((item) => item.agent === agent);
        const prefix = agent === "codex" ? "codex" : "claude";
        return [
          [`${prefix}.model`, profile?.model ?? ""] as [string, unknown],
          [`${prefix}.reasoning`, profile?.reasoning ?? ""] as [string, unknown],
        ];
      }),
    ];
    await Promise.all(updates.map(async ([key, value]) => {
      if (!config.inspect(key)) {
        this.output.appendLine(`[workbench] skipped unavailable setting octoaiInfinite.${key}`);
        return;
      }
      try {
        await config.update(key, value, target);
      } catch (err) {
        this.output.appendLine(
          `[workbench] could not mirror octoaiInfinite.${key}: ${formatError(err)}`,
        );
      }
    }));
  }

  private async mirrorSandboxPolicyToConfig(
    policy: SandboxPolicy,
  ): Promise<void> {
    const config = preferences();
    const target = vscode.ConfigurationTarget.Global;
    await Promise.all([
      config.update("defaultExecutionBackend", policy.default_backend, target),
      config.update(
        "sandbox.maxConcurrent",
        policy.max_concurrent_sandboxes,
        target,
      ),
      config.update("sandbox.cpus", policy.cpus, target),
      config.update("sandbox.memory", policy.memory, target),
      config.update("sandbox.networkPreset", policy.network_preset, target),
    ]);
  }

  private async mirrorLocalModelPolicyToConfig(
    policy: LocalModelPolicy,
  ): Promise<void> {
    const config = preferences();
    const target = vscode.ConfigurationTarget.Global;
    await Promise.all([
      config.update("local.useFallback", policy.use_local_fallback, target),
      config.update(
        "local.probeIntervalSeconds",
        policy.probe_interval_secs,
        target,
      ),
      config.update("local.ollamaBaseUrl", policy.ollama_base_url, target),
      config.update("local.lmStudioBaseUrl", policy.lm_studio_base_url, target),
    ]);
  }

  async selectThread(threadId: string | null): Promise<void> {
    await this.context.workspaceState.update(SELECTED_THREAD_KEY, threadId);
  }

  private onDaemonEvent(event: AppEvent): void {
    if (event.type === "event_gap") {
      this.invalidateTranscripts();
      this.invalidateDetection();
      void this.refresh();
      return;
    }
    if (event.type === "agent_thread_event") {
      const data = event.data as AgentThreadEvent;
      for (const editor of this.editors) editor.transcript.apply(data);
      this.threadEvents.fire(data);
      // Cumulative streaming updates already reach the webview directly. Only
      // durable events/completion need a workspace snapshot; gaps recover below.
      if ((data.data as { streaming?: boolean } | null)?.streaming === true) return;
      if (data.thread_id) this.diffCache.delete(data.thread_id);
    }
    if (event.type === "agent_thread_updated") {
      const data = event.data as Partial<AgentThread>;
      const previous = this.lastSnapshot?.threads.find((thread) => thread.id === data.id);
      if ((data.provider_account_id && data.provider_account_id !== previous?.provider_account_id) ||
          (data.status === "waiting_for_limit" && previous?.status !== data.status) ||
          (data.handoff_state === "budget_paused_provider_limit" && previous?.handoff_state !== data.handoff_state) ||
          (previous?.status === "waiting_for_limit" && data.status === "running")) this.refreshAccountsAfterTransition();
      if (data.id && data.status === "running") {
        this.diffCache.delete(data.id);
        this.applyResults.delete(data.id);
        this.autoAppliedThreads.delete(data.id);
      }
      this.maybeAutoApplyThread(data);
    }
    const refusal = newAccountRefusal(event);
    if (refusal) {
      this.refreshAccountsAfterTransition();
      void this.announceRefusal(refusal).catch((err) =>
        this.output.appendLine(`[workbench] sign-in did not start: ${formatError(err)}`),
      );
    }
    const stopped = stoppedChat(event);
    if (stopped) {
      const title = this.lastSnapshot?.threads.find((thread) => thread.id === stopped.threadId)?.title;
      this.output.appendLine(`[workbench] chat ${stopped.threadId} has stopped: ${stopped.reason}`);
      void vscode.window.showWarningMessage(stoppedChatText(stopped.reason, title));
    }
    if (event.type === "cloud_run_updated") {
      const data = event.data as { thread_id?: string };
      if (data.thread_id) this.diffCache.delete(data.thread_id);
    }
    if (event.type === "provider_accounts_changed") {
      this.refreshAccountsAfterTransition();
      return;
    }
    if (event.type === "provider_usage_updated") {
      this.applyUsage(event.data as { agent: AgentKind; usage: ProviderUsage; account_id?: string | null });
      return;
    }
    // Surface approvals and questions immediately. Everything else is
    // throttled (not debounced): a continuous token stream must keep painting
    // instead of postponing the refresh until the provider pauses.
    const immediate =
      event.type === "questions_changed" || event.type === "approval_requested" || event.type === "approval_resolved";
    if (immediate) {
      this.cancelScheduledRefresh();
      void this.refresh();
      return;
    }
    // Commands and replies already travel directly to the webview and change
    // nothing else, so they only ask for an occasional reconciliation. A busy
    // agent finishes several of them every second.
    const routine =
      event.type === "agent_thread_event" &&
      ROUTINE_THREAD_EVENTS.has((event.data as AgentThreadEvent).kind);
    this.scheduleRefresh(routine ? 3_000 : 80);
  }

  /** A run reports its limits with every answer. Only the numbers change on screen. */
  private applyUsage({ agent, usage, account_id }: { agent: AgentKind; usage: ProviderUsage; account_id?: string | null }): void {
    if (!this.detectionCache) return;
    const { agents, providerAccounts } = this.detectionCache;
    const patch = account_id
      ? { providerAccounts: providerAccounts.map((account) => (account.id === account_id ? { ...account, usage } : account)) }
      : { agents: agents.map((status) => (status.kind === agent ? { ...status, usage } : status)) };
    this.detectionCache = { ...this.detectionCache, ...patch };
    if (this.disposed || !this.lastSnapshot?.trusted) return;
    this.lastSnapshot = { ...this.lastSnapshot, ...patch };
    this.detectionUpdates.fire(patch);
  }

  /**
   * The work goes on without the user, but only they can sign the account in
   * again. The notification stays in the list of VS Code until it is dismissed.
   */
  private async announceRefusal(refusal: AccountRefusal): Promise<void> {
    this.output.appendLine(`[workbench] ${refusal.agent} refused ${refusal.name}: ${refusal.message}`);
    const signIn = t("Sign in again");
    const show = t("Show accounts");
    const title = this.lastSnapshot?.threads.find((thread) => thread.id === refusal.threadId)?.title;
    const picked = await vscode.window.showWarningMessage(
      accountRefusalText(refusal, title),
      ...(refusal.reason === "sign_in" ? [signIn, show] : [show]),
    );
    if (picked === signIn) await this.startProviderAccountSignIn(refusal.accountId);
    else if (picked === show) this.accountRequests.fire();
  }

  /** Refresh within `delay`. An earlier appointment stays, a later one moves forward. */
  private scheduleRefresh(delay: number): void {
    const due = Date.now() + delay;
    if (this.refreshTimer && this.refreshDue <= due) return;
    this.cancelScheduledRefresh();
    this.refreshDue = due;
    this.refreshTimer = setTimeout(() => {
      this.refreshTimer = null;
      void this.refresh();
    }, delay);
  }

  private cancelScheduledRefresh(): void {
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
    this.refreshTimer = null;
  }

  private maybeAutoApplyThread(thread: Partial<AgentThread>): void {
    if (
      thread.id &&
      thread.status === "review" &&
      thread.permission &&
      thread.permission !== "read_only" &&
      !this.autoAppliedThreads.has(thread.id)
    ) {
      this.autoAppliedThreads.add(thread.id);
      void this.autoApplyThreadChanges(thread.id);
    }
  }

  private async autoApplyThreadChanges(threadId: string): Promise<void> {
    if (this.autoApplyInFlight.has(threadId)) return;
    if (!this.autoAppliedThreads.has(threadId)) return;
    this.autoApplyInFlight.add(threadId);
    try {
      const result = await this.withClient(async (client) => {
        const repos = await client.listThreadRepos(threadId).catch(() => []);
        const hasManagedWorkspace = repos.some(
          (repo) =>
            Boolean(repo.worktree_path && repo.branch?.startsWith("am/thread-")),
        );
        if (!hasManagedWorkspace) return null;
        return client.applyThreadChanges(threadId);
      });
      if (!result) return;
      this.applyResults.set(threadId, result);
      this.diffCache.delete(threadId);
      if (result.applied) {
        this.output.appendLine(
          `[workbench] auto-applied managed changes for thread ${threadId}`,
        );
      } else if (result.blockers.length) {
        this.output.appendLine(
          `[workbench] auto-apply blocked for thread ${threadId}: ${result.blockers.join(", ")}`,
        );
      }
    } catch (err) {
      this.output.appendLine(
        `[workbench] auto-apply failed for thread ${threadId}: ${formatError(err)}`,
      );
    } finally {
      this.autoApplyInFlight.delete(threadId);
      await this.refresh();
    }
  }

  private notice(reply: WebviewReply | undefined, message: string): void {
    reply?.({ type: "notice", message });
  }

  private assertTrusted(): void {
    if (!vscode.workspace.isTrusted) {
      throw new Error(
        t("Trust this workspace before connecting folders or running agents."),
      );
    }
  }
}

async function loadThreadDetails(
  client: DaemonApi,
  threadId: string,
  transcript: TranscriptCache,
  output: Pick<vscode.OutputChannel, "appendLine">,
  approvals: ThreadDetails["approvals"],
  diffEntry: DiffCacheEntry | null,
  applyResult: AgentThreadApplyResult | null,
): Promise<ThreadDetails> {
  const [, activities, repos, turns, queued, cloudRuns, chatQueue] =
    await Promise.all([
    transcript
      .ensure(threadId, (id, page) => client.listThreadEvents(id, page))
      .catch((err) => {
        output.appendLine(
          `[workbench] listThreadEvents failed: ${formatError(err)}`,
        );
      }),
    client
      .listThreadActivity(threadId, 250)
      .catch((err) => {
        output.appendLine(
          `[workbench] listThreadActivity failed: ${formatError(err)}`,
        );
        return [];
      }),
    client.listThreadRepos(threadId).catch(() => []),
    client.listThreadTurns(threadId).catch(() => []),
    client.listQueuedTurns(threadId).catch(() => []),
    client.listCloudRuns(threadId).catch(() => []),
    client.queueAvailable ? client.getChatQueue(threadId) : undefined,
  ]);
  return {
    // Each view adds the transcript it is missing, see WorkbenchWebviewProvider.
    events: [],
    transcript: "unchanged",
    activities,
    repos,
    turns,
    queued,
    chatQueue,
    cloudRuns,
    diff: diffEntry?.diff ?? null,
    diffState: diffEntry?.state ?? "idle",
    applyResult,
    approvals: approvals.filter((approval) => approval.thread_id === threadId),
  };
}

function emptyDetectionCache(state: DetectionCache["state"]): DetectionCache {
  return {
    at: 0,
    agents: [],
    runDefaults: [],
    limitPolicy: null,
    providerAccounts: [],
    sandboxPolicy: null,
    sandboxRuntime: null,
    cloudPolicy: null,
    cloudAvailability: [],
    modelCatalog: [],
    localModels: [],
    localModelPolicy: null,
    state,
  };
}

function emptySnapshot(
  trusted: boolean,
  defaults: WorkbenchDefaults,
  error: string,
): WorkbenchSnapshot {
  return {
    loadState: "error",
    trusted,
    defaults,
    project: null,
    selectedThreadId: null,
    threads: [],
    repos: [],
    agents: [],
    runDefaults: [],
    modelCatalog: [],
    localModels: [],
    localModelPolicy: null,
    detectionState: "idle",
    defaultRepoIds: [],
    limitPolicy: null,
    providerAccounts: [],
    sandboxPolicy: null,
    sandboxRuntime: null,
    cloudPolicy: null,
    cloudAvailability: [],
    details: null,
      collaboration: {
        role: "standalone",
        connected: false,
        host_name: null,
        device_id: "",
        device_name: t("This device"),
        devices: [],
        assignments: [],
        change_sets: [],
        server_time: new Date().toISOString(),
      },
      error,
  };
}

function pickSelectedThread(
  selected: string | null | undefined,
  threads: AgentThread[],
): string | null {
  // An explicit New Session stays open. Only an uninitialized workspace or
  // a selection that no longer exists falls back to the first chat.
  if (selected === null) return null;
  if (selected && threads.some((thread) => thread.id === selected))
    return selected;
  return threads[0]?.id ?? null;
}

type ChatFolder = Pick<Repo, "id" | "local_path" | "default_branch">;

export function pickDefaultRepoIds(
  repos: ChatFolder[],
  folders = (vscode.workspace.workspaceFolders ?? []).map(folder => folder.uri.fsPath),
  activeFile = vscode.window.activeTextEditor?.document.uri.fsPath,
): string[] {
  const active = activeFile && comparablePath(activeFile);
  if (!folders.length && !active && repos.length === 1) return [repos[0].id];

  // Previously connected parents and children must not expand the selected
  // workspace. Without an open folder, prefer the closest enclosing folder.
  const matches = folders.map(folder => {
    const key = comparablePath(folder);
    return repos.find(repo => repo.local_path && comparablePath(repo.local_path) === key);
  }).filter((repo): repo is ChatFolder => !!repo);
  const closest = (choices: ChatFolder[]) => choices
    .filter(repo => active && repo.local_path && isWithinPath(comparablePath(repo.local_path), active))
    .sort((a, b) => b.local_path!.length - a.local_path!.length)[0];
  if (!folders.length) {
    const enclosing = closest(repos);
    return enclosing ? [enclosing.id] : [];
  }
  const folder = closest(matches) ?? matches[0];
  return folder ? [folder.id] : [];
}

function comparablePath(value: string): string {
  const normalized = path.normalize(value);
  return process.platform === "win32" ? normalized.toLowerCase() : normalized;
}

function isWithinPath(parent: string, child: string): boolean {
  return parent === child || child.startsWith(parent.endsWith(path.sep) ? parent : `${parent}${path.sep}`);
}

function resolveSubmittedRepoIds(
  submitted: string[] | undefined,
  repos: ChatFolder[],
): string[] {
  const known = new Set(repos.map((repo) => repo.id));
  const picked =
    submitted === undefined ? pickDefaultRepoIds(repos) : submitted;
  const repoIds = Array.from(new Set(picked)).filter((id) => known.has(id));
  if (repos.length > 0 && repoIds.length === 0) {
    throw new Error(
      t("Choose a working folder before starting the agent."),
    );
  }
  return repoIds;
}

async function requiredGitRoot(folder: string): Promise<string> {
  try {
    const { stdout } = await execFileAsync("git", [
      "-C",
      folder,
      "rev-parse",
      "--show-toplevel",
    ]);
    const root = stdout.trim();
    if (root) return root;
  } catch {
    // Use the actionable message below for non-repositories and inaccessible folders.
  }
  throw new Error(t("That folder is not a Git repository. Choose a clone of the repository used by this session."));
}

function getDefaults(): WorkbenchDefaults {
  const config = preferences();
  const agent = sanitizeAgent(config.get<string>("defaultAgent", "claude_code"));
  const profile = providerProfileFromConfig(config, agent);
  return {
    agent,
    permission: config.get<PermissionPolicy>(
      "defaultPermission",
      "workspace_write",
    ),
    execution_backend: DOCKER_SANDBOX_ENABLED ? config.get<ExecutionBackend>(
      "defaultExecutionBackend",
      "host",
    ) : "host",
    model: profile.model,
    reasoning: profile.reasoning,
    local_provider: LOCAL_MODELS_ENABLED ? sanitizeLocalProvider(
      config.get<string>("defaultLocalProvider", ""),
    ) : null,
    local_base_url: blankToNull(config.get<string>("defaultLocalBaseUrl", "")),
  };
}

function getSettingsSnapshot() {
  const config = preferences();
  return {
    defaultExecutionBackend: config.get<ExecutionBackend>(
      "defaultExecutionBackend",
      "host",
    ),
    resumeWithEarliestAgent: config.get<boolean>("autoResumeOnLimitReset", true),
    agentProfiles: (["claude_code", "codex"] as const).map((agent) => ({
      agent,
      ...providerProfileFromConfig(config, agent),
    })),
    cloudAutoCarryover: config.get<boolean>("cloud.autoCarryover", false),
    cloudCarryOverOnSleep: config.get<boolean>("cloud.carryOverOnSleep", true),
    cloudCarryOverOnShutdown: config.get<boolean>(
      "cloud.carryOverOnShutdown",
      true,
    ),
    cloudProviderStrategy: config.get<string>(
      "cloud.providerStrategy",
      "same_provider",
    ),
    cloudProviderPriority: normalizeAgentPriority(
      config.get<AgentKind[]>("cloud.providerPriority", [
        "claude_code",
        "codex",
      ]),
    ),
    cloudRequireApproval: config.get<boolean>("cloud.requireApproval", false),
    cloudMaxConcurrentRuns: config.get<number>("cloud.maxConcurrentRuns", 2),
    cloudCodexEnvId: config.get<string>("cloud.codexEnvId", ""),
    localAutoResumeCloud: config.get<boolean>("local.autoResumeCloud", true),
    localUseFallback: config.get<boolean>("local.useFallback", true),
    localSwitchBackToCloud: config.get<boolean>(
      "local.switchBackToCloud",
      true,
    ),
    localProbeIntervalSeconds: config.get<number>(
      "local.probeIntervalSeconds",
      30,
    ),
    localOllamaBaseUrl: config.get<string>("local.ollamaBaseUrl", ""),
    localLmStudioBaseUrl: config.get<string>("local.lmStudioBaseUrl", ""),
    sandboxMaxConcurrent: config.get<number>("sandbox.maxConcurrent", 2),
    sandboxCpus: config.get<number>("sandbox.cpus", 2),
    sandboxMemory: config.get<string>("sandbox.memory", "4g"),
    sandboxNetworkPreset: config.get<string>(
      "sandbox.networkPreset",
      "balanced",
    ),
  };
}

function providerProfileFromConfig(
  config: ReturnType<typeof preferences>,
  agent: AgentKind,
): { model: string | null; reasoning: string | null } {
  if (agent === "model_api") return { model: null, reasoning: null };
  const prefix = agent === "codex" ? "codex" : "claude";
  return {
    model: explicitConfigString(config, `${prefix}.model`),
    reasoning: explicitConfigString(config, `${prefix}.reasoning`),
  };
}

function explicitConfigString(
  config: ReturnType<typeof preferences>,
  key: string,
): string | null {
  const inspected = config.inspect<string>(key);
  const value =
    inspected?.workspaceFolderValue ??
    inspected?.workspaceValue ??
    inspected?.globalValue;
  return blankToNull(value);
}

function sanitizeBackend(
  agent: AgentKind,
  backend: ExecutionBackend,
): ExecutionBackend {
  if (!DOCKER_SANDBOX_ENABLED) return "host";
  if (backend === "docker_sandbox" && agent !== "codex") {
    return "host";
  }
  return backend;
}

function sanitizeAgent(value: string | null | undefined): AgentKind {
  return isAccountProvider(value) ? value : "claude_code";
}

function labelAgent(agent: AgentKind | null | undefined): string {
  if (agent === "codex") return "Codex";
  if (agent === "claude_code") return "Claude";
  if (agent === "model_api") return "Model API";
  return t("Agent");
}

function isSupportedAgent(
  value: string | null | undefined,
): value is AgentKind {
  return isAccountProvider(value);
}

function normalizeAgentPriority(
  value: readonly AgentKind[] | null | undefined,
): AgentKind[] {
  const out: AgentKind[] = [];
  for (const agent of value ?? []) {
    if (isSupportedAgent(agent) && !out.includes(agent)) out.push(agent);
  }
  for (const agent of ["claude_code", "codex"] as const) {
    if (!out.includes(agent)) out.push(agent);
  }
  return out;
}

function filterAgentStatuses(items: AgentStatus[]): AgentStatus[] {
  return items.filter((item) => isSupportedAgent(item.kind));
}

function filterRunDefaults(items: AgentRunDefaults[]): AgentRunDefaults[] {
  return items.filter((item) => isSupportedAgent(item.kind));
}

function filterModelCatalog(items: AgentModelCatalog[]): AgentModelCatalog[] {
  return items.filter((item) => isSupportedAgent(item.agent));
}

function filterCloudAvailability(
  items: CloudAvailability[],
): CloudAvailability[] {
  return items.filter((item) => isSupportedAgent(item.agent));
}

function filterAgentThreads(items: AgentThread[]): AgentThread[] {
  return items.filter((item) => {
    const active = item.active_agent ?? item.preferred_agent;
    return !active || isSupportedAgent(active);
  });
}

export function normalizeLimitPolicy(policy: LimitPolicy): LimitPolicy {
  const profiles = (["claude_code", "codex"] as const).map((agent) => {
    const profile = policy.agent_profiles?.find((item) => item.agent === agent);
    return {
      agent,
      model: blankToNull(profile?.model),
      reasoning: blankToNull(profile?.reasoning),
    };
  });
  const accountIds = new Set<string>();
  const accounts = (policy.accounts ?? []).flatMap((account) => {
    const id = account.id.trim();
    const label = account.label.trim();
    if (!/^[A-Za-z0-9_-]{8,128}$/.test(id) || accountIds.has(id)) return [];
    if (!isAccountProvider(account.agent) || (account.agent === "model_api") !== (account.auth_mode === "api_key")) return [];
    accountIds.add(id);
    return [{
      ...account,
      id,
      label: label || (account.agent === "model_api" ? "Model API" : account.agent === "codex" ? t("Codex account") : t("Claude account")),
      use_credits: account.agent === "codex" && account.use_credits === true,
      auth_mode: account.auth_mode === "system" ? "system" as const : account.agent === "codex" ? "isolated_cli" as const : account.auth_mode,
    }];
  });
  return {
    ...policy,
    // A custom 0.7.34 daemon still understands this flag and defaults it to true.
    ...("smart_chat_titles" in policy && { smart_chat_titles: false }),
    ...rotationDefaults(accounts),
    agent_profiles: profiles,
    accounts,
  };
}

function normalizeCloudPolicy(policy: CloudPolicy): CloudPolicy {
  return {
    ...policy,
    provider_priority: normalizeAgentPriority(policy.provider_priority),
    max_concurrent_cloud_runs: clampInt(
      policy.max_concurrent_cloud_runs,
      1,
      8,
    ),
  };
}

function normalizeLocalModelPolicy(policy: LocalModelPolicy): LocalModelPolicy {
  return {
    ...policy,
    probe_interval_secs: clampInt(policy.probe_interval_secs, 5, 3600),
    offline_grace_secs: clampInt(policy.offline_grace_secs, 0, 3600),
    stable_successes: clampInt(policy.stable_successes, 1, 20),
    targets: policy.targets.filter((target) => !!target.model.trim()),
  };
}

function clampInt(value: number, min: number, max: number): number {
  const n = Number.isFinite(value) ? Math.trunc(value) : min;
  return Math.min(max, Math.max(min, n));
}

function blankToNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function sanitizeLocalProvider(
  value: string | null | undefined,
): LocalModelProvider | null {
  return value === "ollama" || value === "lm_studio" ? value : null;
}

function sanitizeModelForAgent(
  _agent: AgentKind,
  model: string | null,
  localProvider: LocalModelProvider | null,
): string | null {
  if (_agent === "model_api" || !model) return null;
  return model;
}

function defaultLocalBaseUrl(provider: LocalModelProvider): string {
  return provider === "lm_studio"
    ? "http://127.0.0.1:1234"
    : "http://127.0.0.1:11434";
}

function formatError(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/** Reject when `promise` is still open after `ms`. Its late result is ignored. */
export function withDeadline<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(t("no answer within {0} s", Math.round(ms / 1000)))), ms);
  });
  return Promise.race([promise, deadline]).finally(() => clearTimeout(timer));
}

export function friendlyError(err: unknown): string {
  const message = formatError(err).trim();
  if (message.includes("The running task changed. Permissions were not applied.")) return t("The running task changed. Permissions were not applied.");
  if (message.includes("The provider did not confirm the permission change.")) return t("The provider did not confirm the permission change. Check the chat status.");
  if (message.includes("The model is still starting.")) return t("The model is still starting. Try changing permissions again shortly.");
  if (message.includes("unsupported request") && message.includes("change_turn_permission")) return t("Reload all VS Code windows to update the permissions service.");
  if (/(?:multiagent|octoaiInfinite)\.(?:claude|codex)\.[\w.-]+.*(?:configuration|available|registered|unknown)/i.test(message)) {
    return t("Provider settings are still loading. Reload the window, then try again.");
  }
  if (/every enabled .* account is unauthenticated or usage-limited/i.test(message)) {
    return t("No ready account is available yet. Finish sign-in or wait for the earliest limit reset.");
  }
  if (/provider account was not found/i.test(message)) {
    return t("That account changed before the action completed. Refresh and try again.");
  }
  if (/timed?\s*out|deadline/i.test(message)) {
    return t("That took longer than expected. Check the task status before trying again.");
  }
  return message || t("Something went wrong. Try again.");
}

export function isPowerShell(shell: string | undefined): boolean {
  const name = (shell ?? "")
    .toLowerCase()
    .replace(/\\/g, "/")
    .split("/")
    .pop();
  return (
    name === "powershell.exe" ||
    name === "pwsh.exe" ||
    name === "powershell" ||
    name === "pwsh"
  );
}

/**
 * The sign-in command as the terminal's own shell will parse it. The shell is
 * whatever profile VS Code launches (`vscode.env.shell`), not whatever the
 * platform implies: a Windows user may well be sitting in git bash.
 */
export function signInCommand(
  agent: AgentKind,
  binary: string,
  shell: string | undefined,
): string {
  const powershell = isPowerShell(shell);
  const quoted = shellQuote(binary, powershell);
  // PowerShell parses a leading quoted string as a string literal, so an
  // executable path only runs when handed to the call operator.
  const run = (args: string) =>
    powershell ? `& ${quoted} ${args}` : `${quoted} ${args}`;

  if (agent === "codex") {
    return run("login");
  }
  // Windows PowerShell 5.1 has no `||` operator, so branch on the exit code.
  return powershell
    ? `${run("auth login")}; if ($LASTEXITCODE -ne 0) { ${run("login")} }`
    : `${run("auth login")} || ${run("login")}`;
}

function shellQuote(value: string, powershell: boolean): string {
  if (powershell) {
    return `'${value.replace(/'/g, "''")}'`;
  }
  if (process.platform === "win32") {
    return `"${value.replace(/"/g, '\\"')}"`;
  }
  return `'${value.replace(/'/g, "'\\''")}'`;
}
