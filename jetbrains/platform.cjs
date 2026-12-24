// Adapt the workbench's host calls to JetBrains, including multiple live views.
const path = require("node:path");
const fs = require("node:fs/promises");
const { currentLocale } = require("../src/i18n.ts");
const { pathToFileURL, fileURLToPath } = require("node:url");
const pending = new Map(),
  commands = new Map(),
  panels = new Map();
let serial = 0,
  active,
  projectState,
  properties,
  folders = [];
const send = (data) => process.stdout.write(JSON.stringify(data) + "\n");
function native(op, args = {}) {
  const id = ++serial;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    send({ kind: "native", op, id, ...args });
  });
}
function report(error) {
  send({ kind: "error", text: String(error.message || error) });
}
class EventEmitter {
  listeners = new Set();
  event = (fn) => {
    this.listeners.add(fn);
    return { dispose: () => this.listeners.delete(fn) };
  };
  fire = (data) => {
    for (const fn of [...this.listeners]) Promise.resolve(fn(data)).catch(report);
  };
  dispose() {
    this.listeners.clear();
  }
}
const idle = () => ({ dispose() {} });
class Uri {
  static file(file) {
    return new Uri(pathToFileURL(file));
  }
  static parse(value) {
    return new Uri(new URL(value));
  }
  static joinPath(base, ...parts) {
    return Uri.file(path.join(base.fsPath, ...parts));
  }
  constructor(url) {
    this.url = url;
    this.scheme = url.protocol.slice(0, -1);
    this.authority = url.host;
    this.path = decodeURIComponent(url.pathname);
    this.fsPath = this.scheme === "file" ? fileURLToPath(url) : this.path;
  }
  with({ path: pathname, query }) {
    const u = new URL(this.url);
    if (pathname != null) u.pathname = pathname;
    if (query != null) u.search = query;
    return new Uri(u);
  }
  toString() {
    return this.url.href;
  }
}
const configuration = new EventEmitter(),
  changedFolders = new EventEmitter();
function initialize(project, locale, pkg, state) {
  projectState = state;
  properties = pkg.contributes.configuration.properties;
  env.language = locale;
  folders = [
    { uri: Uri.file(project), name: path.basename(project), index: 0 },
    ...state
      .get("extraFolders", [])
      .map((f, i) => ({ uri: Uri.file(f), name: path.basename(f), index: i + 1 })),
  ];
}
const workspace = {
  isTrusted: true, // Only launched by the native host for trusted local projects.
  get workspaceFolders() {
    return folders;
  },
  onDidChangeConfiguration: configuration.event,
  onDidChangeWorkspaceFolders: changedFolders.event,
  onDidGrantWorkspaceTrust: idle,
  updateWorkspaceFolders(index, count, ...items) {
    folders.splice(index, count, ...items);
    projectState
      .update(
        "extraFolders",
        folders.slice(1).map((f) => f.uri.fsPath),
      )
      .catch(report);
    changedFolders.fire({ added: items, removed: [] });
    return true;
  },
  getConfiguration(ns) {
    const full = (key) => ns + "." + key;
    return {
      get: (key, fallback) => projectState.get(full(key), properties[full(key)]?.default ?? fallback),
      inspect: (key) =>
        properties[full(key)] && {
          defaultValue: properties[full(key)].default,
          globalValue: projectState.get(full(key)),
        },
      async update(key, value) {
        await projectState.update(full(key), value);
        configuration.fire({
          affectsConfiguration: (prefix) => full(key) === prefix || full(key).startsWith(prefix + "."),
        });
      },
    };
  },
  fs: {
    stat: (uri) => fs.stat(uri.fsPath),
    readFile: (uri) => fs.readFile(uri.fsPath),
    writeFile: (uri, data) => fs.writeFile(uri.fsPath, data),
    delete: (uri) => fs.unlink(uri.fsPath),
    rename: (a, b) => fs.rename(a.fsPath, b.fsPath),
  },
};
const env = {
  language: "en",
  clipboard: { writeText: (text) => native("copy", { text }) },
  shell: process.platform === "win32" ? "powershell.exe" : "/bin/sh",
  openExternal: (uri) =>
    uri.scheme === "file" && !/\.html?$/i.test(uri.fsPath)
      ? native("reveal", { file: uri.fsPath })
      : native("external", { url: String(uri) }),
};
function focus(id) {
  if (!panels.has(id)) return;
  const previous = active;
  active = id;
  send({ kind: "focus", id });
  if (previous !== id) {
    panels.get(previous)?.changed.fire();
    panels.get(id).changed.fire();
  }
}
function createView(title, sidebar = false) {
  const id = sidebar ? 0 : ++serial;
  const incoming = new EventEmitter(),
    changed = new EventEmitter(),
    closed = new EventEmitter();
  const panel = {
    incoming,
    changed,
    viewType: "multiagent.workbench",
    viewColumn: 1,
    get title() {
      return title;
    },
    set title(value) {
      title = value;
      send({ kind: "title", id, title });
    },
    get active() {
      return active === id;
    },
    get visible() {
      return active === id;
    },
    reveal() {
      focus(id);
    },
    dispose() {
      if (!panels.delete(id)) return;
      closed.fire();
      send({ kind: "close", id });
      if (active === id && id !== 0) focus(0);
    },
    onDidDispose: closed.event,
    onDidChangeViewState: changed.event,
    onDidChangeVisibility: changed.event,
    webview: {
      asWebviewUri: (u) => u,
      onDidReceiveMessage: incoming.event,
      postMessage: async (message) => {
        send({ kind: "message", id, message });
        return true;
      },
      set html(_html) {
        send({ kind: "create", id, title, sidebar, locale: currentLocale() });
        focus(id);
      },
    },
  };
  panels.set(id, panel);
  return panel;
}
function notify(text, ...items) {
  const labels = items.filter((x) => typeof x === "string");
  const detail = items.find((item) => item?.detail)?.detail;
  return native("choose", {
    text: detail ? text + "\n" + detail : text,
    notice: true,
    labels: labels.length ? labels : ["OK"],
  }).then((i) => labels[i]);
}
const window = {
  state: { focused: true },
  onDidChangeWindowState: idle,
  registerWebviewViewProvider(_, provider) {
    provider.resolveWebviewView(createView("Chats", true));
    return idle();
  },
  registerWebviewPanelSerializer: idle,
  registerUriHandler: idle,
  createOutputChannel: () => ({ appendLine() {}, dispose() {} }),
  createWebviewPanel: (_, title) => createView(title),
  showQuickPick: async (items, opts) =>
    items[
      await native("choose", {
        text: opts.title,
        labels: items.map((x) => x.label.replace("$(check)", "✓") + (x.detail ? " — " + x.detail : "")),
      })
    ],
  showInformationMessage: notify,
  showWarningMessage: notify,
  showErrorMessage: notify,
  showOpenDialog: async (opts) => {
    const result = await native("file", { folders: !!opts.canSelectFolders, multi: !!opts.canSelectMany });
    return result?.map(Uri.file);
  },
  showSaveDialog: async (opts) => {
    const result = await native("file", { save: true, suggested: opts.defaultUri?.fsPath });
    return result?.length ? Uri.file(result[0]) : undefined;
  },
  showTextDocument: (uri) => native("open", { file: uri.fsPath }),
  showWorkspaceFolderPick: async () =>
    folders[await native("choose", { text: "Working folder", labels: folders.map((f) => f.uri.fsPath) })],
  withProgress: (_, fn) =>
    fn({ report() {} }, { isCancellationRequested: false, onCancellationRequested: idle }),
  createTerminal(options) {
    const {
      name,
      shellPath,
      shellArgs = [],
      env: vars,
    } = typeof options === "string" ? { name: options } : options;
    const launch = (argv) => native("terminal", { name, argv, env: vars }).catch(report);
    return {
      show() {
        if (shellPath) launch([shellPath, ...shellArgs]);
      },
      sendText(command) {
        launch(
          process.platform === "win32"
            ? [env.shell, "-NoProfile", "-Command", command]
            : [env.shell, "-c", command],
        );
      },
    };
  },
};
const commandApi = {
  registerCommand(name, fn) {
    commands.set(name, fn);
    return { dispose: () => commands.delete(name) };
  },
  async executeCommand(name, uri, opts) {
    if (name === "multiagent.workbench.focus") return focus(0);
    if (name === "vscode.open")
      return native("open", {
        file: uri.fsPath,
        line: opts?.selection?.line,
        column: opts?.selection?.column,
      });
    if (name === "revealFileInOS") return native("reveal", { file: uri.fsPath });
    return commands.get(name)?.();
  },
};
async function receive(msg) {
  if (msg.kind === "reply") {
    const request = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) request?.reject(Error(msg.error));
    else request?.resolve(msg.value);
    return;
  }
  if (msg.kind !== "ui") return;
  const { op, id, message } = msg.data;
  if (op === "message") panels.get(id)?.incoming.fire(message);
  if (op === "focus" && active !== id) focus(id);
  if (op === "close" && id !== 0) panels.get(id)?.dispose();
  if (op === "command" && ["newSession", "license", "openSettings", "refresh"].includes(message))
    await commandApi.executeCommand("octoaiInfinite." + message);
}
module.exports = {
  initialize,
  native,
  report,
  receive,
  workspace,
  window,
  env,
  Uri,
  EventEmitter,
  commands: commandApi,
  ConfigurationTarget: { Global: 1 },
  ViewColumn: { Active: 1, Beside: 2 },
  ProgressLocation: { Notification: 15 },
  Range: class {
    constructor(line, column) {
      this.line = line;
      this.column = column;
    }
  },
  lm: { selectChatModels: async () => [] },
};
