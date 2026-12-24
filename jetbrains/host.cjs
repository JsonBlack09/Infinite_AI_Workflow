// The existing extension and daemon run unchanged. The only transport is
// the private stdin/stdout pair owned by the JetBrains tool window.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const readline = require("node:readline");
require("../src/i18n.ts").useJetBrainsHost();
const ide = require("./platform.cjs");
const extension = require("../src/extension.ts");
const [project, storage, locale] = process.argv.slice(2);
const root = __dirname;
if (process.platform !== "win32") {
  const daemon = path.join(root, "bin", process.platform + "-" + process.arch, "am-daemon");
  if (!(fs.statSync(daemon).mode & 0o100)) fs.chmodSync(daemon, 0o700);
}
const data = path.join(storage, crypto.createHash("sha256").update(project).digest("hex"));
fs.mkdirSync(data, { recursive: true, mode: 0o700 });
console.log = console.info = console.warn = console.error;
function store(file) {
  const values = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
  return {
    keys: () => Object.keys(values),
    get: (key, fallback) => (Object.hasOwn(values, key) ? values[key] : fallback),
    async update(key, value) {
      if (value === undefined) delete values[key];
      else
        Object.defineProperty(values, key, { value, configurable: true, enumerable: true, writable: true });
      const tmp = file + "." + process.pid + ".tmp";
      fs.writeFileSync(tmp, JSON.stringify(values), { mode: 0o600 });
      fs.renameSync(tmp, file);
    },
  };
}

const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const state = store(path.join(data, "state.json"));
ide.initialize(project, locale, pkg, state);
const context = {
  extensionPath: root,
  extensionUri: ide.Uri.file(root),
  globalStorageUri: ide.Uri.file(data),
  extension: { packageJSON: pkg },
  subscriptions: [],
  workspaceState: store(path.join(data, "workspace.json")),
  globalState: state,
  secrets: {
    get: async (key) => (await ide.native("secretGet", { key })) ?? undefined,
    store: (key, value) => ide.native("secretSet", { key, value }),
    delete: (key) => ide.native("secretSet", { key }),
  },
};
let closing = false;
async function close() {
  if (closing) return;
  closing = true;
  setTimeout(() => process.exit(1), 7000).unref();
  for (const item of context.subscriptions) item.dispose();
  await extension.deactivate();
  process.exit(0);
}
readline
  .createInterface({ input: process.stdin, crlfDelay: Infinity })
  .on("close", close)
  .on("line", (line) => {
    if (closing) return;
    try {
      const msg = JSON.parse(line);
      if (msg.kind === "shutdown") return void close();
      Promise.resolve(ide.receive(msg)).catch(ide.report);
    } catch (error) {
      ide.report(error);
    }
  });
extension.activate(context);
