import * as fs from "fs";
import * as vscode from "vscode";
import { signInBadge } from "./accountNotices";
import { markdownImage, resolveMarkdownFile } from "./markdownFiles";
import type { AgentThreadEvent, WorkbenchSnapshot } from "./types";
import { TranscriptCache } from "./transcriptCache";
import type { ChatEditor, WorkbenchController } from "./workbenchController";

const VIEW_ID = "multiagent.workbench";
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
  column?: vscode.ViewColumn;
  preserveFocus?: boolean;
  review?: boolean;
  initialRepoIds?: string[];
};

type View = {
  webview: vscode.Webview;
  /** The view in a side bar or the panel area, `null` for the editor tab. */
  viewId: string | null;
  editor?: ChatEditor;
  initialRepoIds?: string[];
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
  private accountsRequested = false;

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly controller: WorkbenchController,
    private readonly output: Pick<vscode.OutputChannel, "appendLine">
  ) {
    this.pingTimer = setInterval(() => this.checkViews(), PING_INTERVAL_MS);
    this.pingTimer.unref();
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
      controller.onShowAccounts(() => void this.showAccounts()),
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

  /** Open the accounts page in the window the user sees, or else in the side bar. */
  private async showAccounts(): Promise<void> {
    this.accountsRequested = true;
    this.deliverAccountsRequest();
    if (this.accountsRequested) await vscode.commands.executeCommand(`${VIEW_ID}.focus`);
    this.deliverAccountsRequest();
  }

  private deliverAccountsRequest(): void {
    // A page that has not loaded yet asks for its content when it is ready.
    const view = [...this.views].find((item) => item.viewId && item.isVisible() && item.unanswered !== null)
      ?? [...this.views].find((item) => item.isVisible() && item.unanswered !== null);
    if (!this.accountsRequested || !view) return;
    this.accountsRequested = false;
    this.post(view, { type: "showAccounts" });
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
      if (review) this.requestReview(existing);
      return;
    }
    const thread = this.controller.currentSnapshot?.threads.find((item) => item.id === threadId);
    const title = thread?.title || (threadId ? "OctoAI-Infinite" : "New chat" + (++this.untitled > 1 ? " " + this.untitled : ""));
    const panel = vscode.window.createWebviewPanel(CHAT_VIEW, title, { viewColumn: column, preserveFocus }, {
      enableScripts: true, retainContextWhenHidden: true,
    });
    this.attachPanel(panel, threadId, options);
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
    const thread = this.controller.currentSnapshot?.threads.find(t => t.id === threadId);
    view.followContinuation = follow ?? (!threadId || (!!thread && thread.handoff_state !== "continued"));
    view.editor = { threadId, transcript: new TranscriptCache(), details: null, visible: view.isVisible, queue: Promise.resolve() };
    view.disposables.push(this.controller.watchEditor(view.editor));
    view.disposables.push(panel.onDidChangeViewState(() => {
      if (!this.views.has(view)) return;
      if (panel.active) this.focus(view);
      this.catchUp(view);
    }));
    panel.onDidDispose(() => {
      if (this.active === view) this.active = undefined;
      this.removeView(view);
      this.updateSidebar();
    });
    if (panel.active) this.focus(view);
  }

  private focus(view: View): void {
    this.active = view;
    void this.controller.selectThread(view.editor!.threadId);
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
    this.disposed = true;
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
    const editor = view.editor;
    const threadId = editor?.threadId ?? null;
    if (threadId && view.panel && snapshot.loadState === "ready" && snapshot.trusted) {
      const thread = snapshot.threads.find((item) => item.id === threadId);
      if (!thread) {
        // A refresh started before the first submit may not know this chat yet.
        if (view.known) view.panel.dispose();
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
    let details = snapshot.trusted && threadId ? editor.details : null;
    if (threadId && snapshot.trusted && snapshot.loadState === "ready" && !details) return;
    if (details) {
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
    const initial = threadId ? undefined : view.initialRepoIds;
    const defaultRepoIds = initial
      ? (initial.every(id => snapshot.repos.some(repo => repo.id === id)) ? initial : [])
      : snapshot.defaultRepoIds;
    const hiddenRepoIds = this.context.workspaceState.get<string[]>(HIDDEN_FOLDERS_KEY, []);
    this.post(view, { type: "snapshot", snapshot: {
      ...snapshot, selectedThreadId: threadId, details, modelSelections: editor.models,
      defaultRepoIds, explicitFolderChoice: !!initial, hiddenRepoIds,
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
    if (!view.stale || !view.isVisible()) return;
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
    const options = { column, preserveFocus: true, initialRepoIds: view.initialRepoIds };
    this.removeView(view);
    // At the restart limit the user may dismiss the warning. A subsequent
    // Open Panel command must create a working tab instead of revealing this one.
    view.panel?.dispose();
    this.output.appendLine(`[window] ${view.viewId ?? "editor tab"} stopped responding`);

    const now = Date.now();
    this.reopened = this.reopened.filter((at) => now - at < REOPEN_PERIOD_MS);
    if (this.reopened.length >= REOPEN_LIMIT) {
      const open = "Open in Editor";
      const picked = await vscode.window.showWarningMessage(
        "The OctoAI-Infinite window keeps closing unexpectedly. Your tasks continue in the background.",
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
      if (!roots.length) {
        for (const { uri } of vscode.workspace.workspaceFolders ?? []) {
          if (uri.scheme === "file") roots.push(uri.fsPath);
        }
      }
    }
    if (message.type === "markdownImage") {
      const src = trusted ? await markdownImage(message.path, roots) : undefined;
      return this.post(view, { type: "markdownImage", id: message.id, src });
    }
    const target = trusted && await resolveMarkdownFile(message.path, roots, false);
    if (!target) {
      void vscode.window.showWarningMessage("This file is unavailable or outside the trusted chat folders.");
      return;
    }
    const { file, line, column } = target;
    const uri = vscode.Uri.file(file);
    try {
      switch (message.action) {
        case "copyPath":
          await vscode.env.clipboard.writeText(file);
          return;
        case "reveal":
          await vscode.commands.executeCommand("revealFileInOS", uri);
          return;
        case "browser":
          // Check the resolved file as well as the link. A symlink can have a different extension.
          if (!/\.html?(?:[?#]|$)/i.test(message.path) || !/\.html?$/i.test(file)) {
            void vscode.window.showWarningMessage("Only HTML files can be opened in the browser.");
            return;
          }
          if (!await vscode.env.openExternal(uri)) {
            void vscode.window.showWarningMessage("Could not open this HTML file in the browser.");
          }
          return;
        case undefined:
        case "open": {
          const selection = line ? new vscode.Range(line - 1, column - 1, line - 1, column - 1) : undefined;
          await vscode.commands.executeCommand("vscode.open", uri, { selection, preview: true });
        }
      }
    } catch {
      void vscode.window.showWarningMessage("Could not complete the requested file action.");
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
      webview.onDidReceiveMessage((message) => {
        view.unanswered = 0;
        if (message?.type === "pong") return;
        if (message?.type === "markdownImage" || message?.type === "openMarkdownFile") {
          return this.markdownFile(view, message);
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
        if (message?.type === "hideFolder" && view.editor) {
          const snapshot = this.controller.currentSnapshot;
          if (!snapshot?.repos.some(r => r.id === message.repoId)) return;
          const hidden = this.context.workspaceState.get<string[]>(HIDDEN_FOLDERS_KEY, []);
          void this.context.workspaceState.update(HIDDEN_FOLDERS_KEY, [...new Set([...hidden, message.repoId])])
            .then(() => this.controller.refresh(), error => this.post(view, { type: "error", message: String(error) }));
          return;
        }
        if (message?.type === "newSession" && message.repoIds !== undefined) {
          const snapshot = this.controller.currentSnapshot;
          const ids: unknown[] = Array.isArray(message.repoIds) ? message.repoIds : [];
          const repos = ids.map(id => snapshot?.repos.find(repo => repo.id === id && repo.local_path));
          if (!view.editor || !snapshot?.trusted || snapshot.collaboration?.role === "member" || !ids.length ||
              new Set(ids).size !== ids.length || repos.some(repo => !repo || (ids.length > 1 && !repo.default_branch))) {
            this.post(view, { type: "error", message: "Folder selection changed. Choose the folders again." });
            return;
          }
          this.openChat(null, { initialRepoIds: repos.map(repo => repo!.id) });
          return;
        }
        if (message?.type === "newSession" || message?.type === "selectThread") {
          this.openChat(message.type === "newSession" ? null : message.threadId, { review: message.review });
          return;
        }
        if (message?.type === "submit" && !view.editor) return;
        if (message?.type === "reload") {
          this.output.appendLine(`[window] loading it again: ${String(message.reason).slice(0, 200)}`);
          view.unanswered = null;
          webview.html = this.html(webview, !!viewId);
          return;
        }
        // A page that has just loaded holds nothing yet.
        if (message?.type === "ready") view.transcriptKey = null;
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
        if (message?.type === "ready") this.deliverAccountsRequest();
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
        throw new Error("Invalid session groups.");
      }
      const names = groups.map(group => group.name.trim().toLowerCase());
      const ids = groups.flatMap(group => group.threadIds);
      if (new Set(names).size !== names.length || new Set(ids).size !== ids.length) {
        throw new Error("Duplicate group name or session.");
      }
      await this.context.workspaceState.update(SESSION_GROUPS_KEY, groups.map(({ name, threadIds }) => ({ name: name.trim(), threadIds })));
      this.updateSidebar();
    } catch (reason) {
      error = reason instanceof Error ? reason.message : String(reason);
    }
    this.post(view, { type: "operationResult", requestId, error });
  }

  private html(webview: vscode.Webview, sidebar: boolean): string {
    const nonce = getNonce();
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
      `img-src ${webview.cspSource} data:`,
      `style-src ${webview.cspSource}`,
      `script-src 'nonce-${nonce}'`,
      `font-src ${webview.cspSource}`,
    ].join("; ");

    return /* html */ `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta http-equiv="Content-Security-Policy" content="${csp}">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <link nonce="${nonce}" rel="stylesheet" href="${styleUri}">
    <title>OctoAI-Infinite</title>
  </head>
  <body>
    <div id="root" data-view="${sidebar ? "sidebar" : "editor"}" data-icon="${iconUri}"></div>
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

function getNonce(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  for (let i = 0; i < 32; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}

/** See the `when` clauses of the views in package.json. */
export function setViewHidden(viewId: string, hidden: boolean): Thenable<unknown> {
  return vscode.commands.executeCommand("setContext", `${viewId}.reopening`, hidden);
}
