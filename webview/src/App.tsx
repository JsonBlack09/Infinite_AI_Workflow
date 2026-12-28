import { packMessage, unpackMessage, displayMessage, type Attachment } from "./attachments";
import { AutopilotBar } from "./AutopilotBar";
import { applyLanguage, LanguageSwitch, useLanguage } from "./language";
import { TransferDialog } from "./TransferDialog";
import { followsEditor, getLanguage, t } from "../../src/i18n";
import { QueueSwitch, QueueTray, useQueueCommand } from "./QueueTray";
import { pilotEvents } from "./autopilot";
import type { AutopilotConfig } from "../../src/node/types";
import type { ComposerDrafts, SendMessage } from "./composerDrafts";
import { recallPrompt } from "./promptHistory";
import {
  Fragment,
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { CSSProperties, ReactNode } from "react";
import { createPortal } from "react-dom";
import type {
  AgentKind,
  AgentModelOption,
  AgentStatus,
  AgentThread,
  AgentThreadEvent,
  ApprovalDecision,
  ApprovalRequest,
  CloudPolicy,
  CloudRun,
  CollaborationAssignment,
  CollaborationChangeSet,
  CollaborationDevice,
  ExecutionBackend,
  ExtensionMessage,
  LimitPolicy,
  LocalModelPolicy,
  LocalModelProvider,
  PermissionPolicy,
  ProviderAccount,
  ProviderUsage,
  RotationStrategy,
  SandboxPolicy,
  TaskBudget,
  ThreadDetails,
  WorkbenchSnapshot,
} from "./types";
import { BrandMark, Icon, ProviderLogo as AgentMark } from "./icons";
import { limitedUntil } from "./usageData";
import { groupWaitMessage, accountState, connectionList, scopedRoute, fixedModel, type ChatRoute } from "./connections";
import { changesQueueTarget, groupLabel } from "../../src/accountGroups";
import { AccountGroupEditor } from "./AccountGroupEditor";
import { Accounts, AccountAlert, AccountSwitcher, DEFAULT_ROTATION_STRATEGY, activeAccount, currentUsage, accountName, providerName } from "./accounts";
import { SessionSidebar, threadStatusLabel, WAITING_STATUSES } from "./navigation";
import { ModelComposer } from "./ModelChats";
import { SessionHistory } from "./sessions";
import { ChatStatisticsDialog } from "./ChatStatistics";
import { resourceState, ResourceState, Spinner } from "./loading";
import { ChangeLog } from "./changeLog";
import { UsageLimits } from "./usage";
import { ActionMenu, MenuItem, ChoiceSelect } from "./controls";
import { ModelControls } from "./modelControls";
import { readModelSelections, resolveModelSelection, formatModelLabel, type ModelSelections } from "./modelSelection";
import { RepositoryPicker } from "./repositories";
import { configureTransport, request } from "./bridge";
import { useSheetAccessibility } from "./dialogs";
import {
  createEventBatcher,
  mergeThreadDetails,
  mergeThreadEvents,
  prependEarlierEvents,
  trimTranscript,
} from "./streaming";
import { useStableCallback } from "./stableCallback";
import { sessionBranches } from "./sessionGroups";
import { LoadingState, ToolRun } from "./ai";
import { useNotifications, NotificationCenter, ErrorStatus } from "./notifications";
import { CLOUD_CONTINUITY_ENABLED, LAN_COLLABORATION_ENABLED, LOCAL_MODELS_ENABLED, DOCKER_SANDBOX_ENABLED } from "./featureFlags";
import { Markdown } from "./markdown";
import { CopyButton } from "./CopyButton";
import { prefersReducedMotion, PromptNavigation } from "./promptNavigation";
import {
  buildTranscriptItems,
  groupToolRuns,
  reconcilePendingMessages,
  type PendingTranscriptMessage,
  type TranscriptBlock,
  type TranscriptItem,
} from "./transcript";
import { questionsFromEvent } from "./userQuestions";
import { UserQuestionCards } from "./UserQuestionCard";
import { PromptHeader } from "./PromptHeader";
import { McpWidget } from "./McpWidget";

type PendingMessage = PendingTranscriptMessage;

/**
 * Rows a long run may add before the oldest ones are let go, and how many stay.
 * Someone who has scrolled up to read keeps far more.
 */
const LIVE_TRANSCRIPT = { limit: 1_500, keep: 700 };
const READING_TRANSCRIPT = { limit: 6_000, keep: 5_000 };
const sidebar = typeof document !== "undefined" && document.getElementById("root")?.dataset.view === "sidebar";
type PersistedState = {
  threadId?: string | null;
  foldedChats?: string[];
  chatLocation?: "local" | "cloud";
  followContinuation?: boolean;
  accountRoute?: string;
  pinnedAccountId?: string | null;
  rotateAccounts?: boolean;
  rotationStrategy?: RotationStrategy;
  repoIds?: string[];
  repoTouched?: boolean;
  lastAgent?: AgentKind;
  lastModel?: string;
  lastReasoning?: string;
  modelSelections?: ModelSelections;
};

type PendingRepoAssignment = {
  threadId: string;
  repoIds: string[];
};

type VsCodeApi = {
  postMessage(message: unknown): void;
  getState(): unknown;
  setState(state: unknown): void;
};

declare global {
  interface Window {
    acquireVsCodeApi?: () => VsCodeApi;
  }
}

const vscode =
  window.acquireVsCodeApi?.() ??
  ({
    postMessage: (message: unknown) => console.info("webview message", message),
    getState: () => ({}),
    setState: () => undefined,
  } satisfies VsCodeApi);

configureTransport((message) => vscode.postMessage(message));

function readPersistedState(): PersistedState {
  const state = vscode.getState();
  return state && typeof state === "object" ? (state as PersistedState) : {};
}

function writePersistedState(state: PersistedState): void {
  if (JSON.stringify(state) === JSON.stringify(vscode.getState())) return;
  vscode.setState(state);
}

export default function App({ drafts }: { drafts: ComposerDrafts }) {
  const language = useLanguage();
  const [dialog, setDialog] = useState<Extract<ExtensionMessage, { type: "dialog" }> | null>(null);
  const [editGroupId, setEditGroupId] = useState<string>();
  const [settingsStart, setSettingsStart] = useState<SettingsSection>("general");
  const persisted = useMemo(() => readPersistedState(), []);
  const modelSelectionsRef = useRef(readModelSelections(persisted));
  const confirmedModelSelectionsRef = useRef(modelSelectionsRef.current);
  const modelWritesPending = useRef(0);
  const modelWriteRevision = useRef(0);
  const [snapshot, setSnapshot] = useState<WorkbenchSnapshot | null>(null);
  const [agent, setAgent] = useState<AgentKind>(
    persisted.lastAgent ?? "claude_code",
  );
  // An explicit choice in this tab can differ from the agent that ran its last turn.
  const [pickedAgent, setPickedAgent] = useState<AgentKind | undefined>(
    persisted.pinnedAccountId === undefined ? undefined : persisted.lastAgent,
  );
  const [pickedRoute, setPickedRoute] = useState(persisted.accountRoute);
  const [pickedAccount, setPickedAccount] = useState<string | null | undefined>(persisted.pinnedAccountId);
  const [rotationChoice, setRotationChoice] = useState(persisted.rotateAccounts);
  const [strategyChoice, setStrategyChoice] = useState<RotationStrategy | undefined>(persisted.rotationStrategy);
  const [changingRotation, setChangingRotation] = useState(false);
  const [pilotDraft, setPilotDraft] = useState<AutopilotConfig>();
  const [queueDraft, setQueueDraft] = useState(false);
  const [rejectedTurn, setRejectedTurn] = useState<string>();
  const [remoteDrafts, setRemoteDrafts] = useState<string[]>([]);
  useEffect(() => {
    if (sidebar) return;
    let occupied = false;
    return drafts.subscribe(() => {
      const next = drafts.threadIds().size > 0;
      if (next !== occupied) {
        occupied = next;
        vscode.postMessage({ type: "draftState", occupied });
      }
    });
  }, [drafts]);
  const activeAgentRef = useRef(agent);
  activeAgentRef.current = agent;
  const [permission, setPermission] =
    useState<PermissionPolicy>("workspace_write");
  const [permissionChange, setPermissionChange] = useState<{ id: string; next: PermissionPolicy } | null>(null);
  const [backend, setBackend] = useState<ExecutionBackend>("host");
  const [model, setModel] = useState(modelSelectionsRef.current[agent]?.model ?? "");
  const [reasoning, setReasoning] = useState(
    modelSelectionsRef.current[agent]?.reasoning ?? "",
  );
  const [localProvider, setLocalProvider] = useState<LocalModelProvider | "">(
    "",
  );
  const [localBaseUrl, setLocalBaseUrl] = useState("");
  const [taskBudget, setTaskBudget] = useState<TaskBudget>({
    mode: "unlimited",
  });
  const [repoIds, setRepoIds] = useState<string[]>(!persisted.threadId && (persisted.repoIds?.length ?? 0) > 1 ? [] : persisted.repoIds ?? []);
  const repoIdsRef = useRef(repoIds);
  repoIdsRef.current = repoIds;
  const notifications = useNotifications();
  const setNotice = notifications.notify;
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [monitorOpen, setMonitorOpen] = useState(false);
  const [statisticsId, setStatisticsId] = useState<string | null>(null);
  const [collaborationOpen, setCollaborationOpen] = useState(false);
  const [collaborationInvite, setCollaborationInvite] = useState<string | null>(null);
  const [executionDeviceId, setExecutionDeviceId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  useEffect(() => {
    const search = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") { event.preventDefault(); setHistoryOpen(true); }
    };
    window.addEventListener("keydown", search);
    return () => window.removeEventListener("keydown", search);
  }, []);
  useSheetAccessibility(settingsOpen || monitorOpen || collaborationOpen, settingsOpen ? (snapshot ? "settings" : "settings-pending") : monitorOpen ? "status" : "collaboration");
  const [reviewOpen, setReviewOpen] = useState<{
    threadId: string;
    nonce: number;
  } | null>(null);
  const [welcomeLeaving, setWelcomeLeaving] = useState(false);
  // Optimistically-rendered user messages: shown the instant the user sends, then
  // dropped once the real event for them arrives in a snapshot.
  const [pending, setPending] = useState<PendingMessage[]>([]);
  const submissionLock = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  // Where the reader was when an older page arrived above it.
  const earlierAnchorRef = useRef<{ height: number; top: number } | null>(null);
  const transcriptRef = useRef<HTMLDivElement | null>(null);
  const snapshotRef = useRef<WorkbenchSnapshot | null>(null);
  const animatedMessageIdsRef = useRef(new Set<string>());
  const firstTurnMessageIdsRef = useRef(new Set<string>());
  const welcomeTimerRef = useRef<number | null>(null);
  const stickToBottomRef = useRef(true);
  const transcriptScrollStateRef = useRef<{
    threadId: string | null;
    pendingCount: number;
  }>({ threadId: null, pendingCount: 0 });
  const runControlsKeyRef = useRef<string>("");
  const executionDeviceKeyRef = useRef<string>("");
  // Only an explicit folder choice belongs to the draft. Ordinary new tabs
  // follow the current VS Code workspace, including after a reload.
  const repoTouchedRef = useRef(!persisted.threadId && !!persisted.repoTouched && !!persisted.repoIds?.length);
  const repoInitKeyRef = useRef("");
  const pendingRepoAssignmentRef = useRef<PendingRepoAssignment | null>(null);
  useEffect(() => {
    const stream = createEventBatcher((updates) => {
      const current = snapshotRef.current;
      if (!current?.details) return;
      const visible = updates.filter((event) => event.thread_id === current.selectedThreadId);
      if (!visible.length) return;
      const merged = mergeThreadEvents(current.details.events, visible);
      if (merged === current.details.events) return;
      const size = stickToBottomRef.current ? LIVE_TRANSCRIPT : READING_TRANSCRIPT;
      const { events, hasEarlier } = trimTranscript(
        { events: merged, hasEarlier: current.details.hasEarlierEvents ?? false },
        size.limit,
        size.keep,
      );
      for (const event of visible) if (event.role === "assistant" && event.text) animatedMessageIdsRef.current.add(event.id);
      const next = { ...current, details: { ...current.details, events, hasEarlierEvents: hasEarlier } };
      snapshotRef.current = next; setSnapshot(next);
      setPending((pending) => reconcilePendingMessages({ pending, selectedStatus: current.threads.find((thread) => thread.id === current.selectedThreadId)?.status, events, queued: current.details!.queued }));
    }, (callback) => window.requestAnimationFrame(callback), (frame) => window.cancelAnimationFrame(frame));
    const onMessage = (event: MessageEvent<ExtensionMessage>) => {
      if (event.source && event.source !== window && (event.origin === "null" || event.origin !== window.origin)) return;
      const incoming = event.data;
      if (incoming.type === "detectionUpdate") {
        if (!snapshotRef.current) return;
        const next = { ...snapshotRef.current, ...incoming.patch };
        snapshotRef.current = next;
        setSnapshot(next);
        return;
      }
      if (incoming.type === "submitFailed") {
        setNotice(incoming.message, true);
        setPending((current) => current.filter((item) => item.id !== incoming.clientMessageId));
        // This editor may already be showing the next part of the task.
        drafts.recover(snapshotRef.current?.selectedThreadId ?? incoming.threadId, incoming.text);
        return;
      }
      if (incoming.type === "showReview") {
        setReviewOpen({ threadId: incoming.threadId, nonce: Date.now() });
        vscode.postMessage({ type: "loadDiff", threadId: incoming.threadId });
        return;
      }
      if (incoming.type === "language") { applyLanguage(incoming); return; }
      if (incoming.type === "dialog") { setDialog(incoming); return; }
      if (incoming.type === "showAccounts" || incoming.type === "showSettings") {
        setSettingsStart(incoming.type === "showSettings" ? "general" : "accounts");
        setSettingsOpen(true);
        return;
      }
      if (incoming.type === "transcriptReset") {
        stream.flush();
        const current = snapshotRef.current;
        if (current?.selectedThreadId === incoming.threadId && current.details) {
          const next = { ...current, details: { ...current.details, events: [] } };
          snapshotRef.current = next; setSnapshot(next);
        }
        return;
      }
      if (incoming.type === "threadEvent" || incoming.type === "threadEvents") {
        const selected = snapshotRef.current?.selectedThreadId;
        for (const update of incoming.type === "threadEvent" ? [incoming.event] : incoming.events) {
          if (update.thread_id === selected) stream.enqueue(update);
        }
        return;
      }
      if (incoming.type === "earlierEvents") {
        stream.flush();
        const current = snapshotRef.current;
        if (current?.selectedThreadId !== incoming.threadId || !current.details) return;
        const shown = { events: current.details.events, hasEarlier: current.details.hasEarlierEvents ?? false };
        const { events, hasEarlier } = prependEarlierEvents(shown, incoming);
        const el = transcriptRef.current;
        if (el) earlierAnchorRef.current = { height: el.scrollHeight, top: el.scrollTop };
        const next = { ...current, details: { ...current.details, events, hasEarlierEvents: hasEarlier } };
        snapshotRef.current = next; setSnapshot(next);
        return;
      }
      if (incoming.type === "readContextDraft") {
        const matches = !sidebar && snapshotRef.current?.selectedThreadId === incoming.threadId;
        vscode.postMessage({ type: "contextDraftText", requestId: incoming.requestId,
          text: matches && !submissionLock.current ? drafts.get(incoming.threadId).text : undefined });
        return;
      }
      if (incoming.type === "contextDraft") {
        if (!snapshotRef.current?.selectedThreadId && !drafts.threadIds().has(null)) {
          drafts.setText(null, incoming.text);
        }
        return;
      }
      if (incoming.type === "snapshot") {
        stream.flush();
        const previous = snapshotRef.current;
        const selected = incoming.snapshot.threads.find(
          (thread) => thread.id === incoming.snapshot.selectedThreadId,
        );
        if (sidebar) setRemoteDrafts(incoming.drafts ?? []);
        else if (incoming.snapshot.loadState === "ready" && incoming.snapshot.trusted) {
          const saved = readPersistedState();
          const from = previous?.selectedThreadId ?? saved.threadId ?? null;
          const continued = !!selected?.continued_from && selected.id !== from;
          if (selected && from !== selected.id && (!from || continued)) {
            drafts.continueIn(from, selected.id);
          }
          if (continued) {
            setPickedAgent(undefined);
            setPickedAccount(undefined);
            setPickedRoute(undefined);
            setReviewOpen(null);
            earlierAnchorRef.current = null;
            pendingRepoAssignmentRef.current = null;
            firstTurnMessageIdsRef.current.clear();
          }
          writePersistedState({
            ...saved, threadId: incoming.snapshot.selectedThreadId,
            followContinuation: selected?.handoff_state !== "continued",
            accountRoute: continued ? undefined : saved.accountRoute,
            pinnedAccountId: continued ? undefined : saved.pinnedAccountId,
          });
        }
        // A first turn can fail before the new chat appears in a snapshot.
        // Only forget chats that have actually disappeared from the list.
        if (previous && drafts.threadIds().size && incoming.snapshot.loadState === "ready") {
          const currentIds = new Set(incoming.snapshot.threads.map((thread) => thread.id));
          for (const thread of previous.threads) {
            if (!currentIds.has(thread.id)) drafts.forget(thread.id);
          }
        }
        const sameThread =
          !!previous &&
          previous.selectedThreadId === incoming.snapshot.selectedThreadId;
        if (incoming.snapshot.details) {
          incoming.snapshot = { ...incoming.snapshot, details: mergeThreadDetails(sameThread && !selected?.modelChat ? previous.details : null, incoming.snapshot.details) };
        }
        if (!sameThread) {
          animatedMessageIdsRef.current.clear();
        } else {
          // Reveal a reply that arrived with this refresh, but not a whole
          // stretch of them after the window was hidden for a while.
          const shown = new Set(previous.details?.events ?? []);
          const fresh = (incoming.snapshot.details?.events ?? []).filter(
            (item) => item.role === "assistant" && item.text && !shown.has(item),
          );
          if (fresh.length <= 2) for (const item of fresh) animatedMessageIdsRef.current.add(item.id);
        }
        snapshotRef.current = incoming.snapshot;
        setSnapshot(incoming.snapshot);
        if (incoming.snapshot.error) {
          setNotice(incoming.snapshot.error, true);
        }
        // Drop optimistic bubbles once the real message lands — either as a user
        // event (sent immediately) or as a queued turn (sent while running).
        const events = incoming.snapshot.details?.events ?? [];
        const queued = incoming.snapshot.details?.queued ?? [];
        setPending((prev) =>
          !sameThread && previous?.selectedThreadId ? [] : reconcilePendingMessages({
            pending: prev,
            selectedStatus: selected?.status,
            events,
            queued,
          }),
        );
        return;
      }
      if (incoming.type === "repoAssignmentFailed") {
        if (
          pendingRepoAssignmentRef.current?.threadId === incoming.threadId
        ) {
          pendingRepoAssignmentRef.current = null;
          const current = snapshotRef.current;
          if (current?.selectedThreadId === incoming.threadId) {
            setRepoIds(
              current.details?.repos.map((repo) => repo.repo_id) ?? [],
            );
          }
        }
        setNotice(incoming.message, true);
        return;
      }
      if (incoming.type === "notice" || incoming.type === "error") {
        setNotice(incoming.message, incoming.type === "error");

        return;
      }
      if (incoming.type === "sandboxLoginPrompt") {
        setNotice(t("Sandbox code: {0}", incoming.prompt.code));
        return;
      }
      if (incoming.type === "collaborationInvite") {
        setCollaborationInvite(incoming.invite);
        setCollaborationOpen(true);
      }
    };
    window.addEventListener("message", onMessage);
    vscode.postMessage({ type: "ready", language: getLanguage(), auto: followsEditor() });
    return () => { stream.dispose(); window.removeEventListener("message", onMessage); };
  }, []);

  useEffect(
    () => () => {
      if (welcomeTimerRef.current !== null) {
        window.clearTimeout(welcomeTimerRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    writePersistedState({
      ...readPersistedState(),
      repoIds,
      repoTouched: repoTouchedRef.current,
    });
  }, [repoIds]);

  const effectiveSelectedId = snapshot?.selectedThreadId ?? null;
  const selectedChatRef = useRef(effectiveSelectedId);
  selectedChatRef.current = effectiveSelectedId;
  const selectedThread = useMemo(
    () =>
      snapshot?.threads.find((thread) => thread.id === effectiveSelectedId) ??
      null,
    [snapshot, effectiveSelectedId],
  );
  // A menu choice applies once. Afterwards the service owns the chat's account,
  // including when Auto chose it or the chat moved to another account.
  // An exhausted account can become eligible while the user is still editing.
  const [, refreshAvailability] = useState(0);
  const connections = connectionList(snapshot);
  const reset = Math.min(...connections.accounts.map(a => limitedUntil(a) ?? Infinity));
  useEffect(() => {
    if (!Number.isFinite(reset)) return;
    const timer = window.setTimeout(() => refreshAvailability(n => n + 1), Math.min(2147483647, Math.max(1, reset - Date.now() + 1)));
    return () => clearTimeout(timer);
  }, [reset]);

  const initialPin = !selectedThread && pickedAccount === undefined ? snapshot?.initialAccountId : undefined;
  // Only legacy threads without a saved choice still use the daemon fallback.
  const legacyRotate = selectedThread
    ? selectedThread.rotate_accounts ?? snapshot?.limitPolicy?.auto_switch ?? false
    : rotationChoice ?? true;
  const legacyStrategy = (selectedThread ? selectedThread.rotation_strategy : strategyChoice) ?? DEFAULT_ROTATION_STRATEGY;
  const preview = (enabled: boolean, mode: RotationStrategy) => scopedRoute(snapshot, selectedThread, pickedAgent, pickedAccount, pickedRoute,
    enabled && taskBudget.mode !== "weekly_percent" ? mode : "in_order", enabled && taskBudget.mode !== "weekly_percent");
  const initialRoute = preview(legacyRotate, legacyStrategy);
  const routeId = initialRoute.scope?.split("@")[0];
  const mode = !routeId || routeId === "auto" ? snapshot?.limitPolicy?.ungrouped_strategy
    : snapshot?.limitPolicy?.account_groups?.find(g => g.id === routeId)?.strategy;
  const rotateAccounts = mode ? mode !== "off" : legacyRotate;
  const rotationStrategy = mode && mode !== "off" ? mode : legacyStrategy;
  const route = mode ? preview(rotateAccounts, rotationStrategy) : initialRoute;
  const archived = selectedThread?.handoff_state === "continued";
  const currentChat = useMemo(() => {
    if (!archived || !snapshot || !selectedThread) return;
    const head = sessionBranches(snapshot.threads).get(selectedThread.id)?.head;
    if (head && head.id !== selectedThread.id) return head;
  }, [archived, selectedThread, snapshot?.threads]);
  const setRotation = async (enabled: boolean, strategy: RotationStrategy) => {
    if (changingRotation) return;
    if (!selectedThread) {
      setRotationChoice(enabled);
      setStrategyChoice(strategy);
      writePersistedState({ ...readPersistedState(), rotateAccounts: enabled, rotationStrategy: strategy });
      return;
    }
    setChangingRotation(true);
    try {
      await request({ type: "setAccountRotation", threadId: selectedThread.id, enabled, strategy });
    } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error), true);
    } finally { setChangingRotation(false); }
  };
  const activeCollaborationAssignment = useMemo(
    () =>
      snapshot?.collaboration.assignments.find(
        (assignment) =>
          assignment.thread_id === effectiveSelectedId &&
          ["queued", "running", "review"].includes(assignment.status),
      ) ?? null,
    [snapshot?.collaboration.assignments, effectiveSelectedId],
  );
  // Permission choices must survive unrelated model/provider/budget refreshes.
  useEffect(() => {
    if (!snapshot) return;
    setPermission(selectedThread?.permission ?? snapshot.initialPermission ?? snapshot.defaults.permission);
  }, [effectiveSelectedId, selectedThread?.permission, snapshot?.initialPermission, snapshot?.defaults.permission]);

  useEffect(() => {
    if (!snapshot) return;
    const nextAgent = route.agent;
    const defaults = runDefaults(snapshot, nextAgent);
    const nextPermission =
      selectedThread?.permission ?? snapshot.initialPermission ?? snapshot.defaults.permission;
    const nextBackend = sanitizeBackend(
      nextAgent,
      selectedThread?.execution_backend ?? snapshot.defaults.execution_backend,
    );
    if (snapshot.modelSelections && modelWritesPending.current === 0) {
      modelSelectionsRef.current = { ...modelSelectionsRef.current, ...readModelSelections({ modelSelections: snapshot.modelSelections }) };
      confirmedModelSelectionsRef.current = modelSelectionsRef.current;
    }
    const savedSelection = modelSelectionsRef.current[nextAgent];
    const useThreadModel = (selectedThread?.active_agent ?? selectedThread?.preferred_agent) === nextAgent;
    const resolved = resolveModelSelection(snapshot, nextAgent,
      savedSelection?.model ?? (useThreadModel ? selectedThread?.model : null) ?? defaults.model ?? "",
      savedSelection?.reasoning ?? (useThreadModel ? selectedThread?.reasoning : null) ?? defaults.reasoning ?? "");
    const nextModel = resolved.model;
    const nextReasoning = resolved.reasoning;
    const nextLocalProvider =
      selectedThread?.local_provider ?? snapshot.defaults.local_provider ?? "";
    const nextLocalBaseUrl =
      selectedThread?.local_base_url ?? snapshot.defaults.local_base_url ?? "";
    const nextTaskBudget = selectedThread?.task_budget ?? { mode: "unlimited" as const };
    const runControlsKey = [
      effectiveSelectedId ?? "new",
      nextAgent,
      nextPermission,
      nextBackend,
      nextModel,
      nextReasoning,
      nextLocalProvider,
      nextLocalBaseUrl,
      JSON.stringify(nextTaskBudget),
      selectedThread?.handoff_state ?? "",
    ].join("|");
    if (runControlsKeyRef.current !== runControlsKey) {
      runControlsKeyRef.current = runControlsKey;
      setAgent(nextAgent);
      setBackend(nextBackend);
      setModel(nextModel);
      setReasoning(nextReasoning);
      setLocalProvider(LOCAL_MODELS_ENABLED && nextAgent === "codex" ? nextLocalProvider : "");
      setLocalBaseUrl(LOCAL_MODELS_ENABLED && nextAgent === "codex" ? nextLocalBaseUrl : "");
      setTaskBudget(nextTaskBudget);
    }
    if (
      selectedThread &&
      snapshot.selectedThreadId === selectedThread.id &&
      snapshot.details
    ) {
      const nextRepoIds = snapshot.details.repos.map((repo) => repo.repo_id);
      const pendingAssignment = pendingRepoAssignmentRef.current;
      if (pendingAssignment?.threadId === selectedThread.id) {
        if (!sameStringSet(pendingAssignment.repoIds, nextRepoIds)) return;
        pendingRepoAssignmentRef.current = null;
      }
      setRepoIds(nextRepoIds);
    } else if (!selectedThread) {
      const repoKey = [
        snapshot.repos.map((repo) => repo.id).join("|"),
        (snapshot.defaultRepoIds ?? []).join("|"),
      ].join("::");
      if (!repoTouchedRef.current && repoInitKeyRef.current !== repoKey) {
        repoInitKeyRef.current = repoKey;
        const nextRepoIds = snapshot.defaultRepoIds ?? [];
        if (snapshot.explicitFolderChoice && nextRepoIds.length) repoTouchedRef.current = true;
        repoIdsRef.current = nextRepoIds;
        setRepoIds(nextRepoIds);
      }
    }
  }, [
    effectiveSelectedId,
    route.agent,
    selectedThread?.pinned_account_id,
    selectedThread?.active_agent,
    selectedThread?.preferred_agent,
    selectedThread?.permission,
    selectedThread?.execution_backend,
    selectedThread?.model,
    selectedThread?.reasoning,
    selectedThread?.local_provider,
    selectedThread?.local_base_url,
    selectedThread?.task_budget,
    selectedThread?.handoff_state,
    snapshot?.defaults.agent,
    snapshot?.defaults.permission,
    snapshot?.defaults.execution_backend,
    snapshot?.defaults.model,
    snapshot?.defaults.reasoning,
    snapshot?.defaults.local_provider,
    snapshot?.defaults.local_base_url,
    snapshot?.repos,
    snapshot?.details?.repos,
    snapshot?.defaultRepoIds,
    snapshot?.explicitFolderChoice,
    snapshot?.runDefaults,
    snapshot?.modelCatalog,
    snapshot?.limitPolicy?.agent_profiles,
    snapshot?.modelSelections,
  ]);

  useEffect(() => {
    writePersistedState({
      ...readPersistedState(),
      lastAgent: agent,
      lastModel: model,
      lastReasoning: reasoning,
      modelSelections: modelSelectionsRef.current,
    });
  }, [agent, model, reasoning]);

  useEffect(() => {
    if (!snapshot) return;
    const collaboration = snapshot.collaboration;
    const key = [
      effectiveSelectedId ?? "new",
      collaboration.role,
      collaboration.device_id,
      activeCollaborationAssignment?.device_id ?? "",
    ].join("|");
    if (executionDeviceKeyRef.current === key) return;
    executionDeviceKeyRef.current = key;
    setExecutionDeviceId(
      activeCollaborationAssignment?.device_id ??
        (collaboration.role === "member" ? collaboration.device_id : null),
    );
  }, [
    snapshot?.collaboration.role,
    snapshot?.collaboration.device_id,
    activeCollaborationAssignment?.device_id,
    effectiveSelectedId,
  ]);

  useEffect(() => {
    if (!snapshot?.collaboration.connected || activeCollaborationAssignment) return;
    const targets = collaborationExecutionTargets(snapshot, agent, null);
    const encoded = executionDeviceId ?? "local";
    if (targets.some((target) => target.value === encoded)) return;
    const fallback = targets[0]?.value;
    setExecutionDeviceId(fallback && fallback !== "local" ? fallback : null);
  }, [
    snapshot?.collaboration,
    agent,
    activeCollaborationAssignment?.id,
    executionDeviceId,
  ]);

  // Catalog refreshes may reveal that a persisted effort does not belong to
  // the selected model. Repair it immediately to the model's advertised
  // default instead of waiting for a provider-side launch error.
  useEffect(() => {
    const next = reasoningAfterModelChange(agent, snapshot, model, reasoning);
    if (next !== reasoning) setReasoning(next);
  }, [agent, model, reasoning, snapshot?.modelCatalog]);

  // A disconnected repo must not linger in the draft selection.
  useEffect(() => {
    if (!snapshot || snapshot.loadState !== "ready") return;
    const known = new Set(snapshot.repos.map((repo) => repo.id));
    const next = repoIdsRef.current.filter((id) => known.has(id));
    if (next.length === repoIdsRef.current.length) return;
    repoIdsRef.current = next;
    setRepoIds(next);
  }, [snapshot?.repos]);

  // Older rows appear above without moving what the reader is looking at.
  useLayoutEffect(() => {
    const anchor = earlierAnchorRef.current;
    const el = transcriptRef.current;
    earlierAnchorRef.current = null;
    if (anchor && el) el.scrollTop = anchor.top + (el.scrollHeight - anchor.height);
  }, [snapshot?.details?.events]);

  useEffect(() => {
    const threadId = selectedThread?.id ?? null;
    const previous = transcriptScrollStateRef.current;
    const threadChanged = previous.threadId !== threadId;
    const pendingAdded = pending.length > previous.pendingCount;
    transcriptScrollStateRef.current = {
      threadId,
      pendingCount: pending.length,
    };
    if (threadChanged || pendingAdded) stickToBottomRef.current = true;
    if (!stickToBottomRef.current) return;
    const frame = window.requestAnimationFrame(() => {
      const el = transcriptRef.current;
      if (!el || !stickToBottomRef.current) return;
      el.scrollTo({
        top: el.scrollHeight,
        behavior:
          pendingAdded && !prefersReducedMotion() && !threadChanged
            ? "smooth"
            : "auto",
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [
    // The same array comes back while nothing changed.
    snapshot?.details?.events,
    snapshot?.details?.activities.length,
    snapshot?.details?.cloudRuns.length,
    selectedThread?.id,
    pending.length,
    reviewOpen?.nonce,
  ]);

  // Limits, fallbacks and switch-backs are reported in the transcript, next to the
  // message they affected. Toasting them as well means the same news twice, in the
  // place where it has the least context.

  const isRunning = selectedThread?.status === "running";
  const isWaiting = !!selectedThread && (WAITING_STATUSES.has(selectedThread.status) || !!selectedThread.autopilot_due);
  const details = snapshot?.details;
  const liveTurn = details?.turns.find(t => t.thread_id === selectedThread?.id && t.state === "running" && !t.ended_at);
  const activeTurn = isRunning ? liveTurn?.id : undefined;
  const applyingPermission = permissionChange?.id === effectiveSelectedId ? permissionChange.next : undefined;
  const choosePermission = async (next: PermissionPolicy) => {
    if (applyingPermission || !snapshot?.trusted) return;
    if (!selectedThread || (!isRunning && selectedThread.status !== "awaiting_approval" && !liveTurn)) {
      setPermission(next);
      setNotice(t("Permission set to {0} for future runs.", permissionComposerLabel(next)));
      return;
    }
    if (!liveTurn || liveTurn.execution_backend !== "host" || activeCollaborationAssignment || archived) {
      setNotice(t("The running task changed. Permissions were not applied."), true);
      return;
    }
    if (next === liveTurn.permission) { setPermission(next); return; }
    const id = selectedThread.id;
    const change = { id, next };
    setPermissionChange(change);
    try {
      await request({ type: "changeTurnPermission", threadId: id, turnId: liveTurn.id, permission: next });
      if (selectedChatRef.current === id) {
        setPermission(next);
        setNotice(t("Current task access changed to {0}.", permissionComposerLabel(next)));
      }
    } catch (error) {
      if (selectedChatRef.current === id) setNotice(error instanceof Error ? error.message : String(error), true);
    } finally { setPermissionChange(current => current === change ? null : current); }
  };
  const reposLocked =
    !!selectedThread && !!details?.repos.some((repo) => !!repo.worktree_path);
  const canReviewChanges =
    !!selectedThread && !!details?.repos.some((repo) => !!repo.worktree_path);
  const activeCloudRuns =
    details?.cloudRuns.filter((run) => isActiveCloudRun(run.status)) ?? [];
  const position = selectedThread?.handoff_state === "waiting_for_slot" ? 1 + (snapshot?.threads.filter(t =>
    t.handoff_state === "waiting_for_slot" && t.account_route === selectedThread.account_route &&
    t.updated_at < selectedThread.updated_at).length ?? 0) : undefined;
  const groupWait = groupWaitMessage(snapshot, selectedThread);
  const transcriptItems = useMemo(
    () =>
      buildTranscriptItems({
        position, groupWait,
        thread: selectedThread,
        events: details?.events ?? [],
        questions: details?.questions,
        activities: details?.activities ?? [],
        queued: details?.queued ?? [],
        cloudRuns: details?.cloudRuns ?? [],
        pending,
        hasEarlierEvents: details?.hasEarlierEvents,
      }),
    [
      selectedThread,
      position, groupWait,
      language,
      details?.hasEarlierEvents,
      details?.events,
      details?.questions,
      details?.activities,
      details?.queued,
      details?.cloudRuns,
      pending,
    ],
  );
  const transcriptBlocksRef = useRef<TranscriptBlock[]>([]);
  const transcriptBlocks = useMemo(() => {
    transcriptBlocksRef.current = groupToolRuns(transcriptItems, transcriptBlocksRef.current);
    return transcriptBlocksRef.current;
  }, [transcriptItems]);

  // The composer owns its own draft text so typing never re-renders the
  // transcript; it hands us the final text here on submit.
  const steerTurn = isRunning && agent === "codex" && !executionDeviceId && !activeCollaborationAssignment
    && backend === "host" && (pickedAccount === undefined || pickedAccount === selectedThread?.provider_account_id)
    ? details?.turns.find(turn => turn.thread_id === selectedThread?.id && turn.agent_kind === "codex"
      && turn.execution_backend === "host" && turn.state === "running" && !turn.ended_at && turn.permission === permission)
    : undefined;

  const completed = selectedThread?.status === "review" || selectedThread?.status === "done";
  const atLimit = !!route.account && accountState(route.account) === "limited";
  // Keep the exhausted pin visible. Only the daemon can safely move the workspace
  // and queue, or wait for a reset if there is no suitable account.
  const canDefer = completed && atLimit && !archived && !executionDeviceId && !activeCollaborationAssignment
    && backend === "host" && taskBudget.mode !== "weekly_percent" && !!snapshot?.queueAvailable
    && !selectedThread?.needs_answer && !selectedThread?.needs_approval && !selectedThread?.autopilot_due;
  const send = (raw: string, attachments: Attachment[] = [], editingEventId: string | null = null, queue = false, interrupt = false): boolean => {
    const input = raw.trim();
    if ((!input && !attachments.length) || submissionLock.current) return false;
    if (agent === "model_api" && attachments.length) {
      setNotice(t("Attachments are unavailable for Model API accounts."), true);
      return false;
    }
    const command = resolveAppCommand(input, agent);
    if (command?.kind === "error") {
      setNotice(command.message);
      return false;
    }
    if (command?.kind === "local") {
      switch (command.action) {
        case "help":
          setNotice(
            t("Commands: {0}", availableSlashCommands(agent)
              .map((item) => `/${item.name}`)
              .join(", ")),
          );
          return true;
        case "status": {
          const availability = snapshot?.agents.find(
            (item) => item.kind === agent,
          )?.availability;
          const selectedRepoCount =
            snapshot?.repos.filter((repo) => repoIds.includes(repo.id)).length ??
            0;
          setNotice(
            [
              labelAgent(agent),
              availability ? humanize(availability) : t("Status unavailable"),
              model.trim() ? prettyModel(model) : t("Default model"),
              reasoning.trim()
                ? t("{0} effort", humanize(reasoning))
                : t("Default effort"),
              permissionComposerLabel(permission),
              backend === "docker_sandbox" ? t("Docker Sandbox") : t("Host"),
              t("Folders: {0}", selectedRepoCount),
              selectedThread ? threadStatusLabel(selectedThread) : t("New session"),
            ].join(", "),
          );
          return true;
        }
        case "diff":
          if (!selectedThread) {
            setNotice(t("Start or resume a session before opening its changes."));
            return false;
          }
          reviewChanges();
          return true;
        case "new":
          newSession();
          return true;
        case "resume":
          setHistoryOpen(true);
          return true;
        case "settings":
          setSettingsOpen(true);
          return true;
        case "stop":
          if (!selectedThread || !(isRunning || isWaiting)) {
            setNotice(t("There is no active run to stop."));
            return false;
          }
          vscode.postMessage({
            type: "stopThread",
            threadId: selectedThread.id,
          });
          return true;
      }
    }
    if (command?.kind === "setting") {
      if (command.setting === "model") {
        const nextModel = command.argument.trim();
        if (!nextModel) {
          setNotice(t("Usage: /model <model-id>, or /model default."));
          return false;
        }
        if (nextModel.toLowerCase() === "default") {
          saveModelSelection("", "");
          setNotice(t("Using the {0} default model for future runs.", labelAgent(agent)));
          return true;
        }
        chooseModel(nextModel);
        setNotice(t("Model set to {0} for future {1} runs.", prettyModel(nextModel), labelAgent(agent)));
        return true;
      }
      if (command.setting === "reasoning") {
        const requestedEffort = command.argument.trim();
        if (!requestedEffort) {
          setNotice(t("Usage: /effort <level>, or /effort default."));
          return false;
        }
        if (["auto", "default"].includes(requestedEffort.toLowerCase())) {
          chooseReasoning("");
          setNotice(t("Using the {0} default reasoning effort.", labelAgent(agent)));
          return false;
        }
        const supportedEffort = reasoningOptions(agent, snapshot, model).find(
          (option) =>
            option.value.toLowerCase() === requestedEffort.toLowerCase(),
        );
        if (!supportedEffort?.value) {
          setNotice(
            t("{0} reasoning is not available for {1}.", humanize(requestedEffort), labelAgent(agent)),
          );
          return true;
        }
        chooseReasoning(supportedEffort.value);
        setNotice(
          t("Reasoning effort set to {0} for future {1} runs.", humanize(supportedEffort.value), labelAgent(agent)),
        );
        return true;
      }

      const nextPermission = permissionFromCommand(command.argument);
      if (!nextPermission) {
        setNotice(t("Usage: /permissions read-only, write, or full-access."));
        return false;
      }
      void choosePermission(nextPermission);
      return true;
    }
    if ((!route.ready && (!canDefer || editingEventId)) || route.agent !== agent) {
      setNotice(t("Choose connection"), true);
      return false;
    }
    if (archived || changingRotation || applyingPermission || !snapshot?.trusted || effectiveSelectedId !== snapshot.selectedThreadId) return false;
    const localChat = !executionDeviceId && !activeCollaborationAssignment && backend === "host";
    if (localChat && !snapshot.queueAvailable && (queue || interrupt || isRunning || isWaiting)) {
      setNotice(t("Restart all VS Code windows to load Queue before sending during a task."), true);
      return false;
    }
    if (isRunning && !queue && !activeTurn) {
      setNotice(t("Waiting for the current turn. Try again or choose Queue."));
      return false;
    }
    const validRepoIds = snapshot.repos
      .filter((repo) => repoIds.includes(repo.id))
      .map((repo) => repo.id);
    if (snapshot.repos.length > 0 && validRepoIds.length === 0) {
      setNotice(
        t("Choose a working folder before starting the agent."),
      );
      return false;
    }
    const run = command?.kind === "run" ? command : null;
    if (run?.requiresWrite && permission === "read_only") {
      setNotice(
        t("{0} requires write access. Use /permissions write first.", input.split(/\s/, 1)[0]),
      );
      return false;
    }
    const text = packMessage(input, attachments).trim();
    const message = run ? packMessage(run.message, attachments) : text;
    const runPermission = run?.permission ?? permission;
    const submittedLocalProvider =
      agent === "codex" ? localProvider || null : null;
    const effectiveSelection = resolveModelSelection(snapshot, agent, model, reasoning);
    if (effectiveSelection.unavailable) {
      setNotice(t("This model is unavailable for the current sign-in. Choose another model."), true);
      return false;
    }
    const submittedModel = sanitizeModelForAgent(
      agent,
      effectiveSelection.model,
      submittedLocalProvider,
    );
    if (model.trim() && !submittedModel) {
      setModel("");
      setNotice(
        t("{0} is not available for {1}. Using the agent default model.", prettyModel(model), labelAgent(agent)),
      );
    }
    const clientMessageId = newClientMessageId();
    const firstTurn = !selectedThread;
    const accountRoute = route.locked && route.scope !== selectedThread?.account_route ? route.scope : pickedRoute ?? (firstTurn ? route.scope : undefined);
    if (selectedThread && !editingEventId && (queue || interrupt || activeTurn) &&
        changesQueueTarget(selectedThread, accountRoute, pickedAccount)) {
      const currentGroup = snapshot.limitPolicy?.account_groups?.find(g => g.id === selectedThread.account_route?.split("@")[0]);
      setNotice([currentGroup?.name, groupLabel("queueTarget")].filter(Boolean).join(" · "));
      return false;
    }
    if (firstTurn) {
      firstTurnMessageIdsRef.current.add(clientMessageId);
      setWelcomeLeaving(true);
      if (welcomeTimerRef.current !== null) {
        window.clearTimeout(welcomeTimerRef.current);
      }
      welcomeTimerRef.current = window.setTimeout(() => {
        welcomeTimerRef.current = null;
        setWelcomeLeaving(false);
      }, 520);
    }
    if (!queue) setPending((prev) => [
      ...prev,
      { id: clientMessageId, text, firstTurn },
    ]);
    submissionLock.current = true;
    setSubmitting(true);
    void request({
      type: "submit",
      message,
      commandText: run ? text : undefined,
      clientMessageId,
      queueMode: firstTurn && localChat && queueDraft,
      delivery: !firstTurn && !editingEventId && localChat && snapshot.queueAvailable
        ? queue ? "after_task" : interrupt ? "interrupt" : "now" : undefined,
      steerTurnId: !queue && !editingEventId ? activeTurn : undefined,
      editEventId: editingEventId,
      threadId: selectedThread?.id ?? null,
      // Bind a single visible identity on the first turn. Later turns follow
      // the service, which may have switched accounts during a refresh.
      accountRoute,
      pinnedAccountId: pickedAccount === undefined ? initialPin ?? (firstTurn && !route.scope ? route.account?.id : undefined) : pickedAccount,
      autopilot: firstTurn ? pilotDraft : undefined,
      rotateAccounts,
      rotationStrategy,
      repoIds: validRepoIds,
      agent,
      permission: runPermission,
      executionBackend: sanitizeBackend(agent, backend),
      model: submittedModel,
      reasoning: effectiveSelection.reasoning || null,
      localProvider: submittedLocalProvider,
      localBaseUrl: submittedLocalProvider ? localBaseUrl.trim() || null : null,
      taskBudget,
      deviceId: executionDeviceId,
    }).then(() => {
      const saved = readPersistedState();
      if (!queue && (pickedAccount !== undefined || pickedRoute !== undefined) && saved.pinnedAccountId === pickedAccount && saved.accountRoute === pickedRoute) {
        setPickedAccount(undefined);
        setPickedAgent(undefined);
        setPickedRoute(undefined);
        writePersistedState({ ...saved, pinnedAccountId: undefined, accountRoute: undefined });
      }
      if (editingEventId) drafts.finishEdit(effectiveSelectedId);
    }).catch((error) => {
      if (activeTurn && String(error).includes("Live input unavailable")) setRejectedTurn(activeTurn);
      else setNotice(error instanceof Error ? error.message : String(error), true);
      setPending((current) => current.filter((item) => item.id !== clientMessageId));
      // An edit stays in the composer until acknowledged.
      if (!editingEventId) drafts.recover(snapshotRef.current?.selectedThreadId ?? effectiveSelectedId, text);
    }).finally(() => { submissionLock.current = false; setSubmitting(false); });
    return true;
  };

  const saveModelSelection = (nextModel: string, nextReasoning: string) => {
    const resolved = resolveModelSelection(snapshot, agent, nextModel, nextReasoning);
    if (modelSelectionsRef.current[agent]?.model === resolved.model && modelSelectionsRef.current[agent]?.reasoning === resolved.reasoning) return;
    const revision = ++modelWriteRevision.current;
    modelWritesPending.current++;
    void request({ type: "setModelSelection", agent, model: resolved.model, reasoning: resolved.reasoning }).then(() => {
      confirmedModelSelectionsRef.current = { ...confirmedModelSelectionsRef.current, [agent]: { model: resolved.model, reasoning: resolved.reasoning } };
    }).catch((error) => {
      if (revision === modelWriteRevision.current) {
        const previous = confirmedModelSelectionsRef.current;
        modelSelectionsRef.current = previous;
        const currentAgent = activeAgentRef.current;
        const restored = resolveModelSelection(snapshot, currentAgent, previous[currentAgent]?.model, previous[currentAgent]?.reasoning);
        setModel(restored.model); setReasoning(restored.reasoning);
        writePersistedState({ ...readPersistedState(), modelSelections: previous });
      }
      setNotice(error instanceof Error ? error.message : String(error), true);
    }).finally(() => { modelWritesPending.current--; });
    modelSelectionsRef.current = { ...modelSelectionsRef.current, [agent]: { model: resolved.model, reasoning: resolved.reasoning } };
    setModel(resolved.model);
    setReasoning(resolved.reasoning);
    writePersistedState({ ...readPersistedState(), lastAgent: agent, modelSelections: modelSelectionsRef.current });
  };
  const chooseModel = (nextModel: string) => {
    if (route.scope) {
      const accountRoute = route.scope.split("@")[0] + (nextModel ? "@" + agent : "");
      setPickedRoute(accountRoute);
      writePersistedState({ ...readPersistedState(), accountRoute });
    }
    saveModelSelection(nextModel, "");
  };
  const chooseReasoning = (nextReasoning: string) => saveModelSelection(model, nextReasoning);

  const pickAgent = (nextAgent: AgentKind, accountId?: string | null, scope?: string) => {
    if (accountId === undefined && nextAgent === agent) return;
    accountId ??= null;
    const accountRoute = scope ?? (snapshot?.limitPolicy?.account_groups ? (route.locked ?? "") : undefined);
    setPickedRoute(accountRoute);
    setPickedAccount(accountId);
    writePersistedState({ ...readPersistedState(), lastAgent: nextAgent, pinnedAccountId: accountId, accountRoute });
    setPickedAgent(nextAgent);
    if (nextAgent === agent) return;
    setAgent(nextAgent);
    if (nextAgent !== "codex") {
      setBackend("host");
      setLocalProvider("");
      setLocalBaseUrl("");
      if (taskBudget.mode === "weekly_percent") {
        setTaskBudget({ mode: "unlimited" });
      }
    }
    if (!snapshot) {
      setModel("");
      setReasoning("");
      return;
    }
    const saved = modelSelectionsRef.current[nextAgent];
    const resolved = resolveModelSelection(snapshot, nextAgent, saved?.model, saved?.reasoning);
    setModel(resolved.model);
    setReasoning(resolved.reasoning);
  };

  const setDraftRepoIds = (next: string[]) => {
    if (reposLocked) {
      vscode.postMessage({ type: "newSession", repoIds: next });
      return;
    }
    repoIdsRef.current = next;
    repoTouchedRef.current = true;
    setRepoIds(next);
    if (selectedThread) {
      pendingRepoAssignmentRef.current = {
        threadId: selectedThread.id,
        repoIds: [...next],
      };
      vscode.postMessage({
        type: "assignRepos",
        threadId: selectedThread.id,
        repoIds: next,
      });
    }
  };

  const newSession = () => {
    setHistoryOpen(false);
    vscode.postMessage({ type: "newSession" });
  };

  const selectThread = (threadId: string) => {
    setHistoryOpen(false);
    vscode.postMessage({ type: "selectThread", threadId });
  };

  const deleteThread = async (id: string, force: boolean, parts?: string[]) => {
    await request({ type: "deleteThread", threadId: id, force, parts });
    for (const part of parts ?? [id]) drafts.forget(part);
  };
  const reviewChanges = () => {
    if (!selectedThread) return;
    setReviewOpen((prev) => ({
      threadId: selectedThread.id,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
    vscode.postMessage({ type: "loadDiff", threadId: selectedThread.id });
  };
  const showEarlier = useStableCallback(async () => {
    const beforeId = details?.events[0]?.id;
    if (!selectedThread || !beforeId || loadingEarlier) return false;
    stickToBottomRef.current = false;
    setLoadingEarlier(true);
    try {
      await request({ type: "loadEarlierEvents", threadId: selectedThread.id, beforeId });
      return true;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error), true);
      return false;
    } finally {
      setLoadingEarlier(false);
    }
  });

  // Rows stay on screen for hours, so they only get callbacks that do not hold
  // the state of the render that created them.
  const openReview = useStableCallback(reviewChanges);
  const editMessage = useStableCallback((event: AgentThreadEvent) => {
    if (event.thread_id !== effectiveSelectedId || submissionLock.current) return;
    if (isRunning) { setNotice(t("Stop the task before editing a message.")); return; }
    if (drafts.get(event.thread_id).reading) { setNotice(t("Wait for the files to load before editing.")); return; }
    drafts.beginEdit(event.thread_id, event.id, event.text ?? "");
  });
  const openThread = useStableCallback(selectThread);
  const removeThread = useStableCallback(deleteThread);
  const startSession = useStableCallback(newSession);
  const reviewThread = useStableCallback((threadId: string) => {
    setHistoryOpen(false);
    vscode.postMessage({ type: "selectThread", threadId, review: true });
  });

  return (
    <main className={sidebar ? "app-shell chat-list" : "app-shell chat-editor"}>
      {sidebar ? <SessionSidebar snapshot={snapshot} drafts={drafts} remoteDrafts={remoteDrafts}
        onStatistics={setStatisticsId}
        initialFoldedChats={persisted.foldedChats} initialLocation={persisted.chatLocation}
        onLocation={chatLocation => writePersistedState({ ...readPersistedState(), chatLocation })}
        onProviders={() => { setSettingsStart("accounts"); setSettingsOpen(true); }}
        onFoldChats={foldedChats => writePersistedState({ ...readPersistedState(), foldedChats })}
        selectedId={effectiveSelectedId} onNew={startSession} onSelect={openThread}
        onDelete={removeThread} onSettings={() => { setSettingsStart("accounts"); setSettingsOpen(true); }} onReview={reviewThread} /> :
      <div className="workspace-main">
      <header className="topbar">
        <div className="brand">
          <div className="brand-text">
            <strong>{selectedThread?.title ?? t("New chat")}</strong>

          </div>
        </div>
        <div className="top-actions">
          <NotificationCenter state={notifications} />
          <IconButton title={t("Search conversations")} onClick={() => setHistoryOpen(true)}><Icon name="history" /></IconButton>
          <ActionMenu label={t("Chat options")} trigger={<button type="button" className="icon-btn" title={t("Chat options")} aria-label={t("Chat options")}><Icon name="more" /></button>}>
            {canReviewChanges && <MenuItem onSelect={reviewChanges}><Icon name="repo" />{t("Review changes")}</MenuItem>}
            {selectedThread && <MenuItem onSelect={() => setStatisticsId(selectedThread.id)}><Icon name="statistics" />{t("Statistics")}</MenuItem>}
            <MenuItem onSelect={() => setMonitorOpen(true)}><Icon name="clock" />{t("Status monitor")}</MenuItem>
            <MenuItem onSelect={() => setSettingsOpen(true)}><Icon name="settings" />{t("Settings")}</MenuItem>
          </ActionMenu>
          {LAN_COLLABORATION_ENABLED && (
            <button
              type="button"
              className={`collaboration-trigger${snapshot?.collaboration.connected ? " connected" : ""}${snapshot?.collaboration.change_sets.some((change) => change.status === "pending" || change.status === "conflict") ? " attention" : ""}`}
              title={t("Devices and shared workspace")}
              aria-label={t("Devices and shared workspace")}
              onClick={() => setCollaborationOpen(true)}
            >
              <Icon name="devices" />
              {snapshot?.collaboration.connected && (
                <span>{onlineCollaborationDevices(snapshot).length}</span>
              )}
            </button>
          )}
          <IconButton title={t("New chat")} onClick={selectedThread?.modelChat
            ? () => { setSettingsStart("accounts"); setSettingsOpen(true); } : newSession}>
            <Icon name="plus" />
          </IconButton>
        </div>
      </header>

      <div className="activity-status" role="status">{notifications.status}</div>
      <ErrorStatus state={notifications} onRefresh={() => vscode.postMessage({ type: "refresh" })} />

      {CLOUD_CONTINUITY_ENABLED && <CloudStatusBar
        selectedThread={selectedThread}
        activeRuns={activeCloudRuns}
        policy={snapshot?.cloudPolicy ?? null}
        availability={snapshot?.cloudAvailability ?? []}
        onLaunch={() =>
          selectedThread &&
          vscode.postMessage({
            type: "launchCloudHandoff",
            threadId: selectedThread.id,
            agent: selectedThread.active_agent ?? selectedThread.preferred_agent,
          })
        }
        onReclaim={() =>
          selectedThread &&
          vscode.postMessage({
            type: "reclaimCloudRun",
            threadId: selectedThread.id,
          })
        }
      />}

      <section className="conversation">
        <div
          className={`transcript${welcomeLeaving ? " is-starting" : ""}`}
          ref={transcriptRef}
        >
          <div className="transcript-content">
            {resourceState(snapshot, "threads") !== "ready" && !selectedThread && <ResourceState state={resourceState(snapshot, "threads") as "loading" | "error"} label={t("workspace")} />}
            {resourceState(snapshot, "threads") === "ready" &&
              ((!selectedThread && pending.length === 0) || welcomeLeaving) && (
              <EmptyState
                exiting={welcomeLeaving}
              />
            )}
            {details?.transcript === "unchanged" && !details.events.length && <ResourceState state="loading" label={t("chat")} />}
            {details?.hasEarlierEvents && (
              <button type="button" className="show-earlier" disabled={loadingEarlier} onClick={showEarlier}>
                {loadingEarlier ? t("Loading earlier messages") : t("Show earlier messages")}
              </button>
            )}
            {(selectedThread || pending.length > 0) && (
              <TranscriptRows
                blocks={transcriptBlocks}
                running={isRunning}
                animated={animatedMessageIdsRef.current}
                firstTurn={firstTurnMessageIdsRef.current}
                onReview={openReview}
                onEdit={selectedThread?.modelChat ? undefined : editMessage}
              />
            )}
            {details?.approvals.map((approval) => (
              <ApprovalCard
                key={approval.id}
                approval={approval}
                onResolve={(decision) =>
                  vscode.postMessage({
                    type: "resolveApproval",
                    id: approval.id,
                    decision,
                  })
                }
              />
            ))}
            {(selectedThread || pending.length > 0) &&
              (isRunning || pending.length > 0) &&
              !details?.approvals.length && !details?.questions?.length && (
                <WorkingIndicator />
              )}
            {selectedThread &&
              details &&
              details.transcript !== "unchanged" &&
              details.events.length === 0 &&
              pending.length === 0 &&
              !isRunning && (
                selectedThread.modelChat ? <div className="session-empty">
                  <strong>{selectedThread.modelChat.name} · {selectedThread.modelChat.cloudSession ? t("Cloud") : selectedThread.model}</strong>
                  <p>{selectedThread.modelChat.cloudSession
                    ? selectedThread.modelChat.loading ? t("Loading cloud chat…") : selectedThread.modelChat.error ? "" : t("No text messages in this chat.")
                    : selectedThread.modelChat.coding ? t("Project folder · {0}", selectedThread.modelChat.cwd)
                    : t("Text chat only. No project files or commands.")}</p>
                </div> : <EmptyState compact />
              )}
          </div>
        </div>
        <PromptNavigation key={effectiveSelectedId} transcript={transcriptRef} follow={stickToBottomRef}
          hasEarlier={!!details?.hasEarlierEvents} loadingEarlier={loadingEarlier} onEarlier={showEarlier} />
      </section>

      {!!details?.questions?.length && !archived && <UserQuestionCards key={`questions:${effectiveSelectedId}`}
        prompts={details.questions.filter(prompt => prompt.thread_id === effectiveSelectedId)} />}
      {snapshot && selectedThread?.modelChat ? <ModelComposer key={selectedThread.id} thread={selectedThread} snapshot={snapshot} drafts={drafts}
        open={() => { setSettingsStart("accounts"); setSettingsOpen(true); }} />
      : archived ? <footer className="archived-chat">
        {currentChat ? <button className="continuation-link" onClick={() => openThread(currentChat.id)}>
          {t("Open current chat ·")} {currentChat.title} →
        </button> : <span>{t("This chat has ended.")}</span>}
        <ArchivedDraft drafts={drafts} threadId={selectedThread.id} />
      </footer> : <>
      <AccountAlert snapshot={snapshot} onManage={() => { setSettingsStart("accounts"); setSettingsOpen(true); }} />
      <Composer
        queueDraft={queueDraft}
        setQueueDraft={setQueueDraft}
        turn={activeTurn ?? null}
        pilotDraft={pilotDraft}
        setPilotDraft={setPilotDraft}
        key={effectiveSelectedId}
        threadId={effectiveSelectedId}
        drafts={drafts}
        snapshot={snapshot}
        submitting={submitting || changingRotation || !!applyingPermission}
        selectedThread={selectedThread}
        agent={agent}
        setAgent={pickAgent}
        route={route}
        canDefer={canDefer}
        canRotateOnSend={rotateAccounts && connections.automatic.length > 0}
        rotateAccounts={rotateAccounts}
        rotationStrategy={rotationStrategy}
        setRotation={setRotation}
        permission={permission}
        applyingPermission={applyingPermission}
        setPermission={choosePermission}
        backend={backend}
        setBackend={setBackend}
        model={model}
        setModel={chooseModel}
        reasoning={reasoning}
        setReasoning={chooseReasoning}
        localProvider={localProvider}
        setLocalProvider={setLocalProvider}
        localBaseUrl={localBaseUrl}
        setLocalBaseUrl={setLocalBaseUrl}
        taskBudget={taskBudget}
        setTaskBudget={setTaskBudget}
        repoIds={repoIds}
        setRepoIds={setDraftRepoIds}
        reposLocked={reposLocked}
        isRunning={isRunning}
        canSteer={!!steerTurn && steerTurn.id !== rejectedTurn}
        isWaiting={isWaiting}
        executionDeviceId={executionDeviceId}
        setExecutionDeviceId={setExecutionDeviceId}
        activeCollaborationAssignment={activeCollaborationAssignment}
        onSend={send}
        onQueue={(text, files, editId) => send(text, files, editId, true)}
        onInterrupt={(text, files, editId) => send(text, files, editId, false, true)}
        onStop={() =>
          selectedThread &&
          vscode.postMessage({
            type: "stopThread",
            threadId: selectedThread.id,
          })
        }
        onSandboxLogin={(codex) =>
          vscode.postMessage({ type: "sandboxLogin", codex })
        }
        onNewSession={newSession}
        onRefresh={() => vscode.postMessage({ type: "refresh" })}
        onReviewChanges={reviewChanges}
        onGroups={id => { setEditGroupId(id); setSettingsStart("groups"); setSettingsOpen(true); }}
        onOpenSettings={() => { setSettingsStart("accounts"); setSettingsOpen(true); }}
        onNotice={setNotice}
      />
      </>}

      {selectedThread && details && !archived && !selectedThread.modelChat && (
        <ChangesView
          key={selectedThread.id}
          threadId={selectedThread.id}
          diff={details.diff}
          diffState={details.diffState ?? "idle"}
          repos={details.repos}
          connectedRepos={snapshot?.repos ?? []}
          applyResult={details.applyResult ?? null}
          openSignal={
            reviewOpen?.threadId === selectedThread.id ? reviewOpen.nonce : 0
          }
          onLoadDiff={(threadId) =>
            vscode.postMessage({ type: "loadDiff", threadId })
          }
          onApply={(threadId) =>
            vscode.postMessage({ type: "applyThreadChanges", threadId })
          }
          onOpenPath={(target) =>
            vscode.postMessage({ type: "openPath", path: target })
          }
        />
      )}

      </div>}
      {dialog && <TransferDialog key={dialog.id} request={dialog.request} finish={answer => {
        setDialog(null);
        vscode.postMessage({ type: "dialogAnswer", id: dialog.id, answer });
      }} />}
      {historyOpen && <SessionHistory snapshot={snapshot} drafts={drafts} selectedId={effectiveSelectedId} onClose={() => setHistoryOpen(false)} onNew={startSession} onSelect={openThread} onDelete={removeThread} onReview={reviewThread}
        onStatistics={id => { setHistoryOpen(false); setStatisticsId(id); }} />}
      {statisticsId && snapshot && <ChatStatisticsDialog key={statisticsId} snapshot={snapshot} id={statisticsId}
        onClose={() => setStatisticsId(null)} status={threadStatusLabel} />}

      {settingsOpen && !snapshot && <div className="sheet-backdrop" onClick={() => setSettingsOpen(false)}><section className="sheet settings-sheet settings-pending-sheet" role="dialog" aria-modal="true" aria-label={t("Settings")} onClick={(event) => event.stopPropagation()}><header><strong>{t("Settings")}</strong><IconButton title={t("Close")} onClick={() => setSettingsOpen(false)}><Icon name="close" /></IconButton></header><ResourceState state="loading" label={t("settings")} /></section></div>}
      {settingsOpen && snapshot && (
        <SettingsSheet
          start={settingsStart} editGroupId={editGroupId}
          snapshot={snapshot}
          onClose={() => { setSettingsOpen(false); setEditGroupId(undefined); setSettingsStart("general"); }}
          onApply={(
            limitPolicy,
            sandboxPolicy,
            cloudPolicy,
            localModelPolicy,
          ) => {
            return (async () => {
            await request({ type: "setLimitPolicy", policy: limitPolicy, preserveAccounts: true });
            if (DOCKER_SANDBOX_ENABLED) await request({ type: "setSandboxPolicy", policy: sandboxPolicy });
            if (CLOUD_CONTINUITY_ENABLED) await request({ type: "setCloudPolicy", policy: cloudPolicy });
            if (LOCAL_MODELS_ENABLED) await request({ type: "setLocalModelPolicy", policy: localModelPolicy });
            const activeProfile = limitPolicy.agent_profiles?.find(
              (profile) => profile.agent === agent,
            );
            if (activeProfile && !selectedThread && !modelSelectionsRef.current[agent]) {
              const nextModel = activeProfile.model ?? "";
              const nextReasoning = activeProfile.reasoning ?? "";
              setModel(nextModel);
              setReasoning(nextReasoning);
            }
            setSettingsOpen(false);
            setSettingsStart("general");
            })();
          }}
          onOpenExternal={(url) =>
            vscode.postMessage({ type: "openExternal", url })
          }
          onSignInAgent={(agent) =>
            vscode.postMessage({ type: "signInAgent", agent })
          }
          onSignInProviderAccount={(accountId) =>
            vscode.postMessage({ type: "signInProviderAccount", accountId })
          }
          onOpenProviderAccountCli={(accountId) =>
            vscode.postMessage({ type: "openProviderAccountCli", accountId })
          }
          onSetProviderAccountToken={(accountId, token) =>
            vscode.postMessage({ type: "setProviderAccountToken", accountId, token })
          }
          onDeleteProviderAccount={(accountId) =>
            vscode.postMessage({ type: "deleteProviderAccount", accountId })
          }
          onSaveLimitPolicy={(policy) =>
            vscode.postMessage({ type: "setLimitPolicy", policy })
          }
          onSandboxLogin={(codex) =>
            vscode.postMessage({ type: "sandboxLogin", codex })
          }
        />
      )}

      {monitorOpen && snapshot && (
        <MonitorSheet
          snapshot={snapshot}
          draftRoute={route}
          draftModel={model}
          permission={permission}
          selectedThread={selectedThread}
          details={details ?? null}
          onClose={() => setMonitorOpen(false)}
          onOpenSettings={() => {
            setMonitorOpen(false);
            setSettingsOpen(true);
          }}
          onLaunchCloud={() =>
            selectedThread &&
            vscode.postMessage({
              type: "launchCloudHandoff",
              threadId: selectedThread.id,
              agent: selectedThread.active_agent ?? selectedThread.preferred_agent,
            })
          }
          onReclaimCloud={() =>
            selectedThread &&
            vscode.postMessage({
              type: "reclaimCloudRun",
              threadId: selectedThread.id,
            })
          }
        />
      )}

      {LAN_COLLABORATION_ENABLED && collaborationOpen && snapshot && (
        <CollaborationSheet
          snapshot={snapshot}
          invite={collaborationInvite}
          onClose={() => setCollaborationOpen(false)}
          onHost={() => vscode.postMessage({ type: "hostCollaboration" })}
          onJoin={(invite) =>
            vscode.postMessage({ type: "joinCollaboration", invite })
          }
          onCopyInvite={() =>
            vscode.postMessage({ type: "copyCollaborationInvite" })
          }
          onLeave={() => vscode.postMessage({ type: "leaveCollaboration" })}
          onRevoke={(deviceId) =>
            vscode.postMessage({ type: "revokeCollaborationDevice", deviceId })
          }
          onCancelAssignment={(assignmentId) =>
            vscode.postMessage({ type: "cancelCollaborationAssignment", assignmentId })
          }
          onRetryAssignment={(assignmentId) =>
            vscode.postMessage({ type: "retryCollaborationAssignment", assignmentId })
          }
          onDismissIssue={(assignmentId) =>
            vscode.postMessage({ type: "dismissCollaborationAssignmentIssue", assignmentId })
          }
          onAddRepoAndRetry={(assignmentId) =>
            vscode.postMessage({ type: "addCollaborationRepoAndRetry", assignmentId })
          }
          onApplyChange={(changeSetId, overwrite = false) =>
            vscode.postMessage({
              type: "applyCollaborationChangeSet",
              changeSetId,
              overwrite,
            })
          }
          onRejectChange={(changeSetId) =>
            vscode.postMessage({ type: "rejectCollaborationChangeSet", changeSetId })
          }
        />
      )}

    </main>
  );
}

/**
 * The rows of the conversation. They are built outside of `App` on purpose: an
 * element made there would share the scope of that render, and the first DOM node
 * to hold on to it would keep the whole snapshot of that moment in memory.
 */
const openPluginPage = (url: string) => vscode.postMessage({ type: "openExternal", url });

const TranscriptRows = memo(function TranscriptRows(props: {
  blocks: TranscriptBlock[];
  running: boolean;
  animated: ReadonlySet<string>;
  firstTurn: ReadonlySet<string>;
  onReview: () => void;
  onEdit?: (event: AgentThreadEvent) => void;
}) {
  useLanguage();
  const last = props.blocks.length - 1;
  return (
    <>
      {props.blocks.map((item, index) => {
        if (item.type === "tools") {
          return (
            <ToolRun
              key={item.id}
              events={item.events}
              live={props.running && index === last}
              onOpenFiles={props.onReview}
              onOpenExternal={openPluginPage}
            />
          );
        }
        const event = item.type === "event" ? item.event : null;
        return (
          <TranscriptItemView
            key={transcriptItemKey(item)}
            item={item}
            animateMessage={!!event && props.animated.has(event.id)}
            firstTurn={!!event && props.firstTurn.has(clientMessageIdForEvent(event) ?? "")}
            onEdit={props.onEdit}
          />
        );
      })}
    </>
  );
});

function TranscriptItemView({
  item,
  animateMessage = false,
  firstTurn = false,
  onEdit,
}: {
  item: TranscriptItem;
  animateMessage?: boolean;
  firstTurn?: boolean;
  onEdit?: (event: AgentThreadEvent) => void;
}) {
  if (item.type === "answers") {
    const text = item.rows.map(row => [row.question, ...row.values].join("\n")).join("\n\n");
    return <article className="msg user form-answers" aria-label={t("Your answer")}>
      <div className="msg-body">
        {item.rows.map(({ question, values, options }, index) => <div key={index} className="form-answer">
          {options?.length ? <details>
            <summary dir="auto">{question}</summary>
            {options.map((option, i) => <div key={i} dir="auto">{option.label}{option.description && " — " + option.description}</div>)}
          </details> : <div className="form-answer-question" dir="auto">{question}</div>}
          {values.map((value, i) => <div key={i} dir="auto" className="form-answer-value">{value}</div>)}
        </div>)}
      </div>
      <div className="message-actions"><CopyButton kind="message" text={text} /></div>
    </article>;
  }
  if (item.type === "event") {
    return (
      <MessageView
        event={item.event}
        animate={animateMessage}
        firstTurn={firstTurn}
        onEdit={onEdit}
      />
    );
  }
  if (item.type === "pending") {
    return (
      <article className={`msg user pending${item.firstTurn ? " first-turn" : ""}`}>
        <div className="msg-body"><Markdown text={displayMessage(item.text)} streaming /></div>
      </article>
    );
  }
  if (item.type === "failure") {
    return (
      <div className={`failure-row ${item.tone}`} role={item.tone === "danger" ? "alert" : "status"}>
        <Icon name="alert" />
        <span>{item.text}</span>
      </div>
    );
  }
  return (
    <div className={`transition-row ${item.tone}`} role="status">
      <span className="transition-body">
        <Icon
          name={
            item.icon ??
            (item.tone === "danger"
              ? "alert"
              : item.tone === "warning"
                ? "clock"
                : "refresh")
          }
        />
        <span className="transition-text">{item.text}</span>
        {item.detail && <span className="transition-detail">{item.detail}</span>}
      </span>
    </div>
  );
}

function transcriptItemKey(item: TranscriptItem): string {
  if (item.type === "event") return item.event.id;
  return item.id;
}

function newClientMessageId(): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `cm-${random}`;
}

function clientMessageIdForEvent(event: AgentThreadEvent): string | null {
  if (event.client_message_id?.trim()) return event.client_message_id.trim();
  const data = asRecord(event.data) ?? {};
  const value = data.client_message_id;
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

// One transcript row. Memoized so a snapshot tick only re-renders the messages
// that actually changed — an unchanged message keeps its parsed Markdown.
const MessageView = memo(function MessageView({
  event,
  animate = false,
  firstTurn = false,
  onEdit,
}: {
  event: AgentThreadEvent;
  animate?: boolean;
  firstTurn?: boolean;
  onEdit?: (event: AgentThreadEvent) => void;
}) {
  useLanguage();
  if (event.kind === "mcp_widget") return <McpWidget data={event.data} />;
  if (event.kind === "provider_activity") {
    const path = asRecord(event.data)?.detail;
    const agent = typeof path === "string" && path ? path : t("Agent");
    const labels = new Map([
      ["agent.started", [agent, t("Running")]],
      ["agent.interacted", [agent, t("Recent activity")]],
      ["agent.interrupted", [agent, t("Interrupted")]],
      ["agent.completed", [agent, t("Completed")]],
      ["contextCompaction", [t("Context compacted")]],
      ["enteredReviewMode", [t("Review"), t("In progress")]],
      ["exitedReviewMode", [t("Review"), t("Completed")]],
    ]);
    const label = labels.get(event.text ?? "");
    return label ? <div className="activity-row provider-activity">{label.join(" · ")}</div> : null;
  }
  if (event.kind === "autopilot") return <details className="question-history">
    <summary>{t("Autopilot ·")} {t(pilotEvents[String(asRecord(event.data)?.reason)] ?? "Automatic action")}</summary>
    <p>{event.text}</p>
  </details>;
  const questions = questionsFromEvent(event);
  if (questions.length > 0) {
    return (
      <details className="question-history">
        <summary>{questions.map(q => q.question).join(" ")}</summary>
        {questions.map(q => <p key={q.id}>{q.header} · {q.options.map(option => option.label).join(" / ") || t("Free text")}</p>)}
      </details>
    );
  }
  if (isActivityEvent(event)) {
    const detail = activityDetail(event);
    return (
      <article className="activity-row">
        <span className="activity-icon">
          <Icon name={activityIcon(event)} />
        </span>
        <div className="activity-main">
          <div className="activity-title">
            <span>{activitySummary(event)}</span>
          </div>
          {detail && (
            <details className="activity-detail">
              <summary>{t("Details")}</summary>
              <pre>{detail}</pre>
            </details>
          )}
        </div>
      </article>
    );
  }
  const streaming =
    event.role === "assistant" && (asRecord(event.data) ?? {}).streaming === true;
  const remoteDevice = (asRecord(event.data) ?? {}).remote_device_name;
  return (
    <article
      className={`msg ${messageClass(event.role)}${firstTurn ? " first-turn-settled" : ""}`}
    >
      {typeof remoteDevice === "string" && remoteDevice && (
        <div className="remote-message-origin">
          <Icon name="devices" />
          <span>{remoteDevice}</span>
        </div>
      )}
      <div className="msg-body">
        {event.text ? (
          event.role === "assistant" ? (
            <StreamingMarkdown
              text={event.text}
              animate={animate}
              active={streaming}
            />
          ) : (
            <><Markdown text={unpackMessage(event.text).text} />
              <div className="attachment-strip">{unpackMessage(event.text).attachments.map((file, i) => <span key={i} className="sent-attachment">
                {file.mime.startsWith('image/') && <img src={`data:${file.mime};base64,${file.data}`} alt={file.name} />}
                <span title={file.name}>📎 {file.name}</span>
              </span>)}</div></>
          )
        ) : (
          humanize(event.kind)
        )}
      </div>
      {event.text && <div className="message-actions">
        <CopyButton kind="message" text={displayMessage(event.text)} />
      {event.role === "user" && onEdit && (
        <button
          type="button"
          className="message-edit-btn"
          title={t("Edit and resend message")}
          aria-label={t("Edit and resend message")}
          onClick={() => onEdit(event)}
        >
          {t("Edit")}
        </button>
      )}
      </div>}
    </article>
  );
});


function StreamingMarkdown({
  text,
  animate,
  active,
}: {
  text: string;
  animate: boolean;
  active: boolean;
}) {
  const [visible, setVisible] = useState(() => (animate ? "" : text));
  const visibleRef = useRef(visible);

  useEffect(() => {
    // Avoid re-parsing long documents on every animation frame. The live
    // transcript already batches these updates as the model generates text.
    if (!animate || text.length > 10_000 || !text.startsWith(visibleRef.current)) {
      visibleRef.current = text;
      setVisible(text);
      return;
    }
    let frame = 0;
    let lastPaint = performance.now();
    const reveal = (now: number) => {
      const elapsed = Math.min(50, now - lastPaint);
      lastPaint = now;
      const current = visibleRef.current.length;
      const backlog = text.length - current;
      if (backlog <= 0) return;

      // Keep the reveal moving at a brisk baseline, then accelerate in
      // proportion to the backlog so a burst of tokens never leaves the UI
      // visibly behind. Updating on every animation frame avoids the chunky
      // word-at-a-time cadence of the previous throttled loop.
      const charactersPerSecond = Math.min(1_400, 240 + backlog * 7);
      const chunk = Math.min(
        42,
        Math.max(2, Math.ceil((charactersPerSecond * elapsed) / 1_000)),
      );
      const end = nextRevealBoundary(text, current + chunk);
      const next = text.slice(0, end);
      visibleRef.current = next;
      setVisible(next);
      if (end < text.length) frame = window.requestAnimationFrame(reveal);
    };
    frame = window.requestAnimationFrame(reveal);
    return () => window.cancelAnimationFrame(frame);
  }, [animate, text]);

  const revealing = visible.length < text.length;
  return (
    <div className={`stream-content${active || revealing ? " is-streaming" : ""}`}>
      <Markdown text={visible} streaming={active || revealing} />
    </div>
  );
}

function nextRevealBoundary(text: string, proposed: number): number {
  let end = Math.min(text.length, Math.max(1, proposed));
  const previous = text.charCodeAt(end - 1);
  if (previous >= 0xd800 && previous <= 0xdbff && end < text.length) end += 1;
  return end;
}

function WorkingIndicator() {
  const [since] = useState(() => Date.now());
  return (
    <LoadingState label={t("Working")} since={since} />
  );
}

function IconButton(props: {
  title: string;
  onClick(): void;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      className={`icon-btn ${props.className ?? ""}`}
      type="button"
      title={props.title}
      aria-label={props.title}
      disabled={props.disabled}
      onClick={props.onClick}
    >
      {props.children}
    </button>
  );
}

/** Generic viewport-anchored popover used by toolbar menus. */
function Popover(props: {
  trigger: (args: {
    open: boolean;
    toggle(): void;
    ref: (el: HTMLElement | null) => void;
  }) => ReactNode;
  open: boolean;
  setOpen(open: boolean): void;
  align?: "left" | "right" | "center";
  placement?: "auto" | "above" | "below";
  fullWidth?: boolean;
  children: ReactNode;
}) {
  const triggerRef = useRef<HTMLElement | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuStyle, setMenuStyle] = useState<CSSProperties | null>(null);
  const align = props.align ?? "left";
  const placement = props.placement ?? "auto";
  const fullWidth = props.fullWidth ?? false;

  useLayoutEffect(() => {
    if (!props.open) {
      setMenuStyle(null);
      return;
    }
    const reposition = () => {
      const trigger = triggerRef.current;
      if (!trigger) return;
      const anchor = fullWidth
        ? trigger.closest<HTMLElement>(".composer-box") ?? trigger
        : trigger;
      const rect = anchor.getBoundingClientRect();
      const margin = 6;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const spaceBelow = vh - rect.bottom - margin;
      const spaceAbove = rect.top - margin;
      const openUp =
        placement === "above" ||
        (placement === "auto" && spaceBelow < 220 && spaceAbove > spaceBelow);
      const availableHeight = openUp ? spaceAbove : spaceBelow;
      const maxHeight = Math.max(120, Math.min(360, availableHeight));
      const next: CSSProperties = {
        position: "fixed",
        maxHeight,
        minWidth: fullWidth ? 0 : Math.min(rect.width, vw - margin * 2),
        transformOrigin: `${align === "right" ? "right" : align === "center" ? "center" : "left"} ${openUp ? "bottom" : "top"}`,
      };

      if (fullWidth) {
        const width = Math.min(rect.width, vw - margin * 2);
        const left = Math.max(margin, Math.min(rect.left, vw - width - margin));
        next.left = left;
        next.width = width;
        next.maxWidth = width;
        if (openUp) {
          next.bottom = Math.max(margin, vh - rect.top + margin);
        } else {
          next.top = Math.max(margin, Math.min(rect.bottom + margin, vh - margin - 120));
        }
        setMenuStyle(next);
        return;
      }

      // Anchor the edges that must stay glued to the trigger instead of
      // computing left/top from a measured size. Measuring the menu on its
      // first frame (fonts still loading, async content) under-reported its
      // width and left the menu drifting away from the trigger; a fixed
      // right/bottom anchor keeps it flush no matter how the content grows.
      if (align === "right") {
        next.right = Math.max(margin, vw - rect.right);
        next.maxWidth = Math.max(160, rect.right - margin);
      } else if (align === "center") {
        const menuWidth = Math.min(
          menuRef.current?.offsetWidth ?? rect.width,
          vw - margin * 2,
        );
        next.left = Math.max(
          margin,
          Math.min(
            rect.left + rect.width / 2 - menuWidth / 2,
            vw - menuWidth - margin,
          ),
        );
        next.maxWidth = vw - margin * 2;
      } else {
        next.left = Math.max(margin, Math.min(rect.left, vw - margin - 160));
        next.maxWidth = Math.max(160, vw - margin - (next.left as number));
      }

      if (openUp) {
        next.bottom = Math.max(margin, vh - rect.top + margin);
      } else {
        next.top = Math.max(margin, Math.min(rect.bottom + margin, vh - margin - 120));
      }
      setMenuStyle(next);
    };
    reposition();
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    // Menus whose content swaps (drilling into the model list) change height
    // after they are placed, so re-anchor instead of letting them grow off-screen.
    const observer = new ResizeObserver(() => reposition());
    if (menuRef.current) observer.observe(menuRef.current);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [props.open, align, placement, fullWidth]);

  useEffect(() => {
    if (!props.open) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (target instanceof Element && target.closest(".action-menu")) return;
      if (
        !menuRef.current?.contains(target) &&
        !triggerRef.current?.contains(target)
      ) {
        props.setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || (event.target instanceof Element && event.target.closest(".action-menu"))) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        props.setOpen(false);
        triggerRef.current?.focus();
        return;
      }
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      const target = event.target;
      if (target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement) return;
      if (target instanceof Node && !menuRef.current?.contains(target) && !triggerRef.current?.contains(target)) return;
      const focusable = Array.from(
        menuRef.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((el) => el.offsetParent !== null);
      if (focusable.length === 0) return;
      event.preventDefault();
      const active = document.activeElement as HTMLElement | null;
      const current = active ? focusable.indexOf(active) : -1;
      const direction = event.key === "ArrowDown" ? 1 : -1;
      const next =
        current < 0
          ? event.key === "ArrowDown"
            ? 0
            : focusable.length - 1
          : (current + direction + focusable.length) % focusable.length;
      focusable[next]?.focus();
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [props.open]);

  return (
    <>
      {props.trigger({
        open: props.open,
        toggle: () => props.setOpen(!props.open),
        ref: (el) => (triggerRef.current = el),
      })}
      {props.open && createPortal(
        <div
          ref={menuRef}
          className={`popover${fullWidth ? " composer-popover" : ""}`}
          style={
            menuStyle ?? {
              position: "fixed",
              top: 0,
              left: 0,
              visibility: "hidden",
              pointerEvents: "none",
            }
          }
        >
          {props.children}
        </div>,
        document.body,
      )}
    </>
  );
}

function Dropdown(props: {
  value: string;
  options: { value: string; label: string }[];
  onChange(value: string): void;
  icon?: ReactNode;
  ariaLabel?: string;
  title?: string;
  className?: string;
  placement?: "auto" | "above" | "below";
  fullWidth?: boolean;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const selected = props.options.find((option) => option.value === props.value);
  return (
    <Popover
      open={open}
      setOpen={setOpen}
      placement={props.placement}
      fullWidth={props.fullWidth}
      trigger={({ toggle, ref }) => (
        <button
          ref={ref as (el: HTMLButtonElement | null) => void}
          type="button"
          className={props.className ?? "chip-btn"}
          title={props.title}
          aria-label={props.ariaLabel}
          aria-haspopup="listbox"
          aria-expanded={open}
          disabled={props.disabled}
          onClick={toggle}
        >
          {props.icon}
          <span className="chip-label">{selected?.label ?? props.value}</span>
          <Icon name="caret" className="chip-caret" />
        </button>
      )}
    >
      <div className="menu" role="listbox">
        {props.options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="option"
            aria-selected={option.value === props.value}
            className={
              option.value === props.value ? "menu-item selected" : "menu-item"
            }
            onClick={() => {
              props.onChange(option.value);
              setOpen(false);
            }}
          >
            <span>{option.label}</span>
            {option.value === props.value && <Icon name="check" />}
          </button>
        ))}
      </div>
    </Popover>
  );
}

function ModelField(props: {
  agent: AgentKind;
  snapshot: WorkbenchSnapshot | null;
  localProvider: LocalModelProvider | null;
  value: string;
  onOpen(): void;
}) {
  const options = useMemo(
    () =>
      modelOptions(
        props.agent,
        props.snapshot,
        props.localProvider,
        props.value,
      ),
    [props.agent, props.snapshot, props.localProvider, props.value],
  );
  const selected = options.find((option) =>
    modelIdsEqual(option.value, props.value),
  );
  return (
    <div className="field">
      <span>{t("Model")}</span>
      <button
        type="button"
        className="model-trigger"
        aria-haspopup="listbox"
        onClick={props.onOpen}
      >
        <span className="model-trigger-main">
          <span>
            {selected?.label ??
              (props.value ? prettyModel(props.value) : t("Default model"))}
          </span>

        </span>
        <Icon name="caret" />
      </button>
    </div>
  );
}

/*
 * The model list is a drill-in, not a disclosure inside the run options: nesting
 * a scrolling list inside the scrolling popover left it narrow and double-scrolled.
 * Taking over the whole popover gives the list the full width and a single scroller.
 */
function ModelBrowser(props: {
  agent: AgentKind;
  snapshot: WorkbenchSnapshot | null;
  localProvider: LocalModelProvider | null;
  value: string;
  onSelect(value: string): void;
  onBack(): void;
}) {
  const [query, setQuery] = useState("");
  const options = useMemo(
    () =>
      modelOptions(
        props.agent,
        props.snapshot,
        props.localProvider,
        props.value,
      ),
    [props.agent, props.snapshot, props.localProvider, props.value],
  );
  const normalizedQuery = query.trim().toLowerCase();
  const filtered = normalizedQuery
    ? options.filter(
        (option) =>
          option.value.toLowerCase().includes(normalizedQuery) ||
          option.label.toLowerCase().includes(normalizedQuery) ||
          option.source.toLowerCase().includes(normalizedQuery),
      )
    : options;
  const custom = query.trim();
  const canUseCustom =
    !!custom && !options.some((option) => modelIdsEqual(option.value, custom));
  const groups: { source: string; options: PickerModelOption[] }[] = [];
  for (const option of filtered) {
    const group = groups.find((entry) => entry.source === option.source);
    if (group) group.options.push(option);
    else groups.push({ source: option.source, options: [option] });
  }

  return (
    <div className="model-browser">
      <div className="model-browser-head">
        <button
          type="button"
          className="model-back"
          aria-label={t("Back to run options")}
          onClick={props.onBack}
        >
          <Icon name="caret" />
        </button>
        <strong>{t("Model")}</strong>
      </div>
      <input
        className="model-search"
        autoFocus
        value={query}
        placeholder={t("Search or type a model id")}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && custom) props.onSelect(custom);
        }}
      />
      <div className="model-list" role="listbox">
        {canUseCustom && (
          <button
            type="button"
            className="menu-item"
            onClick={() => props.onSelect(custom)}
          >
            <Icon name="plus" />
            <span className="history-text">
              <span>{custom}</span>

            </span>
          </button>
        )}
        {resourceState(props.snapshot, "models") !== "ready" && <ResourceState state={resourceState(props.snapshot, "models") as "loading" | "error"} label={t("models")} />}
        {resourceState(props.snapshot, "models") === "ready" && groups.map((group) => (
          <Fragment key={group.source}>
            <div className="menu-head">{group.source.endsWith(" alias") ? t("{0} alias", group.source.slice(0, -6)) : t(group.source)}</div>
            {group.options.map((option) => {
              const active = modelIdsEqual(option.value, props.value);
              return (
                <button
                  key={`${group.source}:${option.value}`}
                  type="button"
                  role="option"
                  aria-selected={active}
                  className={active ? "menu-item selected" : "menu-item"}
                  onClick={() => props.onSelect(option.value)}
                >
                  <span className="history-text">
                    <span>{option.label}</span>

                  </span>
                  {active && <Icon name="check" />}
                </button>
              );
            })}
          </Fragment>
        ))}
        {resourceState(props.snapshot, "models") === "ready" && filtered.length === 0 && !canUseCustom && (
          <div className="menu-empty">{t("No matching models")}</div>
        )}
      </div>
    </div>
  );
}

const APPROVAL_ICON: Record<
  ApprovalRequest["kind"],
  "terminal" | "repo" | "agent"
> = {
  command: "terminal",
  file_change: "repo",
  tool: "agent",
};

function CloudStatusBar(props: {
  selectedThread: AgentThread | null;
  activeRuns: NonNullable<WorkbenchSnapshot["details"]>["cloudRuns"];
  policy: CloudPolicy | null;
  availability: WorkbenchSnapshot["cloudAvailability"];
  onLaunch(): void;
  onReclaim(): void;
}) {
  const agent =
    props.selectedThread?.active_agent ?? props.selectedThread?.preferred_agent ?? null;
  const active = props.activeRuns[0] ?? null;
  const ready = !!agent && props.availability.some((item) => item.agent === agent && item.ready);
  const canLaunch =
    !!props.selectedThread &&
    !!props.policy?.enabled &&
    !active &&
    ready &&
    props.selectedThread.status !== "draft";
  if (!active && !canLaunch && !props.policy?.enabled) return null;
  return (
    <div className="cloud-bar" role="status">
      {active ? (
        <>
          <span className="cloud-pill">
            <Icon name={active.status === "stalled" ? "alert" : "cloud"} />
            <span>{labelAgent(active.agent_kind)} {t("Cloud")}</span>
            <strong>{humanize(active.status)}</strong>
          </span>
          <button type="button" className="cloud-action" onClick={props.onReclaim}>
            <Icon name="download" />
            <span>{t("Reclaim")}</span>
          </button>
        </>
      ) : (
        <button
          type="button"
          className="cloud-action"
          disabled={!canLaunch}
          onClick={props.onLaunch}
          title={
            canLaunch
              ? t("Continue this session in the provider cloud")
              : t("Cloud continuation is not ready for this session")
          }
        >
          <Icon name="cloud" />
          <span>{t("Cloud")}</span>
        </button>
      )}
    </div>
  );
}

function ApprovalCard(props: {
  approval: ApprovalRequest;
  onResolve(decision: ApprovalDecision): void;
}) {
  const { approval } = props;
  const commandText = approval.command?.join(" ");
  const title =
    approval.kind === "command"
      ? t("Run command")
      : approval.kind === "file_change"
        ? t("Apply file change")
        : t("Use {0}", approval.tool_name);
  return (
    <article className="approval-card" onKeyDown={event => {
      if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      props.onResolve("abort");
    }}>
      <PromptHeader approval summary={title} onStop={() => props.onResolve("abort")}>
        <div className="approval-title">
          <span className="approval-kicker">
            <Icon name={APPROVAL_ICON[approval.kind]} />
            {t("Approval request")}
          </span>
          <strong>{title}</strong>
          <small>{labelAgent(approval.agent)} {t("needs your approval")}</small>
        </div>
      </PromptHeader>
      {commandText && (
        <pre className="approval-cmd">
          <code>{commandText}</code>
        </pre>
      )}
      {approval.cwd && <div className="approval-meta">{t("in")} {approval.cwd}</div>}
        {!commandText && approval.input != null && approval.tool_name !== "app_connector" &&
          <pre className="approval-cmd"><code>{JSON.stringify(approval.input, null, 2).slice(0, 8000)}</code></pre>}
      {approval.reason && (
        <div className="approval-reason">{approval.reason}</div>
      )}
      <div className="approval-actions">
        <button
          type="button"
          className="approval-btn allow"
          title={t("Allow once")}
          onClick={() => props.onResolve("allow")}
        >
          <Icon name="check" />
          <span>{t("Allow")}</span>
        </button>
        {approval.tool_name !== "app_connector" && <button type="button" className="approval-btn"
          title={t("Allow similar actions until this session ends, if the provider supports it.")}
          onClick={() => props.onResolve("allow_for_session")}>{t("Allow for session")}</button>}
        <button
          type="button"
          className="approval-btn deny"
          title={t("Deny this request")}
          onClick={() => props.onResolve("deny")}
        >
          <span>{t("Deny")}</span>
        </button>
      </div>
    </article>
  );
}

type ComposerProps = {
  canDefer: boolean;
  canRotateOnSend: boolean;
  queueDraft: boolean;
  setQueueDraft(value: boolean): void;
  turn: string | null;
  onInterrupt: SendMessage;
  pilotDraft?: AutopilotConfig;
  setPilotDraft(config: AutopilotConfig): void;
  submitting: boolean;
  threadId: string | null;
  drafts: ComposerDrafts;
  snapshot: WorkbenchSnapshot | null;
  selectedThread: AgentThread | null;
  agent: AgentKind;
  setAgent(value: AgentKind, accountId?: string | null, scope?: string): void;
  route: ChatRoute;
  rotateAccounts: boolean;
  rotationStrategy: RotationStrategy;
  setRotation(value: boolean, strategy: RotationStrategy): void;
  permission: PermissionPolicy;
  applyingPermission?: PermissionPolicy;
  setPermission(value: PermissionPolicy): void;
  backend: ExecutionBackend;
  setBackend(value: ExecutionBackend): void;
  model: string;
  setModel(value: string): void;
  reasoning: string;
  setReasoning(value: string): void;
  localProvider: LocalModelProvider | "";
  setLocalProvider(value: LocalModelProvider | ""): void;
  localBaseUrl: string;
  setLocalBaseUrl(value: string): void;
  taskBudget: TaskBudget;
  setTaskBudget(value: TaskBudget): void;
  repoIds: string[];
  setRepoIds(value: string[]): void;
  reposLocked: boolean;
  isRunning: boolean;
  canSteer: boolean;
  isWaiting: boolean;
  executionDeviceId: string | null;
  setExecutionDeviceId(value: string | null): void;
  activeCollaborationAssignment: CollaborationAssignment | null;
  onSend: SendMessage;
  onQueue: SendMessage;
  onStop(): void;
  onSandboxLogin(codex: boolean): void;
  onNewSession(): void;
  onRefresh(): void;
  onReviewChanges(): void;
  onGroups(id?: string): void;
  onOpenSettings(): void;
  onNotice(message: string): void;
};

function ArchivedDraft({ drafts, threadId }: { drafts: ComposerDrafts; threadId: string }) {
  const draft = useSyncExternalStore(drafts.subscribe, () => drafts.get(threadId));
  if (!draft.text && !draft.attachments.length && !draft.reading) return null;
  return <div className="archived-draft">
    <strong>{t("Unsent draft")}</strong>
    <textarea readOnly value={draft.text} aria-label={t("Unsent draft")} />
    {draft.attachments.map(file => <span key={file.id}>{file.name}</span>)}
  </div>;
}

function Composer(props: ComposerProps) {
  const [reposOpen, setReposOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [modelOpen, setModelOpen] = useState(false);
  const [permOpen, setPermOpen] = useState(false);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [customBudget, setCustomBudget] = useState("");
  // Only the composer subscribes to the text. Typing does not render the transcript.
  const { drafts, threadId } = props;
  const { text: draft, attachments, reading, edit, failed } = useSyncExternalStore(
    drafts.subscribe, () => drafts.get(threadId),
  );
  const readOnly = props.submitting && (!!edit || threadId === null);
  const setDraft = (text: string) => drafts.setText(threadId, text);
  const picker = useRef<HTMLInputElement>(null);
  const addFiles = async (files: File[]) => {
    if (props.submitting) return;
    if (props.agent === "model_api") {
      props.onNotice(t("Attachments are unavailable for Model API accounts."));
      return;
    }
    try {
      await drafts.addFiles(threadId, files);
    } catch (error) {
      props.onNotice(error instanceof Error ? error.message : String(error));
    }
  };
  const [selectionStart, setSelectionStart] = useState(draft.length);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  useLayoutEffect(() => { if (textareaRef.current) autoGrow(textareaRef.current); }, [draft]);
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth !== width) { width = el.clientWidth; autoGrow(el); }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!edit || !el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
    setSelectionStart(el.value.length);
  }, [edit]);
  const restore = () => {
    try {
      drafts.restore(threadId);
      textareaRef.current?.focus();
    } catch (error) {
      props.onNotice(error instanceof Error ? error.message : String(error));
    }
  };
  const localOn = !!props.localProvider;
  const localAllowed = props.agent === "codex";
  const sandboxAllowed = props.agent === "codex";
  const sandboxOn = props.backend === "docker_sandbox";
  const sandbox = props.snapshot?.sandboxRuntime;
  const repos = props.snapshot?.repos ?? [];
  const reposState = resourceState(props.snapshot, "repos");
  const sharedRepoMember = props.snapshot?.collaboration.role === "member";
  const selectedRepos = repos.filter((repo) => props.repoIds.includes(repo.id));
  const executionTargets = collaborationExecutionTargets(
    props.snapshot,
    props.agent,
    props.activeCollaborationAssignment,
  );
  const noRepoSelected = repos.length > 0 && selectedRepos.length === 0;
  const draftCommand = resolveAppCommand(draft, props.agent);
  const isAppOnlyCommand =
    draftCommand !== null && draftCommand.kind !== "run";
  const queue = props.snapshot?.details?.chatQueue;
  const queueContext = {threadId, queue, disabled: props.submitting || !props.snapshot?.trusted, onNotice: props.onNotice};
  const queueCommand = useQueueCommand(queueContext);
  const queueProps = {...queueContext, ...queueCommand};
  const canSubmit = props.route.ready || (props.canDefer && !edit);
  const canSend =
    !props.submitting &&
    !queueCommand.saving &&
    !reading && (!!draft.trim() || !!attachments.length) &&
    (isAppOnlyCommand ||
      (canSubmit && props.agent === props.route.agent && !!props.snapshot?.trusted && props.snapshot.selectedThreadId === threadId &&
        resourceState(props.snapshot, "threads") === "ready" && props.snapshot.loadState !== "error" &&
        !noRepoSelected &&
        (!localOn || !!props.model.trim())));
  const sendDisabledReason = !props.snapshot
    ? t("Connecting to Infinite AI Workflow")
    : !props.snapshot.trusted
      ? t("Trust this workspace in VS Code to send messages")
      : !canSubmit ? t("Choose connection")
      : noRepoSelected
        ? t("Choose a working folder before sending")
        : localOn && !props.model.trim()
          ? t("Choose a local model before sending")
          : undefined;
  const slashState = readOnly ? null : parseSlashDraft(draft, selectionStart);
  const slashMatches = slashState
    ? matchingSlashCommands(slashState.query, props.agent)
    : [];
  // While the agent is running, or waits to go on, and the composer is empty,
  // the action button turns into a Stop control (matching Claude Code / Codex).
  // Typing turns it back into a send/queue button.
  const stopMode = (props.isRunning || props.isWaiting) && !draft.trim() && !attachments.length;
  const localChat = !props.executionDeviceId && !props.activeCollaborationAssignment && props.backend === "host";
  const blocked = !!(props.selectedThread?.needs_answer || props.selectedThread?.needs_approval);
  const replyingToHelp = !!props.selectedThread?.autopilot_waiting && !props.isRunning && !props.isWaiting && !blocked;
  const busyChat = !edit && !isAppOnlyCommand && localChat &&
    (props.isRunning || props.isWaiting || blocked || replyingToHelp || !!queue?.items.length);
  // The next message answers the current request, even with Queue enabled.
  const queueing = busyChat && !!queue?.enabled && !replyingToHelp;
  const [chooseDelivery, setChooseDelivery] = useState(false);
  useEffect(() => setChooseDelivery(false), [props.turn, queue?.enabled]);
  const enqueue = () => {
    setChooseDelivery(false);
    drafts.submit(threadId, false, props.onQueue);
  };
  const submit = (alternate = false) => {
    if (!canSend || props.submitting) return;
    if (busyChat && queueing !== alternate) return enqueue();
    if (busyChat && props.isRunning) {
      // Alt+Enter can request live delivery with Queue on. Keep the choice
      // visible if the provider rejects that attempt asynchronously.
      setChooseDelivery(true);
      if (!props.canSteer) return;
    }
    drafts.submit(threadId, isAppOnlyCommand, props.onSend);
  };
  const reposLabel =
    selectedRepos.length === 0
      ? t("Folder")
      : selectedRepos.length === 1
        ? selectedRepos[0].name
        : t("{0} folders", selectedRepos.length);
  const reposTitle = reposState !== "ready" ? (reposState === "loading" ? t("Loading folders") : t("Folders unavailable")) : selectedRepos.length
    ? t("Working folders: {0}", selectedRepos.map((repo) => repo.name).join(", "))
    : t("Choose working folders for this chat");
  const perm = permissionDisplay(props.permission);
  const budgetLabel = taskBudgetComposerLabel(props.taskBudget);
  const optionsActive =
    sandboxOn ||
    localOn ||
    !!props.model.trim() ||
    (!!props.reasoning && props.reasoning !== "medium");
  const localBaseUrl =
    props.localBaseUrl.trim() ||
    defaultLocalBaseUrl(props.localProvider || "ollama");

  return (
    <footer className="composer">
      {localChat && <QueueTray {...queueProps} running={props.isRunning} waiting={props.isWaiting}
        blocked={blocked || replyingToHelp} canSteer={props.canSteer} turn={props.turn} />}
      {busyChat && props.isRunning && !props.canSteer && (chooseDelivery || !queueing) && canSend &&
        <div className="queue-choice" role="status">{t("Live input unavailable")}
          <button type="button" onClick={enqueue}>{t("Queue")}</button>
          <button type="button" disabled={!props.turn} onClick={() => drafts.submit(threadId, false, props.onInterrupt)}>{t("Stop and send")}</button>
        </div>}
      {failed.length > 0 && !edit && (
        <div className="recovery-banner" role="status">
          {failed.length === 1 ? t("Your previous message could not be sent.") : t("{0} messages could not be sent.", failed.length)}
          <button type="button" className="secondary-btn" disabled={reading || readOnly} onClick={restore}>{t("Restore message")}</button>
          <button type="button" className="text-btn" onClick={() => drafts.dismiss(threadId)}>{t("Dismiss")}</button>
        </div>
      )}
      <div className="composer-box">
        {slashState && slashMatches.length > 0 && (
          <div className="slash-menu" role="listbox">
            {slashMatches.map((command) => (
              <button
                key={command.name}
                type="button"
                className="slash-item"
                role="option"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  const nextDraft = applySlashCompletion(
                    draft,
                    slashState,
                    command,
                  );
                  setDraft(nextDraft);
                  requestAnimationFrame(() => {
                    const el = textareaRef.current;
                    el?.focus();
                    if (el) {
                      const nextCursor = slashCompletionCursor(
                        slashState,
                        command,
                      );
                      el.setSelectionRange(nextCursor, nextCursor);
                      setSelectionStart(nextCursor);
                      autoGrow(el);
                    }
                  });
                }}
              >
                <span>/{command.name}</span>
                <small>
                  {commandScopeLabel(command) && (
                    <em>{commandScopeLabel(command)}</em>
                  )}
                  {t(command.description)}
                </small>
              </button>
            ))}
          </div>
        )}
        {edit && <div className="attachment-strip">{t("Editing message, later replies will be replaced")}<button type="button" disabled={reading || props.submitting} onClick={() => drafts.finishEdit(threadId)}>{t("Cancel")}</button></div>}
        <input type="file" multiple hidden ref={picker} onChange={e => { void addFiles(Array.from(e.target.files || [])); e.target.value = ''; }} />
        {(attachments.length > 0 || reading) && <div className="attachment-strip">
          {attachments.map(a => <span className="attachment-chip" key={a.id}>
            {a.mime.startsWith('image/') && <img src={`data:${a.mime};base64,${a.data}`} alt="" />}
            <span title={a.name}>{a.name}</span><button type="button" disabled={readOnly} aria-label={t("Remove {0}", a.name)} onClick={() => drafts.removeFile(threadId, a.id)}>×</button>
          </span>)}
          {reading && <span>{t("Reading files…")}</span>}
        </div>}
        <textarea
          onPaste={e => { const files = Array.from(e.clipboardData.files); if (files.length) { e.preventDefault(); void addFiles(files); } }}
          onDragOver={e => { if (e.dataTransfer.types.includes("Files")) e.preventDefault(); }}
          onDrop={e => { if (e.dataTransfer.files.length) { e.preventDefault(); void addFiles(Array.from(e.dataTransfer.files)); } }}
          ref={textareaRef}
          readOnly={readOnly}
          value={draft}
          placeholder={
            replyingToHelp && !edit ? t("Reply to your model · Enter to send now")
              : queueing ? t("Queue a task for later · Alt+Enter to send now") : props.canSteer ? t("Steer the current response") : props.isRunning ? t("Ask for follow-up changes") : t("Ask anything")
          }
          rows={1}
          onChange={(event) => {
            setDraft(event.target.value);
            setSelectionStart(event.target.selectionStart);
          }}
          onClick={(event) =>
            setSelectionStart(event.currentTarget.selectionStart)
          }
          onKeyUp={(event) =>
            setSelectionStart(event.currentTarget.selectionStart)
          }
          onInput={(event) => autoGrow(event.currentTarget)}
          onKeyDown={(event) => {
            recallPrompt(event, drafts, threadId, props.snapshot);
            // Enter sends; Shift+Enter (or ⌘/Ctrl+Enter) inserts a newline.
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.metaKey &&
              !event.ctrlKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              submit(event.altKey);
            }
            if (event.key === "Tab" && slashState && slashMatches[0]) {
              event.preventDefault();
              setDraft(
                applySlashCompletion(draft, slashState, slashMatches[0]),
              );
              requestAnimationFrame(() => {
                const el = textareaRef.current;
                if (!el) return;
                const nextCursor = slashCompletionCursor(
                  slashState,
                  slashMatches[0],
                );
                el.setSelectionRange(nextCursor, nextCursor);
                setSelectionStart(nextCursor);
                autoGrow(el);
              });
            }
          }}
        />

        <div className="toolbar">
          <div className="toolbar-chips">
            {props.route.ready && props.agent !== "model_api" && <button type="button" className="chip-btn attach-trigger" aria-label={t("Attach files")} title={t("Attach images, PDFs, or files")} disabled={reading || props.submitting} onClick={() => picker.current?.click()}><Icon name="plus" /></button>}
            <button type="button" className="chip-btn repository-trigger" title={reposTitle} aria-label={selectedRepos.length > 1 ? t("Choose working folders") : t("Select Working Folder")} aria-haspopup="dialog" aria-expanded={reposOpen} onClick={() => setReposOpen(true)}><Icon name="folder" /><span className="repository-name">{reposLabel}</span><span className="repository-short">{t("Folder")}</span><Icon name="caret" /></button>
            {reposOpen && <RepositoryPicker key={threadId ?? "draft"} repos={repos} selected={props.repoIds}
              hidden={props.snapshot?.hiddenRepoIds ?? []} pinned={props.snapshot?.pinnedRepoIds ?? []}
              state={reposState} locked={props.reposLocked}
              shared={sharedRepoMember} onSelect={props.setRepoIds} onClose={() => setReposOpen(false)} />}

            <AccountSwitcher snapshot={props.snapshot} route={props.route} onNotice={props.onNotice}
              currentAccountId={props.selectedThread?.provider_account_id} currentModel={props.model}
              rotate={props.rotateAccounts} strategy={props.rotationStrategy} weeklyBudget={props.taskBudget.mode === "weekly_percent"}
              busy={props.submitting} onRotate={props.setRotation} onGroups={props.onGroups} onManage={props.onOpenSettings} onPickAgent={props.setAgent} />
            {props.route.ready && props.agent === props.route.agent && (props.agent === "model_api"
              ? props.route.account && <span className="fixed-model" title={props.route.account.detail ?? ""}>{fixedModel(props.route.account)}</span>
              : <ModelControls key={props.agent} agent={props.agent} snapshot={props.snapshot} model={props.model} reasoning={props.reasoning}
                options={modelOptions(props.agent, props.snapshot, null, props.model)} onModel={props.setModel} onReasoning={props.setReasoning}
                onNotice={props.onNotice} />)}

            {props.snapshot?.collaboration.connected && (
              <Dropdown
                ariaLabel="Execution device"
                title={
                  props.activeCollaborationAssignment
                    ? t("Running on {0}", props.activeCollaborationAssignment.device_name)
                    : t("Choose where this agent runs")
                }
                className="chip-btn device-chip"
                icon={<Icon name="devices" />}
                value={props.executionDeviceId ?? "local"}
                placement="above"
                fullWidth
                disabled={!!props.activeCollaborationAssignment}
                onChange={(value) =>
                  props.setExecutionDeviceId(value === "local" ? null : value)
                }
                options={executionTargets}
              />
            )}

            <Popover
              open={permOpen}
              setOpen={setPermOpen}
              placement="above"
              fullWidth
              trigger={({ toggle, ref }) => (
                <button
                  ref={ref as (el: HTMLButtonElement | null) => void}
                  type="button"
                  className={`permission-chip${props.permission === "autonomous" ? " danger" : ""}`}
                  disabled={!!props.applyingPermission || !props.snapshot?.trusted}
                  aria-busy={!!props.applyingPermission}
                  title={props.applyingPermission ? t("Applying {0}…", permissionComposerLabel(props.applyingPermission)) : t("Permission: {0}", t(perm.label))}
                  aria-label={t("Permission mode: {0}", t(perm.label))}
                  onClick={toggle}
                >
                  {props.applyingPermission ? <><Spinner /><span role="status">{t("Applying…")}</span></> :
                    <><Icon name={perm.icon} /><span>{permissionComposerLabel(props.permission)}</span></>}
                </button>
              )}
            >
              <div className="menu" role="listbox">
                <div className="menu-head">{t("Permission")}</div>
                {(props.isRunning || props.selectedThread?.status === "awaiting_approval") && localChat &&
                  <div className="permission-note">{t("Changing access interrupts the current step. The task resumes automatically in this chat.")}</div>}
                {PERMISSIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={option.value === props.permission}
                    className={
                      option.value === props.permission
                        ? "menu-item selected"
                        : "menu-item"
                    }
                    onClick={() => {
                      props.setPermission(option.value);
                      setPermOpen(false);
                    }}
                  >
                    <Icon name={option.icon} />
                    <span>{t(option.label)}</span>
                    {option.value === props.permission && <Icon name="check" />}
                  </button>
                ))}
              </div>
            </Popover>

            <Popover
              open={budgetOpen}
              setOpen={setBudgetOpen}
              placement="above"
              fullWidth
              trigger={({ toggle, ref }) => (
                <button
                  ref={ref as (el: HTMLButtonElement | null) => void}
                  type="button"
                  className={`budget-trigger${props.taskBudget.mode !== "unlimited" ? " active" : ""}`}
                  title={t("Session budget: {0}", budgetLabel)}
                  aria-label={t("Session budget: {0}", budgetLabel)}
                  onClick={toggle}
                >
                  <Icon name="gauge" />
                  {props.taskBudget.mode !== "unlimited" && <span>{budgetLabel}</span>}
                </button>
              )}
            >
              <BudgetMenu
                budget={props.taskBudget}
                agent={props.agent}
                usage={props.route.account ? props.route.account.usage ?? null : currentUsage(props.snapshot, props.agent)}
                backend={props.backend}
                localOn={localOn}
                authenticated={
                  props.route.ready
                }
                isRunning={props.isRunning}
                customValue={customBudget}
                setCustomValue={setCustomBudget}
                onSelect={(next, close = true) => {
                  if (
                    props.isRunning &&
                    JSON.stringify(next) !== JSON.stringify(props.taskBudget)
                  ) {
                    props.onNotice(
                      t("Stop the session before changing its budget. Increase the cap or turn budgeting off while paused."),
                    );
                    return;
                  }
                  props.setTaskBudget(next);
                  setBudgetOpen(!close);
                }}
                onNotice={props.onNotice}
              />
            </Popover>

            {(LOCAL_MODELS_ENABLED || DOCKER_SANDBOX_ENABLED) && <Popover
              open={optionsOpen}
              setOpen={(open) => {
                setOptionsOpen(open);
                if (!open) setModelOpen(false);
              }}
              align="right"
              placement="above"
              fullWidth
              trigger={({ toggle, ref }) => (
                <button
                  ref={ref as (el: HTMLButtonElement | null) => void}
                  type="button"
                  className={`composer-icon-btn${optionsActive ? " active" : ""}`}
                  title={t("Model and reasoning")}
                  aria-label={t("Run options")}
                  onClick={toggle}
                >
                  <Icon name="sliders" />
                </button>
              )}
            >
              <div className="menu options-menu">
                {modelOpen ? (
                  <ModelBrowser
                    agent={props.agent}
                    snapshot={props.snapshot}
                    localProvider={props.localProvider || null}
                    value={props.model}
                    onBack={() => setModelOpen(false)}
                    onSelect={(nextModel) => {
                      props.setModel(nextModel);
                      props.setReasoning(
                        reasoningAfterModelChange(
                          props.agent,
                          props.snapshot,
                          nextModel,
                          props.reasoning,
                        ),
                      );
                      setModelOpen(false);
                    }}
                  />
                ) : (
                  <>
                    <div className="menu-head">{t("Run options")}</div>
                    <ModelField
                      agent={props.agent}
                      snapshot={props.snapshot}
                      localProvider={props.localProvider || null}
                      value={props.model}
                      onOpen={() => setModelOpen(true)}
                    />
                    <label className="field">
                      <span>{t("Reasoning effort")}</span>
                      <ChoiceSelect label={t("Reasoning effort")} value={props.reasoning} options={reasoningOptions(props.agent, props.snapshot, props.model)} onChange={props.setReasoning} />
                    </label>
                    {DOCKER_SANDBOX_ENABLED && <button
                      type="button"
                      className={`sandbox-row${sandboxOn ? " on" : ""}${sandboxAllowed ? "" : " disabled"}`}
                      disabled={!sandboxAllowed}
                      aria-pressed={sandboxOn}
                      title={
                        sandboxAllowed
                          ? t("Run in an isolated Docker sandbox")
                          : t("Sandbox is available for Codex")
                      }
                      onClick={() =>
                        props.setBackend(sandboxOn ? "host" : "docker_sandbox")
                      }
                    >
                      <Icon name={sandboxOn ? "cube" : "cubeOff"} />
                      <span>{t("Docker sandbox")}</span>
                      <span className="sandbox-state">
                        {sandboxOn ? t("On") : t("Off")}
                      </span>
                    </button>}
                    {LOCAL_MODELS_ENABLED && <button
                      type="button"
                      className={`sandbox-row${localOn ? " on" : ""}${localAllowed ? "" : " disabled"}`}
                      disabled={!localAllowed}
                      aria-pressed={localOn}
                      title={
                        localAllowed
                          ? t("Run Codex against a local Ollama or LM Studio model")
                          : t("Local model runs use Codex")
                      }
                      onClick={() => {
                        if (localOn) {
                          props.setLocalProvider("");
                          props.setLocalBaseUrl("");
                        } else {
                          const provider =
                            props.snapshot?.defaults.local_provider ?? "ollama";
                          props.setLocalProvider(provider);
                          props.setLocalBaseUrl(
                            props.snapshot?.defaults.local_base_url ??
                              defaultLocalBaseUrl(provider),
                          );
                        }
                      }}
                    >
                      <Icon name="terminal" />
                      <span>{t("Local model")}</span>
                      <span className="sandbox-state">
                        {localOn ? labelLocalProvider(props.localProvider) : t("Off")}
                      </span>
                    </button>}
                    {LOCAL_MODELS_ENABLED && localOn && (
                      <>
                        <label className="field">
                          <span>{t("Local provider")}</span>
                          <select
                            value={props.localProvider}
                            onChange={(event) => {
                              const provider = event.target
                                .value as LocalModelProvider;
                              props.setLocalProvider(provider);
                              props.setLocalBaseUrl(defaultLocalBaseUrl(provider));
                            }}
                          >
                            <option value="ollama">Ollama</option>
                            <option value="lm_studio">LM Studio</option>
                          </select>
                        </label>
                        <label className="field">
                          <span>{t("Local endpoint")}</span>
                          <input
                            value={props.localBaseUrl}
                            placeholder={localBaseUrl}
                            onChange={(event) =>
                              props.setLocalBaseUrl(event.target.value)
                            }
                          />
                        </label>
                      </>
                    )}
                    {DOCKER_SANDBOX_ENABLED && sandboxOn && sandbox && !sandbox.authenticated && (
                      <button
                        type="button"
                        className="menu-item"
                        onClick={() => props.onSandboxLogin(false)}
                      >
                        {t("Sign in to Sandbox")}
                      </button>
                    )}
                    {DOCKER_SANDBOX_ENABLED && sandboxOn && sandbox && !sandbox.codex_authenticated && (
                      <button
                        type="button"
                        className="menu-item"
                        onClick={() => props.onSandboxLogin(true)}
                      >
                        {t("Sign in to Codex Sandbox")}
                      </button>
                    )}
                  </>
                )}
              </div>
            </Popover>}
          </div>

          <button
            className={`send-btn${stopMode ? " stop" : ""}`}
            type="button"
            disabled={!stopMode && !canSend}
            title={
              stopMode
                ? props.isRunning ? t("Stop the agent") : t("Stop waiting")
                : sendDisabledReason
                  ? sendDisabledReason
                : props.canDefer && !isAppOnlyCommand
                  ? props.canRotateOnSend
                    ? t("Limit reached. Send to continue on the next available account.")
                    : t("Limit reached. Send to wait for a reset, or choose another account.")
                : queueing
                  ? t("Queue after this task (Enter) · Send now (Alt+Enter)")
                : props.canSteer
                  ? t("Steer (Enter) · Queue for later (Alt+Enter)")
                : busyChat
                  ? t("Send now (Enter) · Queue for later (Alt+Enter)")
                  : t("Send (Enter)")
            }
            aria-label={
              stopMode ? t("Stop") : queueing ? t("Queue message") : props.canSteer ? t("Steer") : t("Send")
            }
            onClick={stopMode ? props.onStop : event => submit(event.altKey)}
          >
            <Icon
              name={stopMode ? "stop" : queueing ? "queue" : "send"}
            />
          </button>
        </div>
      </div>
      {props.snapshot && !props.executionDeviceId && !props.activeCollaborationAssignment && props.backend === "host" &&
        <AutopilotBar key={props.threadId ?? "new"} snapshot={props.snapshot} thread={props.selectedThread}
          queueSwitch={<QueueSwitch {...queueProps} draft={props.queueDraft} setDraft={props.setQueueDraft} available={!!props.snapshot.queueAvailable} />}
          draft={props.pilotDraft} onDraft={props.setPilotDraft} busy={props.submitting}
          onStop={props.onStop} onNotice={props.onNotice} />}
    </footer>
  );
}

function formatUsagePercent(value: number): string {
  return `${value % 1 === 0 ? value.toFixed(0) : value.toFixed(1)}%`;
}

function usageResetLabel(resetAt: string | null): string {
  if (!resetAt) return t("Reset time unavailable");
  const resetMs = Date.parse(resetAt);
  if (!Number.isFinite(resetMs)) return t("Reset time unavailable");
  const minutes = Math.ceil((resetMs - Date.now()) / 60_000);
  if (minutes <= 0) return t("Resetting now");
  if (minutes < 60) return t("Resets in {0}m", minutes);
  const hours = Math.ceil(minutes / 60);
  if (hours < 24) return t("Resets in {0}h", hours);
  return t("Resets in {0}d", Math.ceil(hours / 24));
}

function BudgetMenu(props: {
  budget: TaskBudget;
  agent: AgentKind;
  usage: ProviderUsage | null;
  backend: ExecutionBackend;
  localOn: boolean;
  authenticated: boolean;
  isRunning: boolean;
  customValue: string;
  setCustomValue(value: string): void;
  onSelect(next: TaskBudget, close?: boolean): void;
  onNotice(message: string): void;
}) {
  const hostSupported = props.backend === "host" && !props.localOn;
  const reportedWeekly = props.agent === "codex" ? props.usage?.weekly ?? null : null;
  const weeklyWindow =
    reportedWeekly && Number.isFinite(reportedWeekly.used_percent)
      ? reportedWeekly
      : null;
  const weeklyRemaining = weeklyWindow
    ? Math.max(0, Math.min(100, 100 - weeklyWindow.used_percent))
    : null;
  const weeklySupported =
    hostSupported && props.authenticated && weeklyWindow !== null;
  const selectedTokenBudget =
    props.budget.mode === "tokens" ? props.budget.limit_tokens : null;
  const selectedWeeklyBudget =
    props.budget.mode === "weekly_percent" ? props.budget.limit_percent : null;
  const applyCustom = () => {
    const normalized = props.customValue.replace(/[,\s]/g, "");
    if (!/^\d+$/.test(normalized)) {
      props.onNotice(t("Enter a whole-number budget."));
      return;
    }
    const value = Number(normalized);
    if (props.budget.mode === "weekly_percent") {
      if (value < 1 || value > 100) {
        props.onNotice(t("Weekly budgets must be between 1% and 100%."));
        return;
      }
      props.onSelect({ mode: "weekly_percent", limit_percent: value });
      return;
    }
    if (value < 10_000 || value > 10_000_000) {
      props.onNotice(t("Token budgets must be between 10k and 10m tokens."));
      return;
    }
    props.onSelect({ mode: "tokens", limit_tokens: value });
  };
  return (
    <div className="menu budget-menu" role="listbox" aria-label={t("Session budget")}>
      <div className="menu-head budget-menu-head">
        <span>{t("Session budget")}</span>
        {weeklySupported && weeklyWindow && weeklyRemaining !== null && (
          <span
            className="budget-usage"
            title={usageResetLabel(weeklyWindow.reset_at)}
            aria-label={t("Codex 7-day usage: {0} left", formatUsagePercent(weeklyRemaining))}
          >
            Codex {formatUsagePercent(weeklyRemaining)} {t("left")}
          </span>
        )}
      </div>
      {props.isRunning && (
        <div className="budget-note">{t("Stop the session to adjust its cap.")}</div>
      )}
      <button
        type="button"
        role="option"
        aria-selected={props.budget.mode === "unlimited"}
        className={props.budget.mode === "unlimited" ? "menu-item selected" : "menu-item"}
        onClick={() => props.onSelect({ mode: "unlimited" })}
      >
        <Icon name="gauge" />
        <span>{t("No limit")}</span>
        {props.budget.mode === "unlimited" && <Icon name="check" />}
      </button>
      {hostSupported && (
        <button
          type="button"
          role="option"
          aria-selected={props.budget.mode === "tokens"}
          className={props.budget.mode === "tokens" ? "menu-item selected" : "menu-item"}
          onClick={() => props.onSelect({ mode: "tokens", limit_tokens: 50_000 }, false)}
        >
          <Icon name="clock" />
          <span>{t("Tokens")}</span>
          {props.budget.mode === "tokens" && <Icon name="check" />}
        </button>
      )}
      {props.budget.mode === "tokens" && hostSupported && (
        <div className="budget-presets token-presets">
          {[25_000, 50_000, 100_000].map((value) => (
            <button
              key={value}
              type="button"
              className={
                selectedTokenBudget === value
                  ? "budget-preset selected"
                  : "budget-preset"
              }
              onClick={() => props.onSelect({ mode: "tokens", limit_tokens: value })}
            >
              {taskBudgetComposerLabel({ mode: "tokens", limit_tokens: value })}
            </button>
          ))}
        </div>
      )}
      {weeklySupported && (
        <>
          <button
            type="button"
            role="option"
            aria-selected={props.budget.mode === "weekly_percent"}
            className={
              props.budget.mode === "weekly_percent"
                ? "menu-item selected"
                : "menu-item"
            }
            onClick={() =>
              props.onSelect({ mode: "weekly_percent", limit_percent: 5 }, false)
            }
          >
            <Icon name="gauge" />
            <span>{t("Weekly %")}</span>
            {props.budget.mode === "weekly_percent" && <Icon name="check" />}
          </button>
          {props.budget.mode === "weekly_percent" && (
            <div className="budget-presets">
              {[1, 2, 5, 10].map((value) => (
                <button
                  key={value}
                  type="button"
                  className={
                    selectedWeeklyBudget === value
                      ? "budget-preset selected"
                      : "budget-preset"
                  }
                  onClick={() =>
                    props.onSelect({ mode: "weekly_percent", limit_percent: value })
                  }
                >
                  {value}%
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {props.budget.mode !== "unlimited" && hostSupported && (
        <div className="budget-custom">
          <input
            type="text"
            inputMode="numeric"
            value={props.customValue}
            placeholder={
              props.budget.mode === "tokens"
                ? t("e.g. 50000")
                : t("e.g. 15")
            }
            aria-label={
              props.budget.mode === "tokens"
                ? t("Custom token budget")
                : t("Custom weekly percentage")
            }
            onChange={(event) => props.setCustomValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") applyCustom();
            }}
          />
          {props.budget.mode !== "tokens" && <span className="budget-custom-suffix">%</span>}
          <button
            type="button"
            className="budget-apply"
            onClick={applyCustom}
            aria-label={t("Apply custom budget")}
            title={t("Apply custom budget")}
          >
            <Icon name="check" className="budget-apply-icon" />
          </button>
        </div>
      )}
    </div>
  );
}

type SlashCommand = {
  name: string;
  aliases?: string[];
  scopes?: AgentKind[];
  description: string;
  takesInput?: boolean;
};

type AppCommand = SlashCommand & {
  action:
    | "debug"
    | "diff"
    | "effort"
    | "help"
    | "init"
    | "model"
    | "new"
    | "permissions"
    | "plan"
    | "resume"
    | "review"
    | "run"
    | "security-review"
    | "settings"
    | "simplify"
    | "status"
    | "stop"
    | "verify";
};

type AppCommandResolution =
  | {
      kind: "setting";
      setting: "model" | "permission" | "reasoning";
      argument: string;
    }
  | {
      kind: "run";
      permission?: PermissionPolicy;
      requiresWrite?: boolean;
      message: string;
    }
  | {
      kind: "local";
      action: "diff" | "help" | "new" | "resume" | "settings" | "status" | "stop";
    }
  | { kind: "error"; message: string };

// Infinite AI Workflow owns these commands. They never pass slash text to a headless CLI:
// each one either changes an app run setting or produces a read-only request.
const APP_COMMANDS: AppCommand[] = [
  {
    name: "plan",
    scopes: ["claude_code", "codex"],
    description: "Plan requested work without making changes",
    takesInput: true,
    action: "plan",
  },
  {
    name: "review",
    aliases: ["code-review"],
    scopes: ["claude_code", "codex"],
    description: "Review code or changes without making changes",
    takesInput: true,
    action: "review",
  },
  {
    name: "model",
    scopes: ["claude_code", "codex"],
    description: "Set the model for future runs",
    takesInput: true,
    action: "model",
  },
  {
    name: "permissions",
    aliases: ["permission"],
    scopes: ["claude_code", "codex"],
    description: "Set read-only, write, or full-access mode",
    takesInput: true,
    action: "permissions",
  },
  {
    name: "effort",
    aliases: ["reasoning"],
    scopes: ["claude_code", "codex"],
    description: "Set reasoning effort for future runs",
    takesInput: true,
    action: "effort",
  },
  {
    name: "init",
    scopes: ["claude_code", "codex"],
    description: "Generate provider-native repository guidance",
    takesInput: true,
    action: "init",
  },
  {
    name: "security-review",
    scopes: ["claude_code", "codex"],
    description: "Review pending changes for security risks",
    takesInput: true,
    action: "security-review",
  },
  {
    name: "debug",
    scopes: ["claude_code", "codex"],
    description: "Diagnose and fix a concrete problem",
    takesInput: true,
    action: "debug",
  },
  {
    name: "simplify",
    scopes: ["claude_code", "codex"],
    description: "Simplify changed code and verify the result",
    takesInput: true,
    action: "simplify",
  },
  {
    name: "run",
    scopes: ["claude_code", "codex"],
    description: "Build, launch, and observe the app",
    takesInput: true,
    action: "run",
  },
  {
    name: "verify",
    scopes: ["claude_code", "codex"],
    description: "Verify behavior with builds, tests, and runtime checks",
    takesInput: true,
    action: "verify",
  },
  {
    name: "diff",
    scopes: ["claude_code", "codex"],
    description: "Open Infinite AI Workflow's current changes view",
    action: "diff",
  },
  {
    name: "status",
    scopes: ["claude_code", "codex"],
    description: "Show Infinite AI Workflow's active run configuration",
    action: "status",
  },
  {
    name: "new",
    aliases: ["clear", "reset"],
    scopes: ["claude_code", "codex"],
    description: "Start a fresh Infinite AI Workflow session",
    action: "new",
  },
  {
    name: "resume",
    aliases: ["history"],
    scopes: ["claude_code", "codex"],
    description: "Open Infinite AI Workflow's session history",
    action: "resume",
  },
  {
    name: "stop",
    scopes: ["claude_code", "codex"],
    description: "Stop the active Infinite AI Workflow run",
    action: "stop",
  },
  {
    name: "settings",
    aliases: ["config"],
    scopes: ["claude_code", "codex"],
    description: "Open Infinite AI Workflow settings",
    action: "settings",
  },
  {
    name: "help",
    scopes: ["claude_code", "codex"],
    description: "List commands Infinite AI Workflow can execute",
    action: "help",
  },
];

function availableSlashCommands(agent: AgentKind): AppCommand[] {
  return APP_COMMANDS.filter(
    (command) => !command.scopes || command.scopes.includes(agent),
  );
}

function commandScopeLabel(command: AppCommand): string {
  if (!command.scopes) return "";
  return command.scopes.map(labelAgent).join(" / ");
}

function parseSlashDraft(
  value: string,
  selectionStart = value.length,
): { query: string; start: number; end: number } | null {
  const cursor = Math.max(0, Math.min(selectionStart, value.length));
  const slashStart = value.match(/^\s*/)?.[0].length ?? 0;
  if (value[slashStart] !== "/" || cursor < slashStart) return null;
  const beforeCursor = value.slice(slashStart, cursor);
  if (!/^\/[A-Za-z-_:]*$/.test(beforeCursor)) return null;
  const afterCursor = value.slice(cursor);
  const suffix = afterCursor.match(/^[A-Za-z-_:]*/)?.[0] ?? "";
  const end = cursor + suffix.length;
  const token = value.slice(slashStart + 1, end);
  if (token.includes("\n")) return null;
  return { query: token.toLowerCase(), start: slashStart, end };
}

function matchingSlashCommands(
  query: string,
  agent: AgentKind,
): AppCommand[] {
  return availableSlashCommands(agent).filter((command) =>
    [command.name, ...(command.aliases ?? [])].some((name) =>
      name.startsWith(query),
    ),
  );
}

function applySlashCompletion(
  value: string,
  slashState: { start: number; end: number },
  command: AppCommand,
): string {
  const replacement = `/${command.name}${command.takesInput ? " " : ""}`;
  return `${value.slice(0, slashState.start)}${replacement}${value.slice(slashState.end)}`;
}

function slashCompletionCursor(
  slashState: { start: number },
  command: AppCommand,
): number {
  return slashState.start + command.name.length + 1 + (command.takesInput ? 1 : 0);
}

function resolveAppCommand(
  value: string,
  agent: AgentKind,
): AppCommandResolution | null {
  const match = /^\s*\/([A-Za-z][A-Za-z-]*)(?:\s+([\s\S]*))?$/.exec(value);
  if (!match) return null;
  const [, rawName, argument = ""] = match;
  const name = rawName.toLowerCase();
  const command = availableSlashCommands(agent).find((candidate) =>
    [candidate.name, ...(candidate.aliases ?? [])].includes(name),
  );
  // Anything Infinite AI Workflow does not own is ordinary provider input. This keeps
  // provider/plugin slash commands available without duplicating their catalog.
  if (!command) return null;

  switch (command.action) {
    case "model":
      return { kind: "setting", setting: "model", argument };
    case "permissions":
      return { kind: "setting", setting: "permission", argument };
    case "effort":
      return { kind: "setting", setting: "reasoning", argument };
    case "plan":
      return {
        kind: "run",
        permission: "read_only",
        message: planPrompt(argument),
      };
    case "review":
      return {
        kind: "run",
        permission: "read_only",
        message: reviewPrompt(argument),
      };
    case "security-review":
      return {
        kind: "run",
        permission: "read_only",
        message: securityReviewPrompt(argument),
      };
    case "init":
      return {
        kind: "run",
        requiresWrite: true,
        message: initPrompt(agent, argument),
      };
    case "debug":
      if (!argument.trim()) {
        return { kind: "error", message: t("Usage: /debug <problem>.") };
      }
      return {
        kind: "run",
        requiresWrite: true,
        message: debugPrompt(argument),
      };
    case "simplify":
      return {
        kind: "run",
        requiresWrite: true,
        message: simplifyPrompt(argument),
      };
    case "run":
      return {
        kind: "run",
        requiresWrite: true,
        message: runPrompt(argument),
      };
    case "verify":
      return {
        kind: "run",
        requiresWrite: true,
        message: verifyPrompt(argument),
      };
    case "diff":
    case "help":
    case "new":
    case "resume":
    case "settings":
    case "status":
    case "stop":
      return { kind: "local", action: command.action };
  }
}

function permissionFromCommand(value: string): PermissionPolicy | null {
  switch (value.trim().toLowerCase().replace(/[\s_]+/g, "-")) {
    case "read":
    case "read-only":
    case "plan":
      return "read_only";
    case "write":
    case "edit":
    case "workspace-write":
      return "workspace_write";
    case "autonomous":
    case "full-access":
      return "autonomous";
    default:
      return null;
  }
}

function planPrompt(request: string): string {
  const requestedWork =
    request.trim() ||
    "Plan the next appropriate work for the current task and repository state.";
  return `Create an implementation plan for the request below. Inspect the repository as needed, but do not modify files, write files, or perform external actions. If an implementation choice would materially change scope or behavior, ask the user a structured question with concise options before finalizing the plan. Return the scope, affected files, ordered implementation steps, verification plan, and risks or assumptions.\n\nRequest:\n${requestedWork}`;
}

function reviewPrompt(scope: string): string {
  const requestedScope = scope.trim() || "Review the current working tree and recent changes.";
  return `Perform a read-only code review for the scope below. Inspect the relevant repository files and changes, but do not modify files or perform external actions. Report only actionable findings, ordered by severity, with file and line references where possible. If there are no findings, say so plainly.\n\nScope:\n${requestedScope}`;
}

function securityReviewPrompt(scope: string): string {
  const requestedScope =
    scope.trim() || "Review the current working tree and pending changes.";
  return `Perform a read-only security review for the scope below. Inspect the relevant code and diff without modifying files. Focus on exploitable issues such as injection, broken authorization, secret exposure, unsafe deserialization, path traversal, insecure defaults, and data leakage. Report actionable findings ordered by severity with file and line references, impact, and a concise remediation. If there are no findings, say so plainly.\n\nScope:\n${requestedScope}`;
}

function initPrompt(agent: AgentKind, scope: string): string {
  const guidanceFile = agent === "claude_code" ? "CLAUDE.md" : "AGENTS.md";
  const requestedScope = scope.trim() || "the current repository";
  return `Initialize durable agent guidance for ${requestedScope}. Inspect the repository, its existing documentation, package scripts, build files, and tests. Create or update ${guidanceFile} with concise, accurate instructions covering architecture, conventions, common commands, verification steps, and important constraints. Preserve useful existing guidance and do not invent commands you have not verified.`;
}

function debugPrompt(problem: string): string {
  return `Diagnose and fix the concrete problem below. Reproduce it when practical, trace it to its root cause, make the smallest correct change, and run focused verification that demonstrates the fix. Preserve unrelated behavior and report the cause, changes, and evidence.\n\nProblem:\n${problem.trim()}`;
}

function simplifyPrompt(scope: string): string {
  const requestedScope = scope.trim() || "the current working tree changes";
  return `Simplify ${requestedScope} without changing observable behavior. Inspect the surrounding code, remove unnecessary complexity and duplication, reuse established helpers, keep the change narrowly scoped, and run focused tests or builds that verify behavior is preserved.`;
}

function runPrompt(scope: string): string {
  const requestedScope = scope.trim() || "the project's primary application";
  return `Build and launch ${requestedScope}, then exercise the relevant behavior in the running application. Resolve setup or runtime issues that block a meaningful check when they are within the repository, avoid unrelated changes, and report the exact commands, observed behavior, and any remaining limitation.`;
}

function verifyPrompt(scope: string): string {
  const requestedScope = scope.trim() || "the current working tree changes";
  return `Verify ${requestedScope} end to end. Determine the relevant build, test, lint, type-check, and runtime checks from repository guidance and package configuration; run the focused checks that materially prove the behavior; fix in-scope failures; and report concrete results rather than assumptions.`;
}

export function onlineCollaborationDevices(snapshot: WorkbenchSnapshot): CollaborationDevice[] {
  const serverTime = Date.parse(snapshot.collaboration.server_time);
  const now = Number.isFinite(serverTime) ? serverTime : Date.now();
  return snapshot.collaboration.devices.filter(
    (device) =>
      !device.revoked_at &&
      now - Date.parse(device.last_seen_at) <= 45_000,
  );
}

export function collaborationExecutionTargets(
  snapshot: WorkbenchSnapshot | null,
  agent: AgentKind,
  active: CollaborationAssignment | null,
): { value: string; label: string }[] {
  if (!snapshot?.collaboration.connected) {
    return [{ value: "local", label: "This device" }];
  }
  const collaboration = snapshot.collaboration;
  const options: { value: string; label: string }[] = [];
  if (collaboration.role !== "member") {
    options.push({ value: "local", label: "This device" });
  }
  const online = new Set(onlineCollaborationDevices(snapshot).map((device) => device.id));
  for (const device of collaboration.devices) {
    if (device.revoked_at) continue;
    if (device.id === collaboration.device_id && collaboration.role !== "member") continue;
    if (!online.has(device.id) && device.id !== active?.device_id) continue;
    const ready = device.capabilities.some(
      (capability) =>
        capability.agent === agent &&
        capability.installed &&
        capability.authenticated,
    );
    if (!ready && device.id !== collaboration.device_id && device.id !== active?.device_id) {
      continue;
    }
    const suffix = device.id === collaboration.device_id ? " (this device)" : "";
    options.push({
      value: device.id,
      label: ready
        ? `${device.name}${suffix}`
        : `${device.name}${suffix}, ${labelAgent(agent)} not ready`,
    });
  }
  if (active && !options.some((option) => option.value === active.device_id)) {
    options.push({ value: active.device_id, label: active.device_name });
  }
  return options;
}

export type CollaborationAssignmentIssue = {
  kind: "missing_repo" | "ambiguous_repo" | "connection" | "agent" | "changes" | "unknown";
  title: string;
  message: string;
  missingRepos: string[];
};

export function collaborationAssignmentIssue(
  assignment: CollaborationAssignment,
): CollaborationAssignmentIssue {
  const error = assignment.error?.trim() ?? "";
  const missingMatch =
    error.match(/repository mapping failed.*?missing:\s*([^.]+)\./i) ??
    error.match(/connect matching local repositories.*?:\s*(.+)$/i);
  if (missingMatch) {
    const missingRepos = missingMatch[1]
      .split(",")
      .map((repo) => repo.trim())
      .filter(Boolean);
    return {
      kind: "missing_repo",
      title: "Repository clone needed",
      message: `Open a matching clone on ${assignment.device_name}, then retry this work.`,
      missingRepos,
    };
  }
  const ambiguousMatch = error.match(/multiple open clones match:\s*([^.]+)\./i);
  if (ambiguousMatch) {
    return {
      kind: "ambiguous_repo",
      title: "More than one clone matches",
      message: `On ${assignment.device_name}, keep only the intended clone open in this VS Code workspace, then retry.`,
      missingRepos: ambiguousMatch[1].split(",").map((repo) => repo.trim()).filter(Boolean),
    };
  }
  if (assignment.status === "lease_expired" || /lease|offline|disconnected/i.test(error)) {
    return {
      kind: "connection",
      title: "Device connection was lost",
      message: `No late changes were accepted. Bring ${assignment.device_name} online and retry.`,
      missingRepos: [],
    };
  }
  if (/not ready|not installed|sign.?in|authenticated|local worker ended/i.test(error)) {
    return {
      kind: "agent",
      title: `${labelAgent(assignment.agent)} stopped`,
      message: `Check ${labelAgent(assignment.agent)} on ${assignment.device_name}, then retry.`,
      missingRepos: [],
    };
  }
  if (/patch|changes|miB|worktree|git/i.test(error)) {
    return {
      kind: "changes",
      title: "Changes could not be returned",
      message: "Review the technical details, reduce or fix the repository change, then retry.",
      missingRepos: [],
    };
  }
  return {
    kind: "unknown",
    title: "Device work stopped",
    message: `Check the details from ${assignment.device_name}, then retry when the issue is resolved.`,
    missingRepos: [],
  };
}

export function unresolvedCollaborationIssues(
  assignments: CollaborationAssignment[],
): CollaborationAssignment[] {
  return assignments
    .filter((assignment) =>
      assignment.status === "failed" || assignment.status === "lease_expired",
    )
    .filter(
      (assignment) =>
        !assignments.some(
          (newer) =>
            newer.thread_id === assignment.thread_id &&
            newer.device_id === assignment.device_id &&
            Date.parse(newer.created_at) > Date.parse(assignment.created_at),
        ),
    )
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .slice(0, 5);
}

const PERMISSIONS: {
  value: PermissionPolicy;
  label: string;
  icon: "eye" | "shield" | "bolt";
}[] = [
  { value: "read_only", label: "Read only", icon: "eye" },
  { value: "workspace_write", label: "Workspace", icon: "shield" },
  { value: "autonomous", label: "Full access", icon: "bolt" },
];

function permissionDisplay(permission: string) {
  // The daemon can also return "ask" for a chat created outside this picker.
  return PERMISSIONS.find(option => option.value === permission) ??
    { label: permission === "ask" ? "Ask me" : "Unknown", icon: "shield" as const };
}

function permissionComposerLabel(permission: PermissionPolicy): string {
  return t(permissionDisplay(permission).label);
}

function taskBudgetComposerLabel(budget: TaskBudget): string {
  if (budget.mode === "unlimited") return t("No limit");
  if (budget.mode === "weekly_percent") return `${budget.limit_percent}%`;
  if (budget.limit_tokens >= 1_000_000) {
    return t("{0}m", Math.round(budget.limit_tokens / 1_000_000));
  }
  return t("{0}k", Math.round(budget.limit_tokens / 1_000));
}

function ChangesView(props: {
  threadId: string;
  diff: NonNullable<WorkbenchSnapshot["details"]>["diff"];
  diffState: NonNullable<WorkbenchSnapshot["details"]>["diffState"];
  repos: NonNullable<WorkbenchSnapshot["details"]>["repos"];
  connectedRepos: WorkbenchSnapshot["repos"];
  applyResult: NonNullable<WorkbenchSnapshot["details"]>["applyResult"] | null;
  openSignal: number;
  onLoadDiff(threadId: string): void;
  onApply(threadId: string): void;
  onOpenPath(path: string): void;
}) {
  const [open, setOpen] = useState(false);
  const diffFiles =
    props.diff?.repos.flatMap((repo) =>
      repo.files.map((file) => ({ ...file, repo: repo.repo_name })),
    ) ?? [];
  const hasWorktree = props.repos.some((repo) => !!repo.worktree_path);
  const plainFolder = props.repos.length === 1 && hasWorktree && !props.repos[0].base_ref;
  const hasManagedWorktree = props.repos.some((repo) => isManagedThreadWorkspace(repo, props.connectedRepos));
  useSheetAccessibility(open && hasWorktree);
  useEffect(() => {
    if (!open || !hasWorktree || plainFolder) return;
    vscode.postMessage({ type: "reviewVisibility", threadId: props.threadId, visible: true });
    return () => vscode.postMessage({ type: "reviewVisibility", threadId: props.threadId, visible: false });
  }, [open, hasWorktree, plainFolder, props.threadId]);
  useEffect(() => {
    if (props.openSignal > 0) setOpen(true);
  }, [props.openSignal]);
  if (!hasWorktree || !open) return null;
  const loading = !plainFolder && props.diffState === "loading";
  const loaded = !plainFolder && props.diffState === "ready";
  const blockers = props.applyResult?.blockers ?? [];
  const additions = diffFiles.reduce((sum, file) => sum + file.additions, 0);
  const deletions = diffFiles.reduce((sum, file) => sum + file.deletions, 0);
  const summary = loaded
    ? t("Files changed: {0}", diffFiles.length)
    : loading
      ? t("Loading changes")
      : t("Changes");

  return (
    <div
      className="sheet-backdrop changes-backdrop"
      role="presentation"
      onMouseDown={() => setOpen(false)}
    >
      <section
        className={plainFolder ? "sheet changes-sheet folder-info" : "sheet changes-sheet"}
        role="dialog"
        aria-modal="true"
        aria-label={t("Review changes")}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header>
          <div className="changes-heading">
            <strong>{plainFolder ? t("Working folder") : summary}</strong>
            {loaded && diffFiles.length > 0 && (
              <span className="changes-stats">
                <span className="diff-add">+{additions}</span>
                <span className="diff-del">-{deletions}</span>
              </span>
            )}
          </div>
          <IconButton title={t("Close")} onClick={() => setOpen(false)}>
            <Icon name="close" />
          </IconButton>
        </header>

        <div className="sheet-body changes-body">
          {plainFolder ? (
            <div className="menu-empty">{t("Git diff is available for repositories with at least one commit.")}</div>
          ) : <>
            <div className="changes-scope">{hasManagedWorktree ? t("Task changes") : t("Uncommitted changes")}</div>
            <div className="changes-actions">
              <button
                type="button"
                className="secondary-btn"
                disabled={loading}
                onClick={() => props.onLoadDiff(props.threadId)}
              >
                <Icon name="refresh" />
                <span>{loaded ? t("Refresh diff") : t("Load diff")}</span>
              </button>
              {hasManagedWorktree && (
                <button
                  type="button"
                  className="primary-btn"
                  disabled={!loaded || diffFiles.length === 0}
                  onClick={() => props.onApply(props.threadId)}
                >
                  <Icon name="check" />
                  <span>{t("Apply changes")}</span>
                </button>
              )}
            </div>
          </>}
          {props.repos.map((repo) => (
            <div key={repo.repo_id} className="detail-row">
              <Icon name={plainFolder ? "folder" : "repo"} />
              <span className="detail-name">{repo.repo_name}</span>
              {!plainFolder && <small>{repo.branch ?? repo.workspace_backend}</small>}
              {repo.worktree_path && (
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => props.onOpenPath(repo.worktree_path!)}
                >
                  {isManagedThreadWorkspace(repo, props.connectedRepos) ? t("Open worktree") : t("Open folder")}
                </button>
              )}
            </div>
          ))}

          {loading && <ResourceState state="loading" label={t("changes")} />}
          {!plainFolder && props.diffState === "error" && (
            <div className="menu-empty">{t("Could not load the diff.")}</div>
          )}
          {loaded && diffFiles.length === 0 && (
            <div className="menu-empty">{hasManagedWorktree ? t("No task changes to apply.") : t("No uncommitted changes.")}</div>
          )}
          {loaded && props.diff && diffFiles.length > 0 && <ChangeLog diff={props.diff} />}

          {props.applyResult && (
            <div
              className={
                props.applyResult.applied
                  ? "apply-result ok"
                  : "apply-result blocked"
              }
            >
              <strong>
                {props.applyResult.applied
                  ? t("Applied to visible repo")
                  : t("Apply blocked")}
              </strong>
              {blockers.length > 0 &&
                blockers.map((blocker) => <span key={blocker}>{blocker}</span>)}
              {props.applyResult.repos.map((repo) => (
                <span key={repo.repo_id}>
                  {repo.repo_name}:{" "}
                  {repo.applied ? "applied" : (repo.blocker ?? t("no changes"))}
                </span>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function isManagedThreadWorkspace(
  repo: NonNullable<WorkbenchSnapshot["details"]>["repos"][number],
  connectedRepos: WorkbenchSnapshot["repos"],
): boolean {
  const original = connectedRepos.find((item) => item.id === repo.repo_id)?.local_path;
  const normalized = (value: string) => value.replace(/\\/g, "/").replace(/\/$/, "").toLowerCase();
  if (original && repo.worktree_path) return normalized(original) !== normalized(repo.worktree_path);
  return Boolean(repo.worktree_path && repo.branch?.startsWith("am/thread-"));
}

function CollaborationSheet(props: {
  snapshot: WorkbenchSnapshot;
  invite: string | null;
  onClose(): void;
  onHost(): void;
  onJoin(invite: string): void;
  onCopyInvite(): void;
  onLeave(): void;
  onRevoke(deviceId: string): void;
  onCancelAssignment(assignmentId: string): void;
  onRetryAssignment(assignmentId: string): void;
  onDismissIssue(assignmentId: string): void;
  onAddRepoAndRetry(assignmentId: string): void;
  onApplyChange(changeSetId: string, overwrite?: boolean): void;
  onRejectChange(changeSetId: string): void;
}) {
  const [joinInvite, setJoinInvite] = useState("");
  const collaboration = props.snapshot.collaboration;
  const onlineIds = new Set(
    onlineCollaborationDevices(props.snapshot).map((device) => device.id),
  );
  const devices = collaboration.devices.filter((device) => !device.revoked_at);
  const activeAssignments = collaboration.assignments.filter((assignment) =>
    ["queued", "running", "review"].includes(assignment.status),
  );
  const recentIssues = unresolvedCollaborationIssues(collaboration.assignments);
  const unresolvedChanges = collaboration.change_sets.filter((change) =>
    change.status === "pending" || change.status === "conflict",
  );
  const threadNames = new Map(
    props.snapshot.threads.map((thread) => [thread.id, thread.title]),
  );

  return (
    <div className="sheet-backdrop" onMouseDown={props.onClose}>
      <section
        className="sheet collaboration-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Shared workspace devices"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header>
          <div className="collaboration-heading">
            <strong>Shared workspace</strong>
            <small>
              {collaboration.connected
                ? `${collaboration.role === "host" ? "Hosting" : "Connected to"} ${collaboration.host_name ?? "Infinite AI Workflow"}`
                : "Run your agents together across devices"}
            </small>
          </div>
          <IconButton title="Close" onClick={props.onClose}>
            <Icon name="close" />
          </IconButton>
        </header>

        <div className="sheet-body collaboration-body">
          {props.snapshot.error && (
            <div className="collaboration-inline-error" role="alert">
              <Icon name="alert" />
              <span>
                <strong>Could not complete that action</strong>
                <small>{props.snapshot.error}</small>
              </span>
            </div>
          )}
          {!collaboration.connected ? (
            <div className="collaboration-onboarding">
              <div className="collaboration-hero">
                <strong>Coordinate agents on different devices</strong>
                <p>
                  Pair over your local network. Prompts and progress stay synchronized between agents on different devices.
                </p>
              </div>
              <button type="button" className="collaboration-choice" onClick={props.onHost}>
                <span className="choice-icon"><Icon name="lock" /></span>
                <span>
                  <strong>Share from this device</strong>
                  <small>Creates an encrypted, 15-minute invite and copies it.</small>
                </span>
                <Icon name="plus" />
              </button>
              <div className="collaboration-join">
                <label htmlFor="collaboration-invite">Join with an invite</label>
                <div>
                  <input
                    id="collaboration-invite"
                    value={joinInvite}
                    placeholder="Paste octoai-infinite://join/…"
                    onChange={(event) => setJoinInvite(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && joinInvite.trim()) {
                        props.onJoin(joinInvite.trim());
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="primary-btn"
                    disabled={!joinInvite.trim()}
                    onClick={() => props.onJoin(joinInvite.trim())}
                  >
                    Join
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="collaboration-secure-bar">
                <span><Icon name="lock" /> End-to-end encrypted on your LAN</span>
                <span>{onlineIds.size} online</span>
              </div>

              {collaboration.role === "host" && (
                <div className="invite-panel">
                  <div>
                    <strong>Add another device</strong>
                    <small>
                      Open Infinite AI Workflow there and paste the invite. No account matching required.
                    </small>
                  </div>
                  <button type="button" className="primary-btn" onClick={props.onCopyInvite}>
                    <Icon name="paperclip" />
                    {props.invite ? "Copy new invite" : "Copy invite"}
                  </button>
                </div>
              )}

              <section className="collaboration-section">
                <div className="collaboration-section-title">
                  <strong>Devices</strong>
                  <span>{devices.length}</span>
                </div>
                <div className="device-list">
                  {devices.map((device) => {
                    const online = onlineIds.has(device.id);
                    return (
                      <article className="device-card" key={device.id}>
                        <span className={`presence-dot${online ? " online" : ""}`} />
                        <div className="device-main">
                          <strong>
                            {device.name}
                            {device.id === collaboration.device_id && <em>This device</em>}
                          </strong>
                          <small>
                            {online ? "Online" : relativeDeviceSeen(device.last_seen_at)}, {device.platform}
                          </small>
                          <div className="agent-badges">
                            {device.capabilities.map((capability) => (
                              <span
                                key={capability.agent}
                                className={
                                  capability.installed && capability.authenticated
                                    ? "ready"
                                    : "not-ready"
                                }
                              >
                                <AgentMark agent={capability.agent} />
                                {labelAgent(capability.agent)}
                                {capability.installed && capability.authenticated ? " ready" : " unavailable"}
                              </span>
                            ))}
                          </div>
                        </div>
                        {collaboration.role === "host" && device.id !== collaboration.device_id && (
                          <button
                            type="button"
                            className="device-remove"
                            title={`Remove ${device.name}`}
                            onClick={() => props.onRevoke(device.id)}
                          >
                            <Icon name="trash" />
                          </button>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>

              {activeAssignments.length > 0 && (
                <section className="collaboration-section">
                  <div className="collaboration-section-title">
                    <strong>Shared work</strong>
                    <span>{activeAssignments.length}</span>
                  </div>
                  <div className="assignment-list">
                    {activeAssignments.map((assignment) => (
                      <article className="assignment-card" key={assignment.id}>
                        <div className="assignment-head">
                          <span className={`assignment-status ${assignment.status}`}>
                            {humanize(assignment.status)}
                          </span>
                          <span>{assignment.device_name}, {labelAgent(assignment.agent)}</span>
                        </div>
                        <strong>{threadNames.get(assignment.thread_id) ?? "Shared session"}</strong>
                        <details>
                          <summary>View the prompt this agent received</summary>
                          <pre>{assignment.prompt.slice(0, 4_000)}</pre>
                        </details>
                        {(assignment.status === "queued" || assignment.status === "running") && (
                          <button
                            type="button"
                            className="secondary-btn assignment-stop"
                            onClick={() => props.onCancelAssignment(assignment.id)}
                          >
                            <Icon name="stop" /> Stop
                          </button>
                        )}
                      </article>
                    ))}
                  </div>
                </section>
              )}

              {recentIssues.length > 0 && (
                <section className="collaboration-section">
                  <div className="collaboration-section-title">
                    <strong>Needs attention</strong>
                    <span>{recentIssues.length}</span>
                  </div>
                  <div className="assignment-list">
                    {recentIssues.map((assignment) => {
                      const issue = collaborationAssignmentIssue(assignment);
                      const device = devices.find((item) => item.id === assignment.device_id);
                      const online = onlineIds.has(assignment.device_id);
                      const ready = device?.capabilities.some(
                        (capability) =>
                          capability.agent === assignment.agent &&
                          capability.installed &&
                          capability.authenticated,
                      ) ?? false;
                      const localMissingRepo =
                        issue.kind === "missing_repo" &&
                        assignment.device_id === collaboration.device_id;
                      const retryDisabledReason = !online
                        ? `Open Infinite AI Workflow on ${assignment.device_name} before retrying.`
                        : !ready
                          ? `Sign in to ${labelAgent(assignment.agent)} on ${assignment.device_name} before retrying.`
                          : null;
                      return (
                        <article className="assignment-card assignment-issue" key={assignment.id} role="alert">
                          <div className="assignment-head">
                            <span className={`assignment-status ${assignment.status}`}>
                              {assignment.status === "lease_expired" ? "Disconnected" : "Stopped"}
                            </span>
                            <span>{assignment.device_name}, {labelAgent(assignment.agent)}</span>
                          </div>
                          <strong>{issue.title}</strong>
                          <p>{issue.message}</p>
                          {issue.missingRepos.length > 0 && (
                            <div className="missing-repo-list">
                              {issue.missingRepos.map((repo) => <code key={repo}>{repo}</code>)}
                            </div>
                          )}
                          {assignment.error && (
                            <details>
                              <summary>Technical details</summary>
                              <pre>{assignment.error}</pre>
                            </details>
                          )}
                          <div className="assignment-actions">
                            {localMissingRepo ? (
                              <button
                                type="button"
                                className="primary-btn"
                                onClick={() => props.onAddRepoAndRetry(assignment.id)}
                              >
                                <Icon name="folder" /> Choose clone and retry
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="primary-btn"
                                disabled={!!retryDisabledReason}
                                title={retryDisabledReason ?? "Queue this work again"}
                                onClick={() => props.onRetryAssignment(assignment.id)}
                              >
                                Retry
                              </button>
                            )}
                            {retryDisabledReason && <small>{retryDisabledReason}</small>}
                            <button
                              type="button"
                              className="secondary-btn"
                              onClick={() => props.onDismissIssue(assignment.id)}
                            >
                              Dismiss
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}

              {unresolvedChanges.length > 0 && (
                <section className="collaboration-section">
                  <div className="collaboration-section-title">
                    <strong>Returned changes</strong>
                    <span>{unresolvedChanges.length}</span>
                  </div>
                  <div className="remote-change-list">
                    {unresolvedChanges.map((change) => (
                      <RemoteChangeCard
                        key={change.id}
                        change={change}
                        assignment={collaboration.assignments.find(
                          (assignment) => assignment.id === change.assignment_id,
                        )}
                        canResolve={collaboration.role === "host"}
                        onApply={() => props.onApplyChange(change.id)}
                        onOverwrite={() => props.onApplyChange(change.id, true)}
                        onReject={() => props.onRejectChange(change.id)}
                      />
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>

        {collaboration.connected && (
          <footer>
            <span className="collaboration-footnote">
              Provider credentials and native session IDs never leave each device.
            </span>
            <button type="button" onClick={props.onLeave}>
              {collaboration.role === "host" ? "Stop Sharing" : "Leave Workspace"}
            </button>
          </footer>
        )}
      </section>
    </div>
  );
}

function RemoteChangeCard(props: {
  change: CollaborationChangeSet;
  assignment: CollaborationAssignment | undefined;
  canResolve: boolean;
  onApply(): void;
  onOverwrite(): void;
  onReject(): void;
}) {
  const additions = props.change.files.reduce((sum, file) => sum + file.additions, 0);
  const deletions = props.change.files.reduce((sum, file) => sum + file.deletions, 0);
  const conflict = props.change.status === "conflict";
  return (
    <article className={`remote-change-card${conflict ? " conflict" : ""}`}>
      <div className="remote-change-head">
        <span><Icon name={conflict ? "alert" : "repo"} /></span>
        <div>
          <strong>{props.change.repo_name}</strong>
          <small>
            From {props.assignment?.device_name ?? "paired device"}, {props.change.files.length} files
          </small>
        </div>
        <span className="changes-stats">
          <span className="diff-add">+{additions}</span>
          <span className="diff-del">-{deletions}</span>
        </span>
      </div>
      {conflict && (
        <div className="conflict-note">
          Local edits overlap: {props.change.conflict_files.slice(0, 5).join(", ")}
          {props.change.conflict_files.length > 5 ? ", …" : ""}
        </div>
      )}
      <div className="remote-file-list">
        {props.change.files.slice(0, 6).map((file) => (
          <span key={file.path}>{file.path}</span>
        ))}
        {props.change.files.length > 6 && <small>+{props.change.files.length - 6} more</small>}
      </div>
      {props.canResolve ? (
        <div className="remote-change-actions">
          {!conflict && (
            <button type="button" className="primary-btn" onClick={props.onApply}>
              <Icon name="check" /> Apply
            </button>
          )}
          {conflict && (
            <button type="button" className="primary-btn overwrite-btn" onClick={props.onOverwrite}>
              Overwrite Local Files
            </button>
          )}
          <button type="button" className="secondary-btn" onClick={props.onReject}>
            Reject
          </button>
        </div>
      ) : (
        <div className="conflict-note neutral">Waiting for the host to review these changes.</div>
      )}
    </article>
  );
}

function relativeDeviceSeen(value: string): string {
  const elapsed = Date.now() - Date.parse(value);
  if (!Number.isFinite(elapsed) || elapsed < 60_000) return "Seen moments ago";
  const minutes = Math.floor(elapsed / 60_000);
  if (minutes < 60) return `Seen ${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Seen ${hours}h ago`;
  return `Seen ${Math.floor(hours / 24)}d ago`;
}

function MonitorSheet(props: {
  snapshot: WorkbenchSnapshot;
  draftRoute: ChatRoute;
  draftModel?: string;
  permission: PermissionPolicy;
  selectedThread: AgentThread | null;
  details: ThreadDetails | null;
  onClose(): void;
  onOpenSettings(): void;
  onLaunchCloud(): void;
  onReclaimCloud(): void;
}) {
  const thread = props.selectedThread;
  const activeCloud = CLOUD_CONTINUITY_ENABLED
    ? props.details?.cloudRuns.find((run) => isActiveCloudRun(run.status))
    : undefined;
  const agent = thread?.active_agent ?? thread?.preferred_agent ?? props.draftRoute.agent;
  const accountId = thread?.provider_account_id ?? thread?.pinned_account_id ?? props.draftRoute.account?.id;
  const account = accountId
    ? props.snapshot.providerAccounts.find(item => item.id === accountId)
    : props.draftRoute.auto ? activeAccount(props.snapshot, agent) : undefined;
  const activeTurn = props.details?.turns.find((turn) => !turn.ended_at);
  const cloudReady =
    !!agent &&
    props.snapshot.cloudAvailability.some(
      (item) => item.agent === agent && item.ready,
    );
  const canLaunchCloud =
    !!thread &&
    !!props.snapshot.cloudPolicy?.enabled &&
    !activeCloud &&
    cloudReady &&
    thread.status !== "draft";

  return (
    <div className="sheet-backdrop" onMouseDown={props.onClose}>
      <section
        className="sheet monitor-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={t("Session status")}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header>
          <strong>{t("Session status")}</strong>
          <IconButton title={t("Close")} onClick={props.onClose}>
            <Icon name="close" />
          </IconButton>
        </header>
        <div className="sheet-body monitor-body">
          <div className="monitor-session"><strong>{thread?.title ?? t("New session")}</strong><span>{thread ? threadStatusLabel(thread) : t("Draft")}</span></div>
          <div className="monitor-grid">
            <MonitorMetric label={t("Provider")} value={thread ? routeLabel(thread, activeCloud) : props.draftRoute.ready ? labelAgent(agent) : t("Not selected")} />
            {!thread?.modelChat && <MonitorMetric label={t("Account")} value={account ? accountName(account) : t("Not selected")} />}
            <MonitorMetric
              label={t("Model")}
              value={
                !thread && !props.draftRoute.ready ? t("Not selected") : agent === "model_api" && account?.detail && !account.problem
                  ? account.detail
                  : thread?.local_provider
                  ? t("{0} via {1}", prettyModel(thread.model ?? "Local"), labelLocalProvider(thread.local_provider))
                  : thread?.model
                    ? prettyModel(thread.model)
                    : !thread && props.draftModel ? prettyModel(props.draftModel) : t("Provider default")
              }
            />
            {DOCKER_SANDBOX_ENABLED && <MonitorMetric
              label={t("Backend")}
              value={
                thread?.execution_backend === "docker_sandbox"
                  ? t("Docker Sandbox{0}", activeTurn?.sandbox_name ? `: ${activeTurn.sandbox_name}` : "")
                  : t("Host")
              }
            />}
            {thread?.limit_reset_at && <MonitorMetric label={t("Resume")} value={formatResetTime(thread.limit_reset_at)} />}
            {!thread?.modelChat && <MonitorMetric label={t("Permission")} value={permissionComposerLabel(activeTurn?.permission ?? props.permission)} />}
            {!!props.details?.chatQueue?.items.length && <MonitorMetric label={t("Queued")} value={String(props.details.chatQueue.items.length)} />}
            {CLOUD_CONTINUITY_ENABLED && (
              <MonitorMetric
                label={t("Cloud")}
                value={activeCloud ? `${labelAgent(activeCloud.agent_kind)} ${humanize(activeCloud.status)}` : t("Off")}
              />
            )}
          </div>

          {account && !thread?.modelChat && !thread?.local_provider && <div className="monitor-usage">
            <UsageLimits agent={agent} provider={account ?? props.snapshot.agents.find(item => item.kind === agent)}
              usage={accountId ? account?.usage ?? null : currentUsage(props.snapshot, agent)}
              loading={props.snapshot.detectionState === "loading" || props.snapshot.detectionState === "idle"}
              error={props.snapshot.detectionState === "error"} />
          </div>}

          {CLOUD_CONTINUITY_ENABLED && <div className="settings-group">
            <div className="group-title">{t("Cloud Continuity")}</div>
            <div className="monitor-actions">
              <button
                type="button"
                className="secondary-btn"
                disabled={!canLaunchCloud}
                onClick={props.onLaunchCloud}
              >
                <Icon name="cloud" />
                <span>{t("Launch cloud")}</span>
              </button>
              <button
                type="button"
                className="secondary-btn"
                disabled={!activeCloud}
                onClick={props.onReclaimCloud}
              >
                <Icon name="download" />
                <span>{t("Reclaim")}</span>
              </button>
              <button type="button" className="secondary-btn" onClick={props.onOpenSettings}>
                <Icon name="settings" />
                <span>{t("Settings")}</span>
              </button>
            </div>
          </div>}

        </div>
      </section>
    </div>
  );
}

function MonitorMetric(props: { label: string; value: string }) {
  return (
    <div className="monitor-metric">
      <small>{props.label}</small>
      <span title={props.value}>{props.value}</span>
    </div>
  );
}

function routeLabel(thread: AgentThread | null, cloud: CloudRun | undefined): string {
  if (thread?.modelChat) return thread.modelChat.name;
  if (cloud) return t("{0} Cloud", labelAgent(cloud.agent_kind));
  if (!thread) return t("Not selected");
  if (thread.local_provider) return t("Local {0}", labelLocalProvider(thread.local_provider));
  if (thread.fallback_agent && thread.active_agent === thread.fallback_agent) {
    return t("{0} fallback", labelAgent(thread.fallback_agent));
  }
  return labelAgent(thread.active_agent ?? thread.preferred_agent);
}

const ALL_SETTINGS_SECTIONS = [
  ["general", "General", "Chat defaults"],
  ["accounts", "Connections", "Manage sign-ins"],
  ["groups", "Groups", "Account groups"],
  ["switching", "Models & limits", "Defaults and routing"],
  ["local", "Local models", "Offline fallback"],
  ["sandbox", "Sandbox", "Isolated execution"],
] as const;

const SETTINGS_SECTIONS = ALL_SETTINGS_SECTIONS.filter(([id]) => (id !== "local" || LOCAL_MODELS_ENABLED) && (id !== "sandbox" || DOCKER_SANDBOX_ENABLED));

type SettingsSection = (typeof SETTINGS_SECTIONS)[number][0] | "continuity";

export function providerAccountDisplayName(account: ProviderAccount, status?: { authenticated: boolean; email?: string | null }): string {
  const label = account.label.trim();
  const isDefault = !label || /^(Codex|Claude)(?: account)? \d+$/i.test(label);
  return isDefault && status?.authenticated && status.email ? status.email : label || labelAgent(account.agent);
}

function SettingsSheet(props: {
  start: SettingsSection;
  editGroupId?: string;
  snapshot: WorkbenchSnapshot;
  onClose(): void;
  onApply(
    limitPolicy: LimitPolicy,
    sandboxPolicy: SandboxPolicy,
    cloudPolicy: CloudPolicy,
    localModelPolicy: LocalModelPolicy,
  ): Promise<void>;
  onOpenExternal(url: string): void;
  onSignInAgent(agent: AgentKind): void;
  onSignInProviderAccount(accountId: string): void;
  onOpenProviderAccountCli(accountId: string): void;
  onSetProviderAccountToken(accountId: string, token: string): void;
  onDeleteProviderAccount(accountId: string): void;
  onSaveLimitPolicy(policy: LimitPolicy): void;
  onSandboxLogin(codex: boolean): void;
}) {
  // Imports and account updates can arrive while the sheet is open.
  // Overlay only fields the user has edited on the latest saved policy.
  const [savingTokens, setSavingTokens] = useState(false);
  async function toggleChatTokens() {
    setSavingTokens(true);
    try { await request({ type: "setShowChatTokens", enabled: !props.snapshot.showChatTokens }); }
    catch { /* The host reports the failed settings update. */ }
    finally { setSavingTokens(false); }
  }
  const [resumeEdit, setResumeEdit] = useState<boolean>();
  type ProfileEdit = { model?: string | null; reasoning?: string | null };
  const [profileEdits, setProfileEdits] = useState<Partial<Record<AgentKind, ProfileEdit>>>({});
  const limitChanged = resumeEdit !== undefined || Object.keys(profileEdits).length > 0;
  const limit = { ...(props.snapshot.limitPolicy ?? defaultLimitPolicy()) };
  if (resumeEdit !== undefined) limit.resume_with_earliest = resumeEdit;
  if (Object.keys(profileEdits).length) {
    const profiles = [...(limit.agent_profiles ?? [])];
    for (const agent of Object.keys(profileEdits) as AgentKind[]) {
      const index = profiles.findIndex(profile => profile.agent === agent);
      const current = profiles[index] ?? { agent, model: null, reasoning: null };
      profiles[index < 0 ? profiles.length : index] = { ...current, ...profileEdits[agent] };
    }
    limit.agent_profiles = profiles;
  }
  const [sandbox, setSandbox] = useState<SandboxPolicy>(
    () => props.snapshot.sandboxPolicy ?? defaultSandboxPolicy(),
  );
  const [cloud, setCloud] = useState<CloudPolicy>(
    () => props.snapshot.cloudPolicy ?? defaultCloudPolicy(),
  );
  const [localPolicy, setLocalPolicy] = useState<LocalModelPolicy>(
    () => props.snapshot.localModelPolicy ?? defaultLocalModelPolicy(),
  );
  const policy = props.snapshot.limitPolicy;
  const available = !!policy && props.snapshot.trusted;
  const start = available || props.start === "accounts" ? props.start : "general";
  const [section, setSection] = useState<SettingsSection>(start);
  useEffect(() => setSection(start), [start]);
  const defaults = props.snapshot.defaults;
  // Follow imported defaults until the user explicitly edits this field.
  const [editedAgent, setDefaultAgent] = useState<AgentKind>();
  const defaultAgent = editedAgent ?? defaults.agent;
  const connections = connectionList(props.snapshot);
  const automatic = [...new Set(connections.rotating.map(a => a.agent))];
  const configurable = connections.providers.filter(agent => agent !== "model_api");
  const accountLoad = resourceState(props.snapshot, "accounts");
  const [permission, setPermission] = useState(defaults.permission);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const savingRef = useRef(false);
  const updateAgentProfile = (agent: AgentKind, patch: ProfileEdit) => {
    setProfileEdits(edits => ({ ...edits, [agent]: { ...edits[agent], ...patch } }));
  };
  const cloudClaudeFirst =
    (cloud.provider_priority?.[0] ?? "claude_code") !== "codex";
  return (
    <div
      className="sheet-backdrop"
      onMouseDown={() => { if (!saving) props.onClose(); }}
    >
      <section
        className="sheet settings-sheet" role="dialog" aria-modal="true" aria-label={t("Infinite AI Workflow settings")} aria-busy={saving}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header>
          <div className="settings-heading">
            <strong>{t("Settings")}</strong>

          </div>
            <div className="settings-transfer">
              <button type="button" aria-label={t("Export")} disabled={saving || !props.snapshot.trusted}
                title={props.snapshot.trusted ? t("Export accounts and settings") : t("Trust the workspace to transfer settings.")}
                onClick={() => vscode.postMessage({ type: "paletteCommand", command: "octoaiInfinite.exportAccountSettings" })}>
                <Icon name="download" />{t("Export")}
              </button>
              <button type="button" aria-label={t("Import")} disabled={saving || !props.snapshot.trusted}
                title={props.snapshot.trusted ? t("Import accounts and settings") : t("Trust the workspace to transfer settings.")}
                onClick={() => vscode.postMessage({ type: "paletteCommand", command: "octoaiInfinite.importAccountSettings" })}>
                <Icon name="upload" />{t("Import")}
              </button>
            </div>
          <IconButton title={t("Close")} onClick={() => { if (!saving) props.onClose(); }}>
            <Icon name="close" />
          </IconButton>
        </header>

        <div className="settings-layout">
          <nav className="settings-nav" aria-label={t("Settings sections")}>
            {SETTINGS_SECTIONS.map(([value, label, description]) => (
              <button key={value} type="button" id={`settings-nav-${value}`} disabled={value !== "general" && value !== "accounts" && !available}
                aria-current={section === value ? "page" : undefined}
                aria-controls={`settings-panel-${value}`}
                className={section === value ? "active" : ""}
                onClick={() => setSection(value)}>
                <span className="settings-nav-copy">{t(label)}</span>
              </button>
            ))}
          </nav>
          <div className="settings-content" key={section}>
          <div className="settings-group" data-settings-section="general" id="settings-panel-general" role="region" aria-labelledby="settings-nav-general" hidden={section !== "general"}>
            <div className="group-title">{t("General")}</div>
            <div className="general-language">{t("Interface language")}<LanguageSwitch /></div>
            <button type="button" className="general-chat-tokens" role="switch"
              aria-checked={!!props.snapshot.showChatTokens} disabled={savingTokens} onClick={() => void toggleChatTokens()}>
              {t("Show tokens in the chat list")}<span className="connection-switch" aria-hidden="true" />
            </button>
            {!available && <p role="status">{props.snapshot.trusted ? t("Additional settings require the background service.") : t("Trust this workspace to edit chat settings.")}</p>}
            {automatic.length > 1 && <label className="field"><span>{t("Default provider for new chats")}</span>
              <select disabled={!props.snapshot.trusted} value={automatic.includes(defaultAgent) ? defaultAgent : automatic[0]} onChange={event => setDefaultAgent(event.target.value as AgentKind)}>
                {automatic.map(kind => <option key={kind} value={kind}>{providerName(kind)}</option>)}
              </select>
            </label>}
            <label className="field"><span>{t("Access for new chats")}</span>
              <select disabled={!props.snapshot.trusted} value={permission} onChange={event => setPermission(event.target.value as PermissionPolicy)}>
                <option value="read_only">{t("Read only")}</option><option value="workspace_write">{t("Workspace")}</option>
                <option value="autonomous">{t("Full access")}</option>
              </select>
            </label>
          </div>
          {section === "groups" && <div className="settings-group" data-settings-section="groups" id="settings-panel-groups" role="region" aria-labelledby="settings-nav-groups">
            <AccountGroupEditor snapshot={props.snapshot} initial={props.editGroupId} />
          </div>}
          <div className="settings-group" data-settings-section="accounts" id="settings-panel-accounts" role="region" aria-labelledby="settings-nav-accounts" hidden={section !== "accounts"}>
            {section === "accounts" && <Accounts snapshot={props.snapshot} close={props.onClose} />}
            {configurable.length > 0 && <details className="service-settings provider-checks">
            <summary>{t("Check connections")}</summary>
            {!props.snapshot.agents.some(a => connections.providers.includes(a.kind)) && (props.snapshot.detectionState === "ready" ? <p className="menu-empty">{t("No providers detected")}</p> : <ResourceState state={props.snapshot.detectionState === "error" ? "error" : "loading"} label={t("providers")} />)}
            <div className="readiness-grid">
              {props.snapshot.agents.filter(a => connections.providers.includes(a.kind)).map((agent) => (
                <div key={agent.kind} className="readiness-row">
                  <span className="connection-provider"><AgentMark agent={agent.kind} />{labelAgent(agent.kind)}</span>
                  <small>{agentReadinessLabel(agent, limit)}</small>
                  {agent.installed && !agent.authenticated && (
                    <button
                      type="button"
                      className="readiness-action"
                      onClick={() => props.onSignInAgent(agent.kind)}
                    >
                      {t("Sign in")}
                    </button>
                  )}
                </div>
              ))}
              {LOCAL_MODELS_ENABLED && props.snapshot.localModels?.map((provider) => (
                <div key={provider.provider} className="readiness-row">
                  <span>{provider.label}</span>
                  <small>
                    {provider.server_running
                      ? t("Models: {0}", provider.models.length)
                      : t("Offline")}
                  </small>
                </div>
              ))}
              {DOCKER_SANDBOX_ENABLED && props.snapshot.sandboxRuntime && (
                <div className="readiness-row">
                  <span>{t("Docker Sandbox")}</span>
                  <small>
	                    {props.snapshot.sandboxRuntime.installed
	                      ? props.snapshot.sandboxRuntime.authenticated
	                        ? props.snapshot.sandboxRuntime.codex_authenticated
	                          ? t("Ready")
	                          : t("Codex auth required")
	                        : t("Not authenticated")
	                      : t("Not installed")}
                  </small>
                  {props.snapshot.sandboxRuntime.installed &&
                    !props.snapshot.sandboxRuntime.authenticated && (
                      <button
                        type="button"
                        className="readiness-action"
                        onClick={() => props.onSandboxLogin(false)}
                      >
                        {t("Sign in")}
                      </button>
                    )}
                  {props.snapshot.sandboxRuntime.installed &&
                    props.snapshot.sandboxRuntime.authenticated &&
                    !props.snapshot.sandboxRuntime.codex_authenticated && (
                      <button
                        type="button"
                        className="readiness-action"
                        onClick={() => props.onSandboxLogin(true)}
                      >
                        {t("Sign in")}
                      </button>
                    )}
                </div>
              )}
            </div>
            </details>}
          </div>

          <div className="settings-group" data-settings-section="switching" id="settings-panel-switching" role="region" aria-labelledby="settings-nav-switching" hidden={section !== "switching"}>
            <div className="group-title">{t("Models & limits")}</div>
            {accountLoad !== "ready" && <ResourceState state={accountLoad} label={t("accounts")} />}
            {accountLoad === "ready" && !connections.accounts.length && !connections.text.length &&
              <button type="button" className="secondary-btn" onClick={() => setSection("accounts")}><Icon name="plus" />{t("Add connection")}</button>}
            {configurable.length > 0 && resourceState(props.snapshot, "models") !== "ready" && <ResourceState state={resourceState(props.snapshot, "models") as "loading" | "error"} label={t("models")} />}
            <div className="agent-profile-grid">
              {configurable.map((profileAgent) => {
                const profile = limit.agent_profiles?.find(
                  (item) => item.agent === profileAgent,
                ) ?? { agent: profileAgent, model: null, reasoning: null };
                const models = modelOptions(
                  profileAgent,
                  props.snapshot,
                  null,
                  profile.model ?? "",
                );
                const efforts = reasoningOptions(
                  profileAgent,
                  props.snapshot,
                  profile.model ?? "",
                );
                return (
                  <div className="agent-profile-card" key={profileAgent}>
                    <div className="agent-profile-title">
                      <AgentMark agent={profileAgent} />
                      <strong>{labelAgent(profileAgent)}</strong>

                    </div>
                    <label className="field">
                      <span>{t("Model")}</span>
                      <ChoiceSelect label={t("{0} model", labelAgent(profileAgent))} searchable value={profile.model ?? ""} disabled={resourceState(props.snapshot, "models") !== "ready"} options={[{ value: "", label: t("Provider default") }, ...models]} onChange={(model) => updateAgentProfile(profileAgent, { model: model || null, reasoning: reasoningAfterModelChange(profileAgent, props.snapshot, model, profile.reasoning ?? "") || null })} />
                    </label>
                    {efforts.length > 1 && <label className="field">
                      <span>{t("Reasoning")}</span>
                      <ChoiceSelect label={t("{0} reasoning", labelAgent(profileAgent))} value={profile.reasoning ?? ""} options={efforts} onChange={(reasoning) => updateAgentProfile(profileAgent, { reasoning: reasoning || null })} />
                    </label>}
                  </div>
                );
              })}
              {connections.accounts.filter(a => a.agent === "model_api").map(a =>
                <div className="fixed-connection" key={a.id}><strong>{accountName(a)}</strong><span>{fixedModel(a) || t("Connection unavailable.")}</span></div>)}
              {connections.text.map(profile =>
                <div className="fixed-connection" key={profile.id}><strong>{profile.name}</strong><span>{profile.model} · {t("Text only")}</span></div>)}
            </div>
            {connections.rotating.length > 0 && <label className="toggle">
              <input
                type="checkbox"
                checked={limit.resume_with_earliest}
                onChange={event => setResumeEdit(event.target.checked)}
              />
              <span>{t("Resume after reset")}</span>
            </label>}
          </div>

          <div className="settings-group" data-settings-section="continuity" id="settings-panel-continuity" role="region" aria-labelledby="settings-nav-continuity" hidden={section !== "continuity"}>
            <div className="group-title">Cloud Continuity</div>
            <div className="cloud-setup-grid">
              <CloudSetupCard
                title="Claude Code on the web"
                ready={props.snapshot.cloudAvailability.find(
                  (item) => item.agent === "claude_code",
                )?.ready ?? false}
                steps={[
                  "Sign in, then refresh status.",
                ]}
                primaryLabel="Sign in to Claude"
                onPrimary={() => props.onSignInAgent("claude_code")}
                secondaryLabel="Open Claude"
                onSecondary={() => props.onOpenExternal("https://claude.ai/code")}
              />
              <CloudSetupCard
                title="Codex Cloud"
                ready={props.snapshot.cloudAvailability.find(
                  (item) => item.agent === "codex",
                )?.ready ?? false}
                steps={[
                  "Sign in and enter an environment ID.",
                ]}
                primaryLabel="Sign in to Codex"
                onPrimary={() => props.onSignInAgent("codex")}
                secondaryLabel="Open Codex Cloud"
                onSecondary={() => props.onOpenExternal("https://chatgpt.com/codex")}
              >
                <label className="field cloud-env-field">
                  <span>Codex environment ID</span>
                  <input
                    value={cloud.codex_env_id ?? ""}
                    placeholder="Paste the environment ID"
                    onChange={(event) =>
                      setCloud({
                        ...cloud,
                        codex_env_id: event.target.value.trim() || null,
                      })
                    }
                  />
                </label>
              </CloudSetupCard>
            </div>
            <label className="toggle">
              <input
                type="checkbox"
                checked={cloud.enabled}
                onChange={(event) =>
                  setCloud({ ...cloud, enabled: event.target.checked })
                }
              />
              <span>Auto carryover tasks to the cloud</span>
            </label>
            {cloud.enabled && (
              <>
                <label className="toggle">
                  <input
                    type="checkbox"
                    checked={cloud.continue_on_sleep}
                    onChange={(event) =>
                      setCloud({
                        ...cloud,
                        continue_on_sleep: event.target.checked,
                      })
                    }
                  />
                  <span>Carry over when the machine sleeps</span>
                </label>
                <label className="toggle">
                  <input
                    type="checkbox"
                    checked={cloud.continue_on_shutdown}
                    onChange={(event) =>
                      setCloud({
                        ...cloud,
                        continue_on_shutdown: event.target.checked,
                      })
                    }
                  />
                  <span>Carry over on shutdown</span>
                </label>
                <label className="toggle">
                  <input
                    type="checkbox"
                    checked={cloud.require_approval}
                    onChange={(event) =>
                      setCloud({
                        ...cloud,
                        require_approval: event.target.checked,
                      })
                    }
                  />
                  <span>Ask before handing work to the cloud</span>
                </label>
                <div className="field">
                  <span>Cloud handoff</span>
                  <div className="segmented">
                    <button
                      type="button"
                      className={!cloud.allow_cross_provider ? "selected" : ""}
                      title="Claude Code tasks continue on Claude Code on the web, Codex tasks on Codex Cloud."
                      onClick={() =>
                        setCloud({ ...cloud, allow_cross_provider: false })
                      }
                    >
                      Same provider
                    </button>
                    <button
                      type="button"
                      className={cloud.allow_cross_provider ? "selected" : ""}
                      title="Hand the task to the other provider's cloud when the current one isn't ready."
                      onClick={() =>
                        setCloud({ ...cloud, allow_cross_provider: true })
                      }
                    >
                      Allow switching
                    </button>
                  </div>
                </div>
                {cloud.allow_cross_provider && (
                  <div className="field">
                    <span>Use first when switching</span>
                    <div className="segmented">
                      <button
                        type="button"
                        className={cloudClaudeFirst ? "selected" : ""}
                        onClick={() =>
                          setCloud({
                            ...cloud,
                            provider_priority: ["claude_code", "codex"],
                          })
                        }
                      >
                        Claude Cloud
                      </button>
                      <button
                        type="button"
                        className={!cloudClaudeFirst ? "selected" : ""}
                        onClick={() =>
                          setCloud({
                            ...cloud,
                            provider_priority: ["codex", "claude_code"],
                          })
                        }
                      >
                        Codex Cloud
                      </button>
                    </div>
                  </div>
                )}
                <div className="field-grid">
                  <label className="field">
                    <span>Max cloud runs</span>
                    <input
                      type="number"
                      min={1}
                      max={8}
                      value={cloud.max_concurrent_cloud_runs}
                      onChange={(event) =>
                        setCloud({
                          ...cloud,
                          max_concurrent_cloud_runs: Number(event.target.value),
                        })
                      }
                    />
                  </label>
                </div>
              </>
            )}
          </div>

          <div className="settings-group" data-settings-section="local" id="settings-panel-local" role="region" aria-labelledby="settings-nav-local" hidden={section !== "local"}>
            <div className="group-title">Local models</div>
            <label className="toggle">
              <input
                type="checkbox"
                checked={localPolicy.use_local_fallback}
                onChange={(event) =>
                  setLocalPolicy({
                    ...localPolicy,
                    use_local_fallback: event.target.checked,
                  })
                }
              />
              <span>Use local models when providers are unavailable</span>
            </label>
            {localPolicy.use_local_fallback && (
              <>
                <div className="field-grid">
                  <label className="field">
                    <span>Probe every seconds</span>
                    <input
                      type="number"
                      min={5}
                      value={localPolicy.probe_interval_secs}
                      onChange={(event) =>
                        setLocalPolicy({
                          ...localPolicy,
                          probe_interval_secs: Number(event.target.value),
                        })
                      }
                    />
                  </label>
                  <label className="field">
                    <span>Ollama URL</span>
                    <input
                      value={localPolicy.ollama_base_url}
                      onChange={(event) =>
                        setLocalPolicy({
                          ...localPolicy,
                          ollama_base_url: event.target.value,
                        })
                      }
                    />
                  </label>
                  <label className="field">
                    <span>LM Studio URL</span>
                    <input
                      value={localPolicy.lm_studio_base_url}
                      onChange={(event) =>
                        setLocalPolicy({
                          ...localPolicy,
                          lm_studio_base_url: event.target.value,
                        })
                      }
                    />
                  </label>
                </div>
                <div className="field">
                  <span>Fallback models</span>
                  {localPolicy.targets.length > 0 && (
                    <div className="fallback-order" aria-label="Fallback order">
                      {localPolicy.targets.map((target, index) => (
                        <div
                          key={`${target.provider}:${target.model}:${index}`}
                          className="fallback-order-row"
                        >
                          <span>
                            {prettyModel(target.model)}
                            <small>{labelLocalProvider(target.provider)}</small>
                          </span>
                          <button
                            type="button"
                            title="Move up"
                            disabled={index === 0}
                            onClick={() =>
                              setLocalPolicy({
                                ...localPolicy,
                                targets: moveItem(localPolicy.targets, index, index - 1),
                              })
                            }
                          >
                            <Icon name="up" />
                          </button>
                          <button
                            type="button"
                            title="Move down"
                            disabled={index === localPolicy.targets.length - 1}
                            onClick={() =>
                              setLocalPolicy({
                                ...localPolicy,
                                targets: moveItem(localPolicy.targets, index, index + 1),
                              })
                            }
                          >
                            <Icon name="down" />
                          </button>
                          <button
                            type="button"
                            title="Remove"
                            onClick={() =>
                              setLocalPolicy({
                                ...localPolicy,
                                targets: localPolicy.targets.filter(
                                  (_, itemIndex) => itemIndex !== index,
                                ),
                              })
                            }
                          >
                            <Icon name="trash" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="model-targets">
                    {props.snapshot.localModels?.flatMap((provider) =>
                      provider.models.map((modelInfo) => {
                        const active = localPolicy.targets.some(
                          (target) =>
                            target.provider === provider.provider &&
                            target.model === modelInfo.id,
                        );
                        return (
                          <button
                            key={`${provider.provider}:${modelInfo.id}`}
                            type="button"
                            className={active ? "selected" : ""}
                            onClick={() => {
                              const exists = localPolicy.targets.some(
                                (target) =>
                                  target.provider === provider.provider &&
                                  target.model === modelInfo.id,
                              );
                              const targets = exists
                                ? localPolicy.targets.filter(
                                    (target) =>
                                      !(
                                        target.provider === provider.provider &&
                                        target.model === modelInfo.id
                                      ),
                                  )
                                : [
                                    ...localPolicy.targets,
                                    {
                                      provider: provider.provider,
                                      model: modelInfo.id,
                                      base_url: provider.base_url,
                                    },
                                  ];
                              setLocalPolicy({ ...localPolicy, targets });
                            }}
                          >
                            {modelInfo.name || modelInfo.id}
                            <small>{provider.label}</small>
                          </button>
                        );
                      }),
                    )}
                    {!(props.snapshot.localModels ?? []).some(
                      (provider) => provider.models.length > 0,
                    ) && (
                      <div className="menu-empty">No local models detected</div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="settings-group" data-settings-section="sandbox" id="settings-panel-sandbox" role="region" aria-labelledby="settings-nav-sandbox" hidden={section !== "sandbox"}>
            <div className="group-title">Sandbox</div>
            <label className="field">
              <span>Default runtime</span>
              <select
                value={sandbox.default_backend}
                onChange={(event) =>
                  setSandbox({
                    ...sandbox,
                    default_backend: event.target.value as ExecutionBackend,
                  })
                }
              >
                <option value="host">Host</option>
                <option value="docker_sandbox">Docker Sandbox</option>
              </select>
            </label>
            <div className="field-grid">
              <label className="field">
                <span>Max sandboxes</span>
                <input
                  type="number"
                  min={1}
                  max={8}
                  value={sandbox.max_concurrent_sandboxes}
                  onChange={(event) =>
                    setSandbox({
                      ...sandbox,
                      max_concurrent_sandboxes: Number(event.target.value),
                    })
                  }
                />
              </label>
              <label className="field">
                <span>CPUs</span>
                <input
                  type="number"
                  min={1}
                  max={16}
                  value={sandbox.cpus}
                  onChange={(event) =>
                    setSandbox({ ...sandbox, cpus: Number(event.target.value) })
                  }
                />
              </label>
              <label className="field">
                <span>Memory</span>
                <input
                  value={sandbox.memory}
                  onChange={(event) =>
                    setSandbox({ ...sandbox, memory: event.target.value })
                  }
                />
              </label>
              <label className="field">
                <span>Network</span>
                <select
                  value={sandbox.network_preset}
                  onChange={(event) =>
                    setSandbox({
                      ...sandbox,
                      network_preset: event.target.value,
                    })
                  }
                >
                  <option value="balanced">{t("Balanced")}</option>
                  <option value="open">{t("Open")}</option>
                  <option value="locked_down">{t("Locked down")}</option>
                </select>
              </label>
            </div>
          </div>
          </div>
        </div>

        {saveError && <p className="inline-error" role="alert">{saveError}</p>}
        {((section !== "accounts" && section !== "groups") || limitChanged || defaultAgent !== defaults.agent || permission !== defaults.permission) && <footer>
          <button type="button" className="secondary-btn" disabled={saving} onClick={props.onClose}>{t("Cancel")}</button>
          <button
            type="button"
            className="primary"
            disabled={saving}
            onClick={async () => {
              if (savingRef.current) return;
              savingRef.current = true; setSaving(true); setSaveError(null);
              try {
                if (props.snapshot.trusted && (defaultAgent !== defaults.agent || permission !== defaults.permission)) {
                  await request({ type: "setDefaults", agent: defaultAgent, permission });
                }
                if (available && (limitChanged || DOCKER_SANDBOX_ENABLED || CLOUD_CONTINUITY_ENABLED || LOCAL_MODELS_ENABLED)) {
                  await props.onApply(limit, sandbox, cloud, localPolicy);
                } else {
                  props.onClose();
                }
              } catch (error) { setSaveError(error instanceof Error ? error.message : String(error)); }
              finally { savingRef.current = false; setSaving(false); }
            }}
          >
            {saving ? t("Saving…") : t("Save changes")}
          </button>
        </footer>}
      </section>
    </div>
  );
}

function CloudSetupCard(props: {
  title: string;
  ready: boolean;
  steps: string[];
  primaryLabel: string;
  onPrimary(): void;
  secondaryLabel: string;
  onSecondary(): void;
  children?: ReactNode;
}) {
  return (
    <div className="cloud-setup-card">
      <div className="cloud-setup-heading">
        <strong>{props.title}</strong>
        <span className={props.ready ? "cloud-status ready" : "cloud-status"}>
          {props.ready ? t("Ready") : t("Set up")}
        </span>
      </div>
      <ol className="cloud-setup-steps">
        {props.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      {props.children}
      <div className="cloud-setup-actions">
        <button type="button" className="readiness-action" onClick={props.onPrimary}>
          {props.primaryLabel}
        </button>
        <button type="button" className="readiness-action" onClick={props.onSecondary}>
          {props.secondaryLabel}
        </button>
      </div>
    </div>
  );
}

function EmptyState({
  compact = false,
  exiting = false,
}: {
  compact?: boolean;
  exiting?: boolean;
}) {
  return (
    <div
      className={
        compact
          ? "empty compact"
          : `empty welcome${exiting ? " is-leaving" : ""}`
      }
      aria-hidden={exiting || undefined}
    >
      <span className="empty-mark">
        <BrandMark size={compact ? 32 : 46} />
      </span>
      {!compact && (
        <div className="welcome-copy">
          <h1>{t("What would you like to work on?")}</h1>
        </div>
      )}
    </div>
  );
}

function autoGrow(el: HTMLTextAreaElement) {
  el.style.height = "auto";
  el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
}

export function runDefaults(snapshot: WorkbenchSnapshot, agent: AgentKind) {
  const profile = snapshot.limitPolicy?.agent_profiles?.find(
    (item) => item.agent === agent,
  );
  if (profile) {
    const cli = snapshot.runDefaults.find((item) => item.kind === agent);
    return { model: profile.model ?? cli?.model ?? null, reasoning: profile.reasoning ?? cli?.reasoning ?? null };
  }
  return (
    snapshot.runDefaults.find((item) => item.kind === agent) ?? {
      model: null,
      reasoning: null,
    }
  );
}

type PickerModelOption = {
  value: string;
  label: string;
  source: string;
};

export function modelOptions(
  agent: AgentKind,
  snapshot: WorkbenchSnapshot | null,
  localProvider: LocalModelProvider | null,
  current: string,
): PickerModelOption[] {
  const out: PickerModelOption[] = [];
  const catalog = snapshot?.modelCatalog?.find((item) => item.agent === agent);
  if (agent === "codex" && localProvider) {
    const status = snapshot?.localModels?.find(
      (item) => item.provider === localProvider,
    );
    for (const model of status?.models ?? []) {
      pushPickerOption(out, {
        value: model.id,
        label: model.name || prettyModel(model.id),
        source: `${status?.label ?? labelLocalProvider(localProvider)}${model.loaded ? " loaded" : ""}`,
      });
    }
  } else {
    for (const option of catalog?.models ?? []) {
      if (!option.available) continue;
      pushPickerOption(out, catalogOption(option));
      for (const alias of option.aliases ?? []) {
        pushPickerOption(out, {
          value: alias,
          label: t("{0}, latest", humanize(alias)),
          source: `${sourceLabel(option.source)} alias`,
        });
      }
    }
    const detectedModels = (catalog?.models ?? []).some(
      (option) => option.source !== "settings" && option.available,
    );
    if (!detectedModels) {
      for (const option of fallbackModelOptions(agent)) {
        pushPickerOption(out, option);
      }
    }
  }

  const defaults = snapshot
    ? runDefaults(snapshot, agent)
    : { model: null, reasoning: null };
  if (defaults.model?.trim()) {
    pushPickerOption(out, {
      value: defaults.model.trim(),
      label: prettyModel(defaults.model),
      source: "CLI default",
    });
  }
  if (current.trim()) {
    pushPickerOption(out, {
      value: current.trim(),
      label: prettyModel(current),
      source: out.some((option) => modelIdsEqual(option.value, current))
        ? t("Detected")
        : t("Custom"),
    });
  }
  const favorites = new Set(snapshot?.favoriteModels?.[agent]);
  return out.sort((a, b) => Number(favorites.has(b.value)) - Number(favorites.has(a.value)));
}

// Only shown when the installed CLI could not be queried at all; the live
// catalog from the daemon is otherwise authoritative.
function fallbackModelOptions(agent: AgentKind): PickerModelOption[] {
  if (agent === "model_api") return [];
  const models =
    agent === "claude_code"
      ? [
          "claude-fable-5-1",
          "claude-opus-5",
          "claude-fable-5",
          "claude-opus-4-8",
          "claude-opus-4-7",
          "claude-sonnet-5",
          "claude-sonnet-4-6",
          "claude-haiku-4-5",
        ]
      : [
          "gpt-6-astra",
          "gpt-5.6-sol",
          "gpt-5.6-terra",
          "gpt-5.6-luna",
          "gpt-5.5",
          "gpt-5.4",
          "gpt-5.4-mini",
        ];
  return models.map((value) => ({
    value,
    label: prettyModel(value),
    source: "Built-in fallback",
  }));
}

function catalogOption(option: AgentModelOption): PickerModelOption {
  return {
    value: option.id,
    label: formatModelLabel(option.label || prettyModel(option.id)),
    source: option.default
      ? t("{0} default", sourceLabel(option.source))
      : sourceLabel(option.source),
  };
}

function pushPickerOption(
  out: PickerModelOption[],
  option: PickerModelOption,
): void {
  if (!option.value.trim()) return;
  const existing = out.find((item) => modelIdsEqual(item.value, option.value));
  if (existing) {
    if (existing.source === "Custom") existing.source = option.source;
    return;
  }
  out.push(option);
}

function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (to < 0 || to >= items.length || from === to) return items;
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function reasoningOptions(
  agent: AgentKind,
  snapshot: WorkbenchSnapshot | null,
  model: string,
): { value: string; label: string }[] {
  const values = [""];
  const catalog = snapshot?.modelCatalog?.find((item) => item.agent === agent);
  const selectedModel = catalog?.models.find(
    (option) =>
      modelIdsEqual(option.id, model) ||
      option.aliases?.some((alias) => modelIdsEqual(alias, model)),
  );
  // A model found in the catalog owns its effort list — even an empty one
  // (e.g. Haiku 4.5, which accepts no effort level and only offers Default).
  // The catalog-level list and fallbacks only apply to unknown/custom ids.
  const knownModel = !!selectedModel && Array.isArray(selectedModel.reasoning);
  const detected = knownModel
    ? (selectedModel.reasoning ?? [])
    : (catalog?.reasoning ?? []);
  for (const value of detected) pushReasoning(values, value);
  const defaults = snapshot
    ? runDefaults(snapshot, agent)
    : { model: null, reasoning: null };
  if (!knownModel && defaults.reasoning) {
    pushReasoning(values, defaults.reasoning);
  }
  // Fall back only when nothing was detected for an unknown model. Once the
  // installed CLI exposes effort metadata, its values are authoritative and
  // automatically include future names.
  if (!knownModel && detected.length === 0) {
    for (const fallback of agent === "claude_code"
      ? ["low", "medium", "high", "xhigh", "max"]
      : ["low", "medium", "high", "xhigh"]) {
      pushReasoning(values, fallback);
    }
  }
  return values.map((value) => ({
    value,
    label: value ? humanize(value) : t("Default"),
  }));
}

export function reasoningAfterModelChange(
  agent: AgentKind,
  snapshot: WorkbenchSnapshot | null,
  model: string,
  current: string,
): string {
  const options = reasoningOptions(agent, snapshot, model);
  const retained = options.find(
    (option) => option.value.toLowerCase() === current.trim().toLowerCase(),
  );
  if (retained) return retained.value;
  const catalog = snapshot?.modelCatalog?.find((item) => item.agent === agent);
  const selectedModel = catalog?.models.find(
    (option) =>
      modelIdsEqual(option.id, model) ||
      option.aliases?.some((alias) => modelIdsEqual(alias, model)),
  );
  return selectedModel?.default_reasoning?.trim() ?? "";
}

function pushReasoning(values: string[], value: string): void {
  const trimmed = value.trim();
  if (!trimmed) return;
  if (!values.some((item) => item.toLowerCase() === trimmed.toLowerCase()))
    values.push(trimmed);
}

function sourceLabel(source: string): string {
  switch (source) {
    case "codex_app_server":
    case "codex_debug_models":
      return "Codex";
    case "claude_code":
    case "claude_help":
    case "claude_settings":
      return "Claude";
    case "built_in_fallback":
      return t("Current fallback");
    case "settings":
      return t("Settings");
    default:
      return humanize(source);
  }
}

function modelIdsEqual(a: string, b: string): boolean {
  return baseModelId(a).toLowerCase() === baseModelId(b).toLowerCase();
}

export function sameStringSet(
  a: readonly string[],
  b: readonly string[],
): boolean {
  return a.length === b.length && a.every((value) => b.includes(value));
}

// Strips provider decorations from a model id — e.g. the "[1m]" 1M-context
// suffix Claude Code appends — so display and dedupe work on the base id.
// The raw id (suffix included) is still what gets passed to the CLI.
function baseModelId(value: string): string {
  return value
    .trim()
    .replace(/\[[^\]]*\]$/, "")
    .trim();
}

function sanitizeModelForAgent(
  _agent: AgentKind,
  model: string,
  localProvider: LocalModelProvider | null,
): string | null {
  if (_agent === "model_api") return null;
  const trimmed = model.trim();
  if (!trimmed) return null;
  return trimmed;
}

// Display-only: turn a raw model id into a properly-capitalized name.
function prettyModel(value: string): string {
  const v = baseModelId(value);
  if (!v) return "";
  if (/^gpt(?=[\s-])/i.test(v)) return formatModelLabel(v);
  const known: Record<string, string> = {
    opus: t("Opus (latest)"),
    sonnet: t("Sonnet (latest)"),
    haiku: t("Haiku (latest)"),
    fable: t("Fable (latest)"),
    "claude-fable-5": "Claude Fable 5",
    "claude-opus-4-8": "Claude Opus 4.8",
    "claude-opus-4-7": "Claude Opus 4.7",
    "claude-opus-4-6": "Claude Opus 4.6",
    "claude-sonnet-5": "Claude Sonnet 5",
    "claude-sonnet-4-6": "Claude Sonnet 4.6",
    "claude-haiku-4-5": "Claude Haiku 4.5",
    "gpt-5.6-sol": "GPT-5.6 Sol",
    "gpt-5.6-terra": "GPT-5.6 Terra",
    "gpt-5.6-luna": "GPT-5.6 Luna",
    "gpt-5.4": "GPT-5.4",
    "gpt-5.4-mini": "GPT-5.4 Mini",
    "gpt-5.3-codex": "GPT-5.3 Codex",
    "gpt-5.2-codex": "GPT-5.2 Codex",
    "gpt-5.2": "GPT-5.2",
    "gpt-5.1-codex-max": "GPT-5.1 Codex Max",
    "gpt-5.1-codex-mini": "GPT-5.1 Codex Mini",
    "gpt-5": "GPT-5",
    "gpt-5.5": "GPT-5.5",
    "gpt-5-codex": "GPT-5 Codex",
    "gpt-4.1": "GPT-4.1",
    o3: "o3",
    "o4-mini": "o4-mini",
  };
  const hit = known[v.toLowerCase()];
  if (hit) return hit;
  // Claude ids follow "claude-<family>-<major>[-<minor>]": capitalize the words
  // and join trailing version numbers with dots (claude-opus-4-8 -> Claude Opus 4.8).
  if (/^claude[-_]/i.test(v)) {
    const words: string[] = [];
    const version: string[] = [];
    for (const part of v.split(/[-_]+/).filter(Boolean)) {
      if (/^\d+$/.test(part)) {
        version.push(part);
      } else {
        if (version.length) {
          words.push(version.join("."));
          version.length = 0;
        }
        words.push(part.charAt(0).toUpperCase() + part.slice(1));
      }
    }
    if (version.length) words.push(version.join("."));
    return words.join(" ");
  }
  return v
    .replace(/\bgpt\b/gi, "GPT")
    .replace(
      /(^|[\s\-_])([a-z])/g,
      (_match, sep, ch) => sep + ch.toUpperCase(),
    );
}

function labelLocalProvider(provider: LocalModelProvider | ""): string {
  return provider === "lm_studio"
    ? "LM Studio"
    : provider === "ollama"
      ? "Ollama"
      : t("Off");
}

function defaultLocalBaseUrl(provider: LocalModelProvider): string {
  return provider === "lm_studio"
    ? "http://127.0.0.1:1234"
    : "http://127.0.0.1:11434";
}

function agentReadinessLabel(
  agent: AgentStatus,
  policy: LimitPolicy | null,
): string {
  if (!agent.installed) return t("Not installed");
  if (!agent.authenticated) return t("Not authenticated");
  if (agent.availability === "limited") {
    return agent.reset_at
      ? t("Limited until {0}", formatResetTime(agent.reset_at))
      : t("Limited - {0}", retryLabel(policy));
  }
  return agent.availability === "available" ? t("CLI installed and signed in") : humanize(agent.availability);
}

function retryLabel(policy: LimitPolicy | null): string {
  const retry = policy?.unknown_reset_retry_secs ?? 600;
  if (retry <= 0) return t("reset time unknown");
  return t("reset unknown, rechecking every {0}", formatDuration(retry * 1000));
}

function formatResetTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return t("reset time unavailable");
  const clock = date.toLocaleTimeString(getLanguage(), {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${clock} (${relativeReset(date)})`;
}

function relativeReset(date: Date): string {
  const diff = date.getTime() - Date.now();
  if (diff <= 0) return t("ready now");
  return t("in {0}", formatDuration(diff));
}

function formatDuration(ms: number): string {
  const totalMinutes = Math.max(1, Math.round(ms / 60_000));
  if (totalMinutes < 60) return t("{0}m", totalMinutes);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes ? t("{0}h {1}m", hours, minutes) : t("{0}h", hours);
}

function sanitizeBackend(
  agent: AgentKind,
  backend: ExecutionBackend,
): ExecutionBackend {
  if (!DOCKER_SANDBOX_ENABLED) return "host";
  return backend === "docker_sandbox" && agent !== "codex" ? "host" : backend;
}

function labelAgent(agent: AgentKind | null | undefined): string {
  switch (agent) {
    case "claude_code":
      return "Claude";
    case "model_api":
      return "Model API";
    case "codex":
      return "Codex";
    default:
      return t("Agent");
  }
}

function isActivityEvent(event: AgentThreadEvent): boolean {
  return (
    event.role === "tool" || event.role === "app" || event.role === "system"
  );
}

function activityIcon(event: AgentThreadEvent) {
  if (event.kind === "file_changed") return "repo" as const;
  if (event.kind === "token_usage") return "clock" as const;
  if (
    event.kind === "usage_limit" ||
    event.kind === "network_unavailable" ||
    event.kind === "error"
  )
    return "alert" as const;
  if (event.role === "tool") return "terminal" as const;
  return "agent" as const;
}

function activitySummary(event: AgentThreadEvent): string {
  const data = asRecord(event.data);
  if (event.kind === "tool_use") {
    const name = event.text ? humanize(event.text) : t("Tool");
    const path = toolPath(data?.input);
    const command = toolCommand(data?.input);
    if (path) return `${name} ${path}`;
    if (command) return `${name} ${command}`;
    return name;
  }
  if (event.kind === "tool_result") {
    return event.text ? t("Completed: {0}", event.text) : t("Tool completed");
  }
  if (event.kind === "file_changed") {
    return event.text ?? t("File changed");
  }
  if (event.kind === "token_usage") {
    return event.text ?? t("Token usage");
  }
  if (event.kind === "session_started") return t("Session started");
  if (event.kind === "session_ended")
    return t("Session {0}", String(event.text ?? "ended").toLowerCase());
  if (event.kind === "usage_limit") return event.text ?? t("Usage limit reached");
  if (event.kind === "network_unavailable")
    return event.text ?? t("Network unavailable");
  if (event.kind === "awaiting_approval")
    return event.text ?? t("Awaiting approval");
  if (event.kind === "error") return event.text ?? t("Error");
  return event.text ?? humanize(event.kind);
}

function activityDetail(event: AgentThreadEvent): string | null {
  const data = asRecord(event.data);
  if (!data) return null;
  const detail =
    typeof data.summary === "string"
      ? data.summary
      : data.input !== undefined
        ? JSON.stringify(publicToolData(data.input), null, 2)
        : JSON.stringify(publicToolData(data), null, 2);
  if (!detail || detail === "{}") return null;
  return truncateDetail(detail, 1800);
}

function publicToolData(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(publicToolData);
  const record = asRecord(value);
  if (!record) return value;
  const hidden = new Set([
    "prompt",
    "system_prompt",
    "systemPrompt",
    "developer_message",
    "developerMessage",
    "instructions",
  ]);
  return Object.fromEntries(
    Object.entries(record)
      .filter(([key]) => !hidden.has(key))
      .map(([key, child]) => [key, publicToolData(child)]),
  );
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : null;
}

function toolPath(value: unknown): string | null {
  const input = asRecord(value);
  const candidate =
    input?.file_path ?? input?.path ?? input?.filepath ?? input?.filename;
  return typeof candidate === "string" && candidate.trim()
    ? candidate.trim()
    : null;
}

function toolCommand(value: unknown): string | null {
  const input = asRecord(value);
  const candidate = input?.command;
  if (typeof candidate === "string") return truncateDetail(candidate, 120);
  if (Array.isArray(candidate)) return truncateDetail(candidate.join(" "), 120);
  return null;
}

function truncateDetail(value: string, max: number): string {
  return value.length <= max
    ? value
    : t("{0}\n\n[details truncated]", value.slice(0, max));
}

function humanize(value: string): string {
  return t(value
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" "));
}

function messageClass(role: string): string {
  if (role === "user") return "user";
  if (role === "assistant") return "assistant";
  return "system";
}

function defaultLimitPolicy(): LimitPolicy {
  return {
    auto_switch: true,
    switch_back: false,
    agent_priority: ["claude_code", "codex"],
    agent_profiles: [],
    accounts: [],
    resume_with_earliest: true,
    unknown_reset_retry_secs: 600,
    keep_awake: true,
  };
}

// Mirrors the daemon's built-in cloud policy defaults; only used before the
// first get_cloud_policy response arrives.
function defaultCloudPolicy(): CloudPolicy {
  return {
    enabled: false,
    continue_on_sleep: true,
    continue_on_shutdown: true,
    allow_cross_provider: false,
    provider_priority: ["claude_code", "codex"],
    checkpoint_interval_secs: 120,
    monitor_poll_secs: 30,
    stall_timeout_secs: 900,
    max_concurrent_cloud_runs: 2,
    codex_env_id: null,
    require_approval: false,
  };
}

function isActiveCloudRun(status: string): boolean {
  return status === "provisioning" || status === "running" || status === "stalled";
}

function defaultLocalModelPolicy(): LocalModelPolicy {
  return {
    auto_resume_cloud: true,
    use_local_fallback: true,
    switch_back_to_cloud: true,
    probe_interval_secs: 30,
    offline_grace_secs: 15,
    stable_successes: 2,
    ollama_base_url: "http://127.0.0.1:11434",
    lm_studio_base_url: "http://127.0.0.1:1234",
    lm_studio_api_token_configured: false,
    lm_studio_api_token: null,
    targets: [],
  };
}

function defaultSandboxPolicy(): SandboxPolicy {
  return {
    default_backend: "host",
    max_concurrent_sandboxes: 2,
    cpus: 2,
    memory: "4g",
    network_preset: "balanced",
    run_timeout_secs: 0,
    idle_timeout_secs: 0,
    stop_grace_secs: 10,
  };
}
