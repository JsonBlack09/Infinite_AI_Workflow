import { groupLabel } from "../accountGroups";
import { sessionBranches } from "../sessionBranches";
import * as fs from "fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { isAccountProvider, type AgentKind } from "../accountProviders";
import type { DialogAnswer, DialogRequest } from "../dialogs";
import { currentLocale, followsEditor, getLanguage, t, type Language } from "../i18n";
import { isLanguage } from "../languages";
import { configuredLanguage, loadLanguage, namespace } from "./preferences";
import * as vscode from "vscode";
import { paletteCommands } from "../palette";
import { signInBadge } from "./accountNotices";
import { inspectMarkdownLink, markdownImage, parseTarget } from "./markdownFiles";
import type { AgentThreadEvent, PermissionPolicy, WorkbenchSnapshot } from "./types";
import { TranscriptCache } from "./transcriptCache";
import { modelActions } from "../modelChat";
import { isModelChat, ModelChats } from "./modelChats";
import { needsLicense, UsageLicense } from "./usageLicense";
import { pickDefaultRepoIds, type ChatEditor, type WorkbenchController } from "./workbenchController";

const VIEW_ID = "multiagent.workbench";
const PINNED_FOLDERS_KEY = "multiagent.pinnedFolders";
const HIDDEN_FOLDERS_KEY = "multiagent.hiddenFolders";
const SESSION_GROUPS_KEY = "multiagent.sessionGroups";
export const CHAT_VIEW = "multiagent.chat";
export const SIDE_VIEW_IDS = [VIEW_ID];

/** Token streams arrive many times a second. The window animates between updates. */
const LIVE_EVENT_INTERVAL_MS = 60;

/**
 * A webview runs in a process of its own. When that process dies, VS Code shows
 * an empty gray area and tells nobody, so visible windows are asked for a sign
 * of life. Three unanswered questions in a row mean the window is gone.
 */
const PING_INTERVAL_MS = 10_000;
const UNANSWERED_LIMIT = 3;
/** A window that keeps dying is not opened again and again. */
const REOPEN_LIMIT = 3;
const REOPEN_PERIOD_MS = 10 * 60_000;

type ChatOptions = {
  initialDraft?: string;
  initialPermission?: PermissionPolicy;
  initialAgent?: AgentKind;
  initialAccountId?: string;
  column?: vscode.ViewColumn;
  preserveFocus?: boolean;
  review?: boolean;
  initialRepoIds?: string[];
  activeFile?: string;
};

type View = {
  initialDraft?: string;
  initialPermission?: PermissionPolicy;
  loginAttempt?: string;
  initialAgent?: ChatOptions["initialAgent"];
  initialAccountId?: string;
  webview: vscode.Webview;
  /** The view in a side bar or the panel area, `null` for the editor tab. */
  viewId: string | null;
  editor?: ChatEditor;
  initialRepoIds?: string[];
  activeFile?: string;
  panel?: vscode.WebviewPanel;
  known?: boolean;
  draft?: boolean;
  reviewRequested?: boolean;
  followContinuation?: boolean;
  isVisible(): boolean;
  /** Questions since the last message, or `null` before the page has loaded. */
  unanswered: number | null;
  /** The load of the transcript this view received in full. */
  transcriptKey: string | null;
  /** Updates were left out while the view was hidden. */
  stale: boolean;
  /** Only views in a side bar or the panel area can show a number on their icon. */
  setBadge?(badge: vscode.ViewBadge | undefined): void;
  disposables: vscode.Disposable[];
};

export class WorkbenchWebviewProvider implements vscode.WebviewViewProvider, vscode.Disposable {
  readonly license: UsageLicense;
  private readonly models: ModelChats;
  private readonly views = new Set<View>();
  private readonly disposables: vscode.Disposable[] = [];
  private readonly liveEvents = new Map<string, AgentThreadEvent>();
  private liveTimer: NodeJS.Timeout | null = null;
  private readonly pingTimer: NodeJS.Timeout;
  private reopened: number[] = [];
  private active?: View;
  private untitled = 0;
  private disposed = false;
  private badge: vscode.ViewBadge | undefined;
  /** The accounts page was asked for, but no window could show it yet. */
  private requestedSettings?: "general" | "accounts";
  private dialog?: { id: string; request: DialogRequest; resolve(value?: DialogAnswer): void; view?: View };

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly controller: WorkbenchController,
    private readonly output: Pick<vscode.OutputChannel, "appendLine">
  ) {
    this.license = new UsageLicense(context);
    this.models = new ModelChats(context, () => {
      const snapshot = this.controller.currentSnapshot;
      if (!snapshot || this.disposed) return;
      for (const view of this.views) this.postSnapshot(view, snapshot);
    });
    this.pingTimer = setInterval(() => this.checkViews(), PING_INTERVAL_MS);
    this.pingTimer.unref();
    controller.askDialog = request => this.askDialog(request);
    this.disposables.push(
      controller.onSnapshot((snapshot) => {
        this.flushLiveEvents();
        this.updateBadge();
        this.followContinuations(snapshot);
        for (const view of this.views) this.postSnapshot(view, snapshot);
      }),
      controller.onDetectionUpdate((patch) => {
        this.updateBadge();
        this.postVisible({ type: "detectionUpdate", patch });
      }),
      controller.onShowAccounts(() => void this.showSettings("accounts")),
      controller.onThreadEvent((event) => this.queueLiveEvent(event))
    );
  }

  resolveWebviewView(webviewView: vscode.WebviewView): void {
    const view = this.setupWebview(webviewView.webview, webviewView.viewType, () => webviewView.visible);
    view.setBadge = (badge) => { webviewView.badge = badge; };
    if (this.badge) view.setBadge(this.badge);
    view.disposables.push(webviewView.onDidChangeVisibility(() => this.catchUp(view)));
    webviewView.onDidDispose(() => this.removeView(view));
  }

  private updateBadge(): void {
    const badge = signInBadge(this.controller.currentSnapshot?.providerAccounts ?? []);
    if (badge?.tooltip === this.badge?.tooltip) return;
    this.badge = badge;
    for (const view of this.views) view.setBadge?.(badge);
  }

  /** Prefer the active chat. The sidebar can host the same dialogs without an open chat. */
  async showSettings(section: "general" | "accounts" = "general"): Promise<void> {
    this.requestedSettings = section;
    this.deliverPendingDialogs();
    if (this.requestedSettings) await vscode.commands.executeCommand(`${VIEW_ID}.focus`);
    this.deliverPendingDialogs();
  }

  private deliverPendingDialogs(): void {
    // A page that has not loaded yet asks for its content when it is ready.
    const view = [...this.views].find((item) => item.panel?.active && item.isVisible() && item.unanswered !== null)
      ?? [...this.views].find((item) => item.isVisible() && item.unanswered !== null);
    if (!view) return;
    if (this.dialog && !this.dialog.view) {
      this.dialog.view = view;
      this.post(view, { type: "dialog", id: this.dialog.id, request: this.dialog.request });
    }
    if (!this.requestedSettings || this.dialog) return;
    const section = this.requestedSettings;
    this.requestedSettings = undefined;
    this.post(view, section === "general" ? { type: "showSettings" } : { type: "showAccounts" });
  }

  private askDialog(request: DialogRequest): Promise<DialogAnswer | undefined> {
    if (this.dialog || this.disposed) return Promise.resolve(undefined);
    return new Promise((resolve, reject) => {
      const id = randomUUID();
      this.dialog = { request, id, resolve };
      this.deliverPendingDialogs();
      if (!this.dialog.view) void vscode.commands.executeCommand(VIEW_ID + ".focus").then(
        () => this.deliverPendingDialogs(),
        error => { if (this.dialog?.id === id) { this.dialog = undefined; reject(error); } },
      );
    });
  }

  changeLanguage(language: Language): void {
    const previous = t("New chat");
    loadLanguage(this.context.extensionPath, language);
    for (const view of this.views) {
      this.post(view, { type: "language", ...currentLocale() });
      if (view.panel && !view.editor?.threadId) {
        const suffix = view.panel.title.slice(previous.length);
        if (view.panel.title.startsWith(previous) && /^\s*\d*$/.test(suffix)) {
          view.panel.title = t("New chat") + suffix;
        }
      }
    }
  }

  openPanel(): void {
    const current = this.active ?? [...this.views].find((view) => view.panel);
    if (current?.panel) current.panel.reveal();
    else this.openChat(this.controller.currentSnapshot?.selectedThreadId ?? null);
  }

  openChat(threadId: string | null, options: ChatOptions = {}): void {
    if (this.disposed) return;
    const { column = vscode.ViewColumn.Active, preserveFocus = false, review } = options;
    const existing = threadId && [...this.views].find((item) => item.editor?.threadId === threadId);
    if (existing && existing.panel) {
      existing.panel.reveal(existing.panel.viewColumn, preserveFocus);
      if (threadId?.startsWith("claude-cloud:")) void this.models.loadCloudChat(threadId);
      if (review) this.requestReview(existing);
      return;
    }
    const thread = this.controller.currentSnapshot?.threads.find((item) => item.id === threadId);
    const title = thread?.title || (threadId ? "Infinite AI Workflow" : t("New chat") + (++this.untitled > 1 ? " " + this.untitled : ""));
    // The active text editor disappears as soon as the webview takes focus.
    const activeFile = vscode.window.activeTextEditor?.document.uri.fsPath;
    const panel = vscode.window.createWebviewPanel(CHAT_VIEW, title, { viewColumn: column, preserveFocus }, {
      enableScripts: true, retainContextWhenHidden: true,
    });
    this.attachPanel(panel, threadId, { activeFile, ...options });
    if (threadId?.startsWith("claude-cloud:")) void this.models.loadCloudChat(threadId);
  }

  restorePanel(panel: vscode.WebviewPanel, state: unknown): void {
    const saved = state as { threadId?: unknown; followContinuation?: boolean } | undefined;
    const id = saved?.threadId;
    this.attachPanel(panel, typeof id === "string" && id ? id : null, {}, saved?.followContinuation);
  }

  private attachPanel(panel: vscode.WebviewPanel, threadId: string | null, options: ChatOptions, follow?: boolean): void {
    panel.iconPath = vscode.Uri.joinPath(this.context.extensionUri, "media", "icon.png");
    const view = this.setupWebview(panel.webview, null, () => panel.visible);
    view.panel = panel;
    view.reviewRequested = options.review;
    view.initialRepoIds = options.initialRepoIds;
    view.activeFile = options.activeFile;
    view.initialDraft = options.initialDraft;
    view.initialPermission = options.initialPermission;
    view.initialAgent = options.initialAgent;
    view.initialAccountId = options.initialAccountId;
    const thread = this.controller.currentSnapshot?.threads.find(t => t.id === threadId);
    view.followContinuation = follow ?? (!threadId || (!!thread && thread.handoff_state !== "continued"));
    view.editor = { threadId, transcript: new TranscriptCache(), details: null, visible: view.isVisible, queue: Promise.resolve() };
    if (!isModelChat(threadId)) view.disposables.push(this.controller.watchEditor(view.editor));
    view.disposables.push(panel.onDidChangeViewState(() => {
      if (!this.views.has(view)) return;
      if (panel.active) this.focus(view);
      this.catchUp(view);
    }));
    panel.onDidDispose(() => {
      if (this.active === view) this.active = undefined;
      // Only a user closing the last editor dismisses a live MCP request.
      // Hidden tabs and webview recovery must keep waiting for the user.
      const editor = view.editor;
      if (this.views.has(view) && editor?.threadId &&
          ![...this.views].some(other => other !== view && other.editor?.threadId === editor.threadId)) {
        for (const prompt of editor.details?.questions ?? []) {
          if (prompt.questions[0]?.mcp && prompt.thread_id === editor.threadId) {
            void this.controller.handleMessage({ type: "dismissQuestions", threadId: editor.threadId,
              id: prompt.id }, undefined, editor);
            break;
          }
        }
      }
      this.removeView(view);
      this.updateSidebar();
    });
    if (panel.active) this.focus(view);
  }

  private focus(view: View): void {
    this.active = view;
    if (!isModelChat(view.editor!.threadId)) void this.controller.selectThread(view.editor!.threadId);
    this.updateSidebar();
  }

  /** Automatic switches replace the conversation inside the existing editor.
   * A historical part opened explicitly stays available for reading. */
  private followContinuations(snapshot: WorkbenchSnapshot): void {
    if (!snapshot.trusted || snapshot.loadState !== "ready") return;
    const children = new Map(snapshot.threads.flatMap(t => t.continued_from ? [[t.continued_from, t] as const] : []));
    if (!children.size) return;
    let refresh = false;
    for (const view of this.views) {
      const editor = view.editor;
      if (!editor?.threadId || !view.followContinuation || !view.panel) continue;
      let next = children.get(editor.threadId);
      if (!next) continue;
      // The service may already have switched several times since the last snapshot.
      const seen = new Set([editor.threadId]);
      while (next && next.handoff_state === "continued" && !seen.has(next.id)) {
        seen.add(next.id);
        next = children.get(next.id);
      }
      if (!next || seen.has(next.id)) continue;
      if ([...this.views].some(other => other !== view && other.editor?.threadId === next.id)) {
        view.followContinuation = false;
        continue;
      }
      editor.threadId = next.id;
      editor.details = null;
      editor.transcript.invalidate();
      editor.models = undefined;
      view.transcriptKey = null;
      view.reviewRequested = false;
      view.stale = true;
      if (this.active === view) void this.controller.selectThread(next.id);
      refresh ||= view.isVisible();
    }
    // Hidden tabs load the new tail when shown. Never reveal or dispose a panel here.
    if (refresh) void this.controller.refresh();
  }

  private requestReview(view: View): void {
    view.reviewRequested = true;
    if (view.unanswered !== null && view.editor?.threadId) {
      view.reviewRequested = false;
      void this.post(view, { type: "showReview", threadId: view.editor.threadId });
    }
  }

  private updateSidebar(): void {
    const snapshot = this.controller.currentSnapshot;
    if (!snapshot || this.disposed) return;
    for (const view of this.views) if (view.viewId) this.postSnapshot(view, snapshot);
  }

  dispose(): void {
    this.dialog?.resolve();
    this.dialog = undefined;
    this.disposed = true;
    this.models.dispose();
    clearInterval(this.pingTimer);
    if (this.liveTimer) clearTimeout(this.liveTimer);
    this.liveTimer = null;
    for (const disposable of this.disposables) disposable.dispose();
    for (const view of [...this.views]) {
      view.panel?.dispose();
      this.removeView(view);
    }
  }

  /**
   * Send what changed. The transcript is by far the largest part of a snapshot,
   * so a view gets it once and follows the live events from there.
   */
  private postSnapshot(view: View, snapshot: WorkbenchSnapshot): void {
    if (!this.views.has(view)) return;
    snapshot = this.models.decorate(snapshot);
    const editor = view.editor;
    const threadId = editor?.threadId ?? null;
    if (threadId && view.panel && snapshot.loadState === "ready" && snapshot.trusted) {
      const thread = snapshot.threads.find((item) => item.id === threadId);
      if (!thread) {
        // A refresh started before the first submit may not know this chat yet.
        if (view.known) view.panel.dispose();
        else if (isModelChat(threadId)) {
          this.post(view, { type: "snapshot", snapshot: { ...snapshot, selectedThreadId: null, details: null, error: t("Reopen the chat from the sidebar.") } });
        }
        return;
      }
      view.known = true;
      if (thread.handoff_state !== "continued") view.followContinuation = true;
      if (thread.title && view.panel.title !== thread.title) view.panel.title = thread.title;
    }
    if (!view.isVisible()) { view.stale = true; return; }
    view.stale = false;
    if (!editor) {
      const drafts = [...this.views].flatMap((item) => item.draft && item.editor?.threadId ? [item.editor.threadId] : []);
      const selectedThreadId = this.active?.editor ? this.active.editor.threadId : snapshot.selectedThreadId;
      const sessionGroups = this.context.workspaceState.get(SESSION_GROUPS_KEY, []);
      this.post(view, { type: "snapshot", snapshot: { ...snapshot, selectedThreadId, sessionGroups, details: null }, drafts });
      return;
    }
    const modelChat = isModelChat(threadId);
    let details = snapshot.trusted && threadId ? (modelChat ? this.models.details(threadId) : editor.details) : null;
    if (threadId && snapshot.trusted && snapshot.loadState === "ready" && !details) return;
    if (details && !modelChat) {
      if (editor.transcript.isCurrent(threadId, view.transcriptKey)) {
        details = { ...details, events: [], transcript: "unchanged" };
      } else {
        const tail = editor.transcript.tail(threadId);
        view.transcriptKey = tail?.key ?? null;
        details = tail
          ? { ...details, events: tail.events, transcript: "tail", hasEarlierEvents: tail.hasEarlier }
          : { ...details, events: [], transcript: "unchanged" };
      }
    } else view.transcriptKey = null;
    // The first snapshot can predate the folder picker. Never substitute a different project.
    if (!threadId && !view.initialRepoIds && snapshot.repos.length && vscode.workspace.workspaceFolders?.length) {
      // Keep this draft in its original project even if the user later edits another folder.
      const match = pickDefaultRepoIds(snapshot.repos, undefined, view.activeFile ?? "");
      if (match.length) view.initialRepoIds = match;
    }
    const initial = threadId ? undefined : view.initialRepoIds;
    const defaultRepoIds = initial
      ? (initial.every(id => snapshot.repos.some(repo => repo.id === id)) ? initial : [])
      : snapshot.defaultRepoIds;
    const pinnedRepoIds = this.context.workspaceState.get<string[]>(PINNED_FOLDERS_KEY, []);
    const hiddenRepoIds = this.context.workspaceState.get<string[]>(HIDDEN_FOLDERS_KEY, []);
    this.post(view, { type: "snapshot", snapshot: {
      ...snapshot, sessionGroups: this.context.workspaceState.get(SESSION_GROUPS_KEY, []), selectedThreadId: threadId, details, modelSelections: editor.models,
      defaultRepoIds, explicitFolderChoice: !!initial, hiddenRepoIds, pinnedRepoIds, initialAgent: threadId ? undefined : view.initialAgent,
      initialAccountId: threadId ? undefined : view.initialAccountId,
      initialPermission: threadId ? undefined : view.initialPermission,
    } });
    if (view.reviewRequested) this.requestReview(view);
  }

  private queueLiveEvent(event: AgentThreadEvent): void {
    this.liveEvents.set(event.thread_id + ":" + event.id, event);
    this.liveTimer ??= setTimeout(() => this.flushLiveEvents(), LIVE_EVENT_INTERVAL_MS);
  }

  private flushLiveEvents(): void {
    if (this.liveTimer) clearTimeout(this.liveTimer);
    this.liveTimer = null;
    if (!this.liveEvents.size) return;
    const events = [...this.liveEvents.values()];
    this.liveEvents.clear();
    for (const view of this.views) {
      const id = view.editor?.threadId;
      if (!id) continue;
      const matching = events.filter((event) => event.thread_id === id);
      if (!matching.length) continue;
      if (view.isVisible()) void this.post(view, { type: "threadEvents", events: matching });
      else { view.stale = true; view.transcriptKey = null; }
    }
  }

  /** Hidden views keep their page but do no work. They catch up when shown. */
  private postVisible(message: unknown): void {
    for (const view of this.views) {
      if (view.isVisible()) {
        this.post(view, message);
      } else {
        view.stale = true;
      }
    }
  }

  private catchUp(view: View): void {
    if (!view.isVisible()) return;
    if (this.requestedSettings || (this.dialog && !this.dialog.view)) this.deliverPendingDialogs();
    if (!view.stale) return;
    const snapshot = this.controller.currentSnapshot;
    if (snapshot) this.postSnapshot(view, snapshot);
    if (view.editor) void this.controller.refresh();
  }

  private checkViews(): void {
    for (const view of [...this.views]) {
      if (view.unanswered === null || !view.isVisible()) {
        // A hidden window may be paused, and a page that never loaded cannot
        // answer. Neither says anything about its process.
        if (view.unanswered !== null) view.unanswered = 0;
      } else if (view.unanswered >= UNANSWERED_LIMIT) {
        void this.reopen(view).catch((error) =>
          this.output.appendLine(`[window] could not open it again: ${String(error)}`)
        );
      } else {
        view.unanswered += 1;
        this.post(view, { type: "ping" });
      }
    }
  }

  /** Replace a dead window. The keyboard focus stays where the user is working. */
  private async reopen(view: View): Promise<void> {
    const column = view.panel?.viewColumn;
    const threadId = view.editor?.threadId ?? null;
    const options = { column, preserveFocus: true, initialRepoIds: view.initialRepoIds, initialAgent: view.initialAgent, initialAccountId: view.initialAccountId };
    this.removeView(view);
    // At the restart limit the user may dismiss the warning. A subsequent
    // Open Panel command must create a working tab instead of revealing this one.
    view.panel?.dispose();
    this.output.appendLine(`[window] ${view.viewId ?? t("editor tab")} stopped responding`);

    const now = Date.now();
    this.reopened = this.reopened.filter((at) => now - at < REOPEN_PERIOD_MS);
    if (this.reopened.length >= REOPEN_LIMIT) {
      const open = t("Open in Editor");
      const picked = await vscode.window.showWarningMessage(
        t("The Infinite AI Workflow window keeps closing unexpectedly. Your tasks continue in the background."),
        open
      );
      if (picked === open) this.openChat(threadId, options);
      return;
    }
    this.reopened.push(now);

    if (!view.viewId) {
      this.openChat(threadId, options);
      return;
    }
    // VS Code keeps the dead page as long as the view exists. Leaving the view
    // out for a moment makes it ask this provider for a new one.
    await setViewHidden(view.viewId, true);
    await new Promise((resolve) => setTimeout(resolve, 250));
    await setViewHidden(view.viewId, false);
    await new Promise((resolve) => setTimeout(resolve, 250));
    if (!this.disposed) await vscode.commands.executeCommand(`${view.viewId}.focus`, { preserveFocus: true });
  }

  // Draft text lives only in the source editor. Never send it through the sidebar.
  private async readContextDraft(source: View, threadId: string): Promise<string> {
    const requestId = randomUUID();
    const unavailable = new Error(t("Reopen the chat from the sidebar."));
    let subscription: vscode.Disposable | undefined;
    let timer: NodeJS.Timeout | undefined;
    try {
      return await new Promise<string>((resolve, reject) => {
        subscription = source.webview.onDidReceiveMessage(reply => {
          if (reply?.type !== "contextDraftText" || reply.requestId !== requestId) return;
          if (source.editor?.threadId === threadId && typeof reply.text === "string") resolve(reply.text);
          else reject(unavailable);
        });
        timer = setTimeout(() => reject(unavailable), 5000);
        void source.webview.postMessage({ type: "readContextDraft", threadId, requestId })
          .then(sent => { if (!sent) reject(unavailable); }, reject);
      });
    } finally {
      clearTimeout(timer);
      subscription?.dispose();
    }
  }

  private async newSessionWithContext(view: View, id: string): Promise<void> {
    const available = () => {
      const snapshot = this.controller.currentSnapshot;
      return snapshot?.trusted && snapshot.threads.some(thread => thread.id === id && !thread.modelChat);
    };
    if (!id || typeof id !== "string" || isModelChat(id) || !available()) {
      throw new Error(t("This chat is no longer available."));
    }
    const source = [...this.views].find(item => item.editor?.threadId === id && item.draft);
    const [options, draft] = await Promise.all([
      this.controller.contextDraft(id),
      source ? this.readContextDraft(source, id) : "",
    ]);
    if (!this.views.has(view)) return;
    if (!available() || (source && source.editor?.threadId !== id)) {
      throw new Error(t("This chat is no longer available."));
    }
    this.openChat(null, { ...options, initialDraft: options.initialDraft + draft });
  }

  private async post(view: View, message: unknown): Promise<void> {
    if (!this.views.has(view)) return;
    try {
      if (await view.webview.postMessage(message)) return;
    } catch (error) {
      if (!this.views.has(view)) return;
      this.output.appendLine(`[window] could not deliver an update: ${String(error)}`);
    }
    // Visibility can change between the check and delivery. A missed update
    // means the next snapshot must include the actual transcript.
    view.transcriptKey = null;
    view.stale = true;
  }

  private removeView(view: View): void {
    if (view.loginAttempt) this.models.cancelSignIn(view.loginAttempt);
    if (this.dialog?.view === view) {
      this.dialog.resolve();
      this.dialog = undefined;
    }
    this.views.delete(view);
    for (const disposable of view.disposables) disposable.dispose();
    view.disposables = [];
  }

  private async markdownFile(view: View, message: { type: string; path: string; id?: number; action?: string }): Promise<void> {
    const snapshot = this.controller.currentSnapshot;
    const editor = view.editor;
    const trusted = editor && snapshot?.trusted && vscode.workspace.isTrusted;
    const roots: string[] = [];
    if (trusted) {
      for (const repo of editor.details?.repos ?? []) {
        const folder = repo.worktree_path || snapshot.repos.find(item => item.id === repo.repo_id)?.local_path;
        if (folder) roots.push(folder);
      }
      if (!editor.details?.repos?.length) {
        for (const { uri } of vscode.workspace.workspaceFolders ?? []) {
          if (uri.scheme === "file") roots.push(uri.fsPath);
        }
      }
    }
    if (message.type === "markdownImage") {
      const src = trusted ? await markdownImage(message.path, roots) : undefined;
      return this.post(view, { type: "markdownImage", id: message.id, src });
    }
    if (!editor) return;
    try {
      // An absolute path already displayed in a message can be copied without
      // any filesystem access, even if the file no longer exists.
      const parsed = message.action === "copyPath" && parseTarget(message.path);
      if (parsed && path.isAbsolute(parsed.name)) {
        await vscode.env.clipboard.writeText(path.normalize(parsed.name));
        return;
      }
      if (!trusted) {
        void vscode.window.showWarningMessage(t("This workspace is not trusted."));
        return;
      }
      const target = await inspectMarkdownLink(message.path, roots);
      if ("error" in target) {
        const reason = target.error === "missing" ? t("File not found") :
          target.error === "invalid" ? t("Invalid path") : t("Path unavailable");
        void vscode.window.showWarningMessage(reason + "\n" + target.path);
        return;
      }
      const { file, line, column, directory, external, html } = target;
      const uri = vscode.Uri.file(file);
      let action = message.action ?? "open";
      if (action === "browser" && !html) {
        void vscode.window.showWarningMessage(t("Only HTML files can be opened in the browser."));
        return;
      }
      if (external) {
        const confirm = action === "copyPath" ? t("Copy file path") : action === "reveal" ? t("Show in folder") :
          action === "browser" ? t("Open in browser") : t("Open once");
        const answer = await vscode.window.showWarningMessage(t("Outside the chat folder"), { modal: true, detail: file }, confirm);
        if (answer !== confirm) return;
      }
      if (html && action === "open") {
        const editorLabel = t("Open in Editor"), browser = t("Open in browser");
        const choice = await vscode.window.showInformationMessage(t("Open") + " HTML", { modal: true, detail: file }, editorLabel, browser);
        if (!choice) return;
        action = choice === browser ? "browser" : "open";
      }
      if (!vscode.workspace.isTrusted || !this.controller.currentSnapshot?.trusted) return;
      if ((external || html) && await fs.promises.realpath(file) !== file) {
        void vscode.window.showWarningMessage(t("Path unavailable") + "\n" + file);
        return;
      }
      if (action === "editor") action = "open";
      if (directory && action === "open") {
        if (!await vscode.env.openExternal(uri)) {
          void vscode.window.showWarningMessage(t("Path unavailable") + "\n" + file);
        }
        return;
      }
      switch (action) {
        case "copyPath":
          await vscode.env.clipboard.writeText(file);
          return;
        case "reveal":
          await vscode.commands.executeCommand("revealFileInOS", uri);
          return;
        case "browser":
          if (!await vscode.env.openExternal(uri)) {
            void vscode.window.showWarningMessage(t("Could not open this HTML file in the browser."));
          }
          return;
        case "open": {
          const selection = line ? new vscode.Range(line - 1, column - 1, line - 1, column - 1) : undefined;
          await vscode.commands.executeCommand("vscode.open", uri, { selection, preview: true });
        }
      }
    } catch {
      void vscode.window.showWarningMessage(t("Could not complete the requested file action.") + "\n" + message.path);
    }
  }

  private setupWebview(webview: vscode.Webview, viewId: string | null, isVisible: () => boolean): View {
    const view: View = { webview, viewId, isVisible, unanswered: null, transcriptKey: null, stale: false, disposables: [] };
    webview.options = {
      enableScripts: true,
      localResourceRoots: [
        vscode.Uri.joinPath(this.context.extensionUri, "dist", "webview"),
        vscode.Uri.joinPath(this.context.extensionUri, "media"),
      ],
    };
    this.views.add(view);
    view.disposables.push(
      webview.onDidReceiveMessage(async (message) => {
        view.unanswered = 0;
        if (message?.type === "pong") return;
        if (message && needsLicense(message) && !this.license.confirmed) {
          // Don't start a stale request after the webview's 90-second deadline.
          const started = Date.now();
          const accepted = await this.license.manage().catch(() => false);
          if (!this.views.has(view)) return;
          if (!accepted || Date.now() - started >= 80_000) {
            const error = t("License confirmation required.");
            return this.post(view, message.requestId
              ? { type: "operationResult", requestId: message.requestId, error }
              : { type: "error", message: error });
          }
        }
        if (message?.type === "dialogAnswer") {
          if (this.dialog?.view === view && this.dialog.id === message.id) {
            this.dialog.resolve(message.answer);
            this.dialog = undefined;
            this.deliverPendingDialogs();
          }
          return;
        }
        if (message?.type === "setLanguage") {
          if (message.language !== "auto" && !isLanguage(message.language)) return;
          return vscode.workspace.getConfiguration(namespace).update("language", message.language, vscode.ConfigurationTarget.Global)
            .then(() => {
              const selected = configuredLanguage();
              if (selected !== getLanguage() || followsEditor() !== (message.language === "auto")) this.changeLanguage(selected);
            }, error => {
              this.post(view, { type: "language", ...currentLocale() });
              this.post(view, { type: "error", message: String(error) });
            });
        }
        if (message?.type === "paletteCommand") {
          const commands = paletteCommands(this.context.extension.packageJSON.contributes);
          const item = commands.find(entry => entry.command === message.command);
          if (!item || (item.enablement === "isWorkspaceTrusted" && !vscode.workspace.isTrusted)) return;
          return vscode.commands.executeCommand(item.command).then(undefined, error =>
            this.post(view, { type: "error", message: String(error) }));
        }
        if (message?.type === "markdownImage" || message?.type === "openMarkdownFile") {
          return this.markdownFile(view, message);
        }
        if (message?.type === "setAccountGroups" && Array.isArray(message.groups)) {
          const folders = this.context.workspaceState.get<{ accountGroupId?: string }[]>(SESSION_GROUPS_KEY, []);
          if (folders.some(f => f.accountGroupId && !message.groups.some((g: { id: string }) => g?.id === f.accountGroupId))) {
            return this.post(view, { type: "operationResult", requestId: message.requestId, error: groupLabel("bound") });
          }
        }
        if (message?.type === "setSessionGroups" && viewId) {
          return this.saveSessionGroups(view, message.groups, message.requestId);
        }
        if (message?.type === "draftState") {
          if (view.editor && view.draft !== !!message.occupied) {
            view.draft = !!message.occupied;
            this.updateSidebar();
          }
          return;
        }
        if ((message?.type === "hideFolder" || message?.type === "pinFolder") && view.editor) {
          const snapshot = this.controller.currentSnapshot;
          const id = message.repoId;
          if (!snapshot?.trusted || !snapshot.repos.some(r => r.id === id && r.local_path)) return;
          const hide = message.type === "hideFolder";
          const state = this.context.workspaceState;
          const pinned = new Set(state.get<string[]>(PINNED_FOLDERS_KEY, []));
          const hidden = new Set(state.get<string[]>(HIDDEN_FOLDERS_KEY, []));
          if (hide) hidden.add(id);
          if (!hide && message.pinned === true) {
            pinned.add(id);
            hidden.delete(id);
          } else pinned.delete(id);
          try {
            await Promise.all([state.update(PINNED_FOLDERS_KEY, [...pinned]), state.update(HIDDEN_FOLDERS_KEY, [...hidden])]);
            const latest = this.controller.currentSnapshot;
            if (latest) for (const item of this.views) if (item.editor) this.postSnapshot(item, latest);
          } catch (error) {
            this.post(view, { type: "error", message: String(error) });
          }
          return;
        }
        if (message?.type === "contextDraftText") return;
        if (message?.type === "newSessionWithContext") {
          const { requestId, threadId } = message;
          return this.newSessionWithContext(view, threadId).then(
            () => this.post(view, { type: "operationResult", requestId }),
            reason => this.post(view, { type: "operationResult", requestId,
              error: reason instanceof Error ? reason.message : String(reason) }),
          );
        }
        if (message?.type === "newSession" && message.repoIds !== undefined) {
          const snapshot = this.controller.currentSnapshot;
          const ids: unknown[] = Array.isArray(message.repoIds) ? message.repoIds : [];
          const repo = snapshot?.repos.find(repo => repo.id === ids[0] && repo.local_path);
          if (!view.editor || !snapshot?.trusted || snapshot.collaboration?.role === "member" || ids.length !== 1 || !repo) {
            this.post(view, { type: "error", message: t("Folder selection changed. Choose the folders again.") });
            return;
          }
          this.openChat(null, { initialRepoIds: [repo.id] });
          return;
        }
        if (message?.type === "newSession" || message?.type === "selectThread") {
          const initialAgent = message.type === "newSession" && isAccountProvider(message.agent)
            ? message.agent : undefined;
          const initialAccountId = initialAgent && typeof message.accountId === "string" ? message.accountId : undefined;
          this.openChat(message.type === "newSession" ? null : message.threadId, { review: message.review, initialAgent, initialAccountId });
          return;
        }
        if (modelActions.has(message?.type) || (isModelChat(message?.threadId) &&
          ["deleteThread", "renameThread", "stopThread", "exportChat", "setAutopilot", "editAutopilot"].includes(message.type))) {
          if (message.type === "browserSignIn") view.loginAttempt = message.attempt;
          return this.models.handle(message, view.editor?.threadId, id => this.openChat(id)).then(
            value => { if (message.requestId) return this.post(view, { type: "operationResult", requestId: message.requestId, value }); },
            reason => {
              const error = reason instanceof Error ? reason.message : t("Connection unavailable.");
              return this.post(view, message.requestId ? { type: "operationResult", requestId: message.requestId, error } : { type: "error", message: error });
            },
          );
        }
        if (message?.type === "submit" && !view.editor) return;
        if (message?.type === "reload") {
          if (this.dialog?.view === view) this.dialog.view = undefined;
          this.output.appendLine(`[window] loading it again: ${String(message.reason).slice(0, 200)}`);
          view.unanswered = null;
          webview.html = this.html(webview, !!viewId);
          return;
        }
        // A page that has just loaded holds nothing yet.
        if (message?.type === "ready") {
          view.transcriptKey = null;
          if (view.initialDraft && !view.editor?.threadId) {
            void this.post(view, { type: "contextDraft", text: view.initialDraft });
            view.initialDraft = undefined;
          }
          if (message.language && (message.language !== getLanguage() || message.auto !== followsEditor())) this.post(view, { type: "language", ...currentLocale() });
        }
        void this.controller.handleMessage(message, (response) => {
          if (!this.views.has(view)) return;
          const reply = response as { type?: string; snapshot?: WorkbenchSnapshot; repo?: { id: string } };
          // The sidebar always starts a separate draft in the chosen folder.
          if (viewId && reply.type === "repoConnected" && reply.repo) {
            this.openChat(null, { initialRepoIds: [reply.repo.id] });
            return;
          }
          if (reply.type === "threadBound") {
            if (view.panel?.active) this.focus(view);
            return;
          }
          if (reply.type === "snapshot" && reply.snapshot) this.postSnapshot(view, reply.snapshot);
          else this.post(view, response);
        }, view.editor);
        if (message?.type === "ready") this.deliverPendingDialogs();
      })
    );
    webview.html = this.html(webview, !!viewId);
    return view;
  }

  private async saveSessionGroups(view: View, groups: unknown, requestId: string): Promise<void> {
    let error: string | null = null;
    try {
      if (!Array.isArray(groups) || !groups.every(group => group && typeof group.name === "string"
        && group.name.trim() && group.name.length <= 80 && Array.isArray(group.threadIds)
        && group.threadIds.every((id: unknown) => typeof id === "string"))) {
        throw new Error(t("Invalid session groups."));
      }
      const names = groups.map(group => group.name.trim().toLowerCase());
      const ids = groups.flatMap(group => group.threadIds);
      if (new Set(names).size !== names.length || new Set(ids).size !== ids.length) {
        throw new Error(t("Duplicate group name or session."));
      }
      type Folder = { name: string; threadIds: string[]; accountGroupId?: string; id?: string };
      const previous = this.context.workspaceState.get<Folder[]>(SESSION_GROUPS_KEY, []);
      const next: Folder[] = groups.map(({ name, threadIds, id, accountGroupId }) =>
        ({ id: id || randomUUID(), name: name.trim(), threadIds, ...(accountGroupId && { accountGroupId }) }));
      if (new Set(next.map(g => g.id)).size !== next.length || next.some(folder => folder.accountGroupId &&
        !this.controller.currentSnapshot?.limitPolicy?.account_groups?.some(g => g.id === folder.accountGroupId))) {
        throw new Error(t("Invalid session groups."));
      }
      const changes = new Map<string, string>();
      const threads = this.controller.currentSnapshot?.threads ?? [];
      const branches = sessionBranches(threads);
      const bindings = (folders: Folder[]) => new Map(folders.flatMap(folder => folder.threadIds.map(id =>
        [branches.get(id)?.head.id ?? id, folder.accountGroupId] as const)));
      const before = bindings(previous), after = bindings(next);
      for (const thread of threads) {
        if (!thread.modelChat && thread.handoff_state !== "continued" && before.get(thread.id) !== after.get(thread.id))
          changes.set(thread.id, after.get(thread.id) ?? "");
      }
      if (changes.size) await this.controller.bindChatGroups(changes);
      await this.context.workspaceState.update(SESSION_GROUPS_KEY, next);
      this.updateSidebar();
      if (changes.size) await this.controller.refresh();
    } catch (reason) {
      error = reason instanceof Error ? reason.message : String(reason);
    }
    this.post(view, { type: "operationResult", requestId, error });
  }

  private html(webview: vscode.Webview, sidebar: boolean): string {
    const nonce = randomUUID();
    const scriptPath = vscode.Uri.joinPath(this.context.extensionUri, "dist", "webview", "assets", "index.js");
    const stylePath = vscode.Uri.joinPath(this.context.extensionUri, "dist", "webview", "assets", "index.css");
    // The bundle filenames are stable, so VS Code's webview cache would keep
    // serving a stale build after a rebuild + reload. Bust the cache by tagging
    // each URL with the file's mtime — it changes only when the bundle changes.
    const scriptUri = webview.asWebviewUri(scriptPath).with({ query: `v=${assetVersion(scriptPath)}` });
    const styleUri = webview.asWebviewUri(stylePath).with({ query: `v=${assetVersion(stylePath)}` });
    const iconPath = vscode.Uri.joinPath(this.context.extensionUri, "media", "icon.png");
    const iconUri = webview.asWebviewUri(iconPath).with({ query: `v=${assetVersion(iconPath)}` });
    const csp = [
      "default-src 'none'",
      `img-src ${webview.cspSource} data: https://files.openai.com`,
      `style-src ${webview.cspSource} 'nonce-${nonce}'`,
      `script-src 'nonce-${nonce}'`,
      `font-src ${webview.cspSource}`,
    ].join("; ");

    return /* html */ `<!doctype html>
<html lang="${getLanguage()}">
  <head>
    <meta charset="UTF-8">
    <meta http-equiv="Content-Security-Policy" content="${csp}">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <link nonce="${nonce}" rel="stylesheet" href="${styleUri}">
    <title>Infinite AI Workflow</title>
  </head>
  <body>
    <div id="root" data-view="${sidebar ? "sidebar" : "editor"}" data-icon="${iconUri}"></div>
    <script nonce="${nonce}" type="application/json" id="octoai-locale">${JSON.stringify(currentLocale()).replaceAll("<", "\\u003c")}</script>
    <script nonce="${nonce}" type="module" src="${scriptUri}"></script>
  </body>
</html>`;
  }
}

function assetVersion(uri: vscode.Uri): string {
  try {
    return String(Math.floor(fs.statSync(uri.fsPath).mtimeMs));
  } catch {
    return "0";
  }
}


/** See the `when` clauses of the views in package.json. */
export function setViewHidden(viewId: string, hidden: boolean): Thenable<unknown> {
  return vscode.commands.executeCommand("setContext", `${viewId}.reopening`, hidden);
}
