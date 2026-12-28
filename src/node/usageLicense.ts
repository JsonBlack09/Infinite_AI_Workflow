import * as vscode from "vscode";
import { t } from "../i18n";
import type { QueueControl } from "./types";

// Change this key when the terms change, not on each extension update.
const storageKey = "infiniteAI.license.v1";
const inquiry = "https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml";
type Usage = "individual" | "organization";
type Choice = vscode.QuickPickItem & { action: Usage | "read" | "request" | "reset" };

/** Leave history, data export, setup, stopping work and refusing actions available. */
export function needsLicense(message: {
  type: string;
  config?: { enabled: boolean };
  resume?: boolean;
  action?: QueueControl;
  decision?: string;
  promptId?: string;
  option?: string;
  answers?: unknown;
}): boolean {
  switch (message.type) {
    case "submit":
    case "sendModelChat":
    case "answerQuestions":
    case "applyThreadChanges":
    case "launchCloudHandoff":
    case "retryCollaborationAssignment":
      return true;
    case "agentAnswer":
      return !message.promptId || message.option !== undefined || message.answers !== undefined;
    case "resolveApproval":
      return message.decision === "allow" || message.decision === "allow_for_session";
    case "setAutopilot":
      return !!(message.config?.enabled || message.resume);
    case "chatQueue": {
      const action = message.action;
      return action?.type === "send" || action?.type === "continue" ||
        (action?.type === "pause" && !action.paused);
    }
    default:
      return false;
  }
}

/** A declaration in this VS Code profile. No device ID, network lookup or payment data. */
export class UsageLicense {
  private pending?: Promise<boolean>;

  constructor(private readonly context: Pick<vscode.ExtensionContext, "globalState" | "extensionUri">) {}

  private get current(): Usage | undefined {
    const saved = this.context.globalState.get<unknown>(storageKey);
    return saved === "individual" || saved === "organization" ? saved : undefined;
  }

  get confirmed(): boolean {
    return !!this.current;
  }

  manage(): Promise<boolean> {
    return this.pending ??= this.choose().finally(() => { this.pending = undefined; });
  }

  private async choose(): Promise<boolean> {
    const current = this.current;
    const choices: Choice[] = [
      { action: "read", label: t("Read license") },
      {
        action: "individual", label: t("I accept the license as an individual"),
        detail: t("Independent work is free, including paid projects."),
      },
      { action: "organization", label: t("My organization has a paid license for this use") },
      { action: "request", label: t("Request an organization license on GitHub") },
    ];
    if (current) {
      for (const choice of choices) if (choice.action === current) choice.label = "$(check) " + choice.label;
      choices.push({ action: "reset", label: t("Clear confirmation") });
    }
    const selected = await vscode.window.showQuickPick(choices, {
      title: "Infinite AI Workflow · " + t("License"),
      matchOnDetail: true,
    });
    switch (selected?.action) {
      case "individual":
      case "organization":
        await this.context.globalState.update(storageKey, selected.action);
        return true;
      case "reset":
        await this.context.globalState.update(storageKey, undefined);
        break;
      case "read": {
        // vsce appends .txt when packaging a LICENSE file without a suffix.
        const file = (name: string) => vscode.Uri.joinPath(this.context.extensionUri, name);
        const uri = await vscode.workspace.fs.stat(file("LICENSE.txt")).then(
          () => file("LICENSE.txt"), () => file("LICENSE"),
        );
        await vscode.window.showTextDocument(uri, { preview: true });
        break;
      }
      case "request":
        await vscode.env.openExternal(vscode.Uri.parse(inquiry));
        break;
    }
    return false;
  }
}
