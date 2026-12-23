import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { build } from "esbuild";

/** Load a source file. With `vscodeStub` its calls into VS Code are `vscodeCalls`. */
export async function bundle(entry: string, vscodeStub?: string): Promise<any> {
  const dir = mkdtempSync(path.join(tmpdir(), "octoai-infinite-window-"));
  const outfile = path.join(dir, "module.cjs");
  const stub = path.join(dir, "vscode.cjs");
  if (vscodeStub) writeFileSync(stub, vscodeStub);
  const source = path.resolve(entry);
  const contents = `export * from ${JSON.stringify(source)};` + (vscodeStub ? 'export { calls as vscodeCalls } from "vscode";' : "");
  await build({ stdin: { contents, resolveDir: path.dirname(source) }, outfile, bundle: true, platform: "node", format: "cjs", alias: vscodeStub ? { vscode: stub } : undefined, logLevel: "silent" });
  const loaded = require(outfile);
  rmSync(dir, { recursive: true, force: true });
  return loaded;
}

/** A view of VS Code that records what the extension sends to its page. */
export function fakeView() {
  const messages: any[] = [], receive: any[] = [], visibility: any[] = [], disposal: any[] = [];
  const on = (list: any[]) => (fn: any) => { list.push(fn); return { dispose: () => { const at = list.indexOf(fn); if (at >= 0) list.splice(at, 1); } }; };
  const webview = { options: {}, html: "", cspSource: "self", asWebviewUri: (uri: any) => uri, postMessage: async (message: any) => { messages.push(message); return true; }, onDidReceiveMessage: on(receive) };
  const view = { visible: true, viewType: "multiagent.workbench", webview, onDidChangeVisibility: on(visibility), onDidDispose: on(disposal) };
  return { view, messages, receive, visibility, disposal, show(visible: boolean) { view.visible = visible; for (const fn of [...visibility]) fn(); } };
}
