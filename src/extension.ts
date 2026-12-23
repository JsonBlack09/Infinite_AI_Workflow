import * as vscode from "vscode";
import { DaemonManager } from "./node/daemonManager";
import { WorkbenchController } from "./node/workbenchController";
import { CHAT_VIEW, setViewHidden, SIDE_VIEW_IDS, WorkbenchWebviewProvider } from "./node/webviewProvider";

const VIEW_ID = "multiagent.workbench";
let shutdown: (() => Promise<void>) | undefined;

export function activate(context: vscode.ExtensionContext): void {
  // Child process callbacks can arrive after VS Code has closed the channel.
  let channel: vscode.OutputChannel | undefined = vscode.window.createOutputChannel("OctoAI-Infinite");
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
    vscode.commands.registerCommand("multiagent.openWorkbench", () => {
      provider.openPanel();
      void controller.refresh();
    }),
    vscode.commands.registerCommand("multiagent.newSession", () => provider.openChat(null)),
    vscode.commands.registerCommand("multiagent.refresh", () => controller.refresh()),
    vscode.commands.registerCommand("multiagent.connectLocalRepo", async () => {
      const initialRepoId = await controller.connectLocalRepoInteractive();
      if (initialRepoId) provider.openChat(null, { initialRepoIds: [initialRepoId] });
    }),
    vscode.commands.registerCommand("multiagent.openSettings", () =>
      vscode.commands.executeCommand("workbench.action.openSettings", `@ext:${context.extension.id}`)
    )
  );
}

export async function deactivate(): Promise<void> {
  await shutdown?.();
  shutdown = undefined;
}
