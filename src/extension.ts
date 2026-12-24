import * as vscode from "vscode";
import { configuredLanguage, loadLanguage, namespace } from "./node/preferences";
import { DaemonManager } from "./node/daemonManager";
import { WorkbenchController } from "./node/workbenchController";
import { CHAT_VIEW, setViewHidden, SIDE_VIEW_IDS, WorkbenchWebviewProvider } from "./node/webviewProvider";

const VIEW_ID = "multiagent.workbench";
let shutdown: (() => Promise<void>) | undefined;

export function activate(context: vscode.ExtensionContext): void {
  loadLanguage(context.extensionPath, configuredLanguage());
  // Child process callbacks can arrive after VS Code has closed the channel.
  let channel: vscode.OutputChannel | undefined = vscode.window.createOutputChannel("Infinite AI Workflow");
  const output = { appendLine: (line: string) => channel?.appendLine(line) };
  const daemon = new DaemonManager(context, output);
  // VS Code can dispose subscriptions while deactivate is still awaiting the
  // service. Both paths must wait for the same shutdown before releasing it.
  let stopping: Promise<void> | undefined;
  const stop = () => stopping ??= daemon.prepareShutdown().finally(() => {
    channel?.dispose();
    channel = undefined;
  });
  shutdown = stop;
  const controller = new WorkbenchController(context, daemon, output);
  const provider = new WorkbenchWebviewProvider(context, controller, output);
  // Left over only if the extension host stopped while a window was reopened.
  for (const id of SIDE_VIEW_IDS) void setViewHidden(id, false);

  context.subscriptions.push(
    controller,
    provider,
    vscode.workspace.onDidChangeConfiguration(event => {
      if (event.affectsConfiguration(namespace + ".language")) provider.changeLanguage(configuredLanguage());
    }),
    { dispose: () => void stop() },
    vscode.window.registerUriHandler({
      handleUri(uri) {
        if (uri.path === "/open") {
          provider.openPanel();
          void controller.refresh();
        }
      },
    }),
    vscode.window.registerWebviewViewProvider(VIEW_ID, provider, {
      webviewOptions: { retainContextWhenHidden: true },
    }),
    vscode.window.registerWebviewPanelSerializer(CHAT_VIEW, {
      async deserializeWebviewPanel(panel, state) { provider.restorePanel(panel, state); },
    }),
    vscode.commands.registerCommand("octoaiInfinite.openWorkbench", () => {
      provider.openPanel();
      void controller.refresh();
    }),
    vscode.commands.registerCommand("octoaiInfinite.newSession", () => provider.openChat(null)),
    vscode.commands.registerCommand("octoaiInfinite.refresh", () => controller.refresh()),
    vscode.commands.registerCommand("octoaiInfinite.connectLocalRepo", async () => {
      const initialRepoId = await controller.connectLocalRepoInteractive();
      if (initialRepoId) provider.openChat(null, { initialRepoIds: [initialRepoId] });
    }),
    vscode.commands.registerCommand("octoaiInfinite.openSettings", () => provider.showSettings()),
    vscode.commands.registerCommand("octoaiInfinite.license", () => provider.license.manage()),
    vscode.commands.registerCommand("octoaiInfinite.openAccounts", () => provider.showSettings("accounts")),
    vscode.commands.registerCommand("octoaiInfinite.exportAccountSettings", () => controller.handleMessage({ type: "exportAccountSettings" })),
    vscode.commands.registerCommand("octoaiInfinite.importAccountSettings", () => controller.handleMessage({ type: "importAccountSettings" })),
  );
}

export async function deactivate(): Promise<void> {
  await shutdown?.();
  shutdown = undefined;
}
