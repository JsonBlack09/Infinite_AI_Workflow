import { t } from "../i18n";
import type { AskDialog } from "../dialogs";
import { homedir } from "node:os";
import * as vscode from "vscode";
import { assistantMessageText, displayMessage } from "../chatMessage";
import { sessionBranches } from "../sessionBranches";
import { writeVerifiedExport } from "./exportFile";
import type { DaemonApi } from "./protocol";
import { TRANSCRIPT_PAGE } from "./transcriptCache";
import type { AgentThread, AgentThreadEvent } from "./types";

type ChatClient = Pick<DaemonApi, "listThreadEvents" | "listAgentThreads">;
type Line = { speaker: "You" | "Assistant" | "Your answer"; time: string; text: string };
type Part = { title: string; messages: Line[] };

function message(event: AgentThreadEvent): Line[] {
  if (!event.text) return [];
  const speaker = event.kind === "user_message" || (event.kind === "message" && event.role === "user") ? "You"
    : event.kind === "assistant_text" || (event.kind === "message" && event.role === "assistant") ? "Assistant"
    : event.kind === "question_answered" ? "Your answer" : undefined;
  if (!speaker) return [];
  const text = speaker === "Assistant" ? assistantMessageText(event) : event.text;
  return text ? [{ speaker, time: event.ts, text: displayMessage(text) }] : [];
}

async function readPart(client: ChatClient, thread: AgentThread, token: vscode.CancellationToken): Promise<Part> {
  const pages: Line[][] = [];
  let before: string | null = null;
  // A chat can be much longer than the loaded webview tail. Discard tool
  // payloads after each page instead of holding the entire event log.
  const seen = new Set<string>();
  while (!token.isCancellationRequested) {
    const page = await client.listThreadEvents(thread.id, { limit: TRANSCRIPT_PAGE, before });
    if (!page.length) break;
    if (page.some(e => e.thread_id !== thread.id) || seen.has(page[0].id)) {
      throw new Error(t("Chat history changed while exporting. Please try again."));
    }
    pages.push(page.flatMap(message));
    before = page[0].id;
    seen.add(before);
    if (page.length < TRANSCRIPT_PAGE) break;
  }
  return { title: thread.title, messages: pages.reverse().flat() };
}

function markdown(title: string, parts: Part[]) {
  const blocks = ["# " + title];
  parts.forEach((part, index) => {
    if (parts.length > 1) blocks.push(`## ${t("Part")} ${index + 1} · ${part.title}`);
    for (const line of part.messages) {
      blocks.push(`### ${t(line.speaker)} · ${line.time}`, line.text);
    }
  });
  return blocks.join("\n\n") + "\n";
}

export async function exportChat(client: ChatClient, threadId: string, ask: AskDialog): Promise<void> {
  const threads = await client.listAgentThreads();
  const thread = threads.find(t => t.id === threadId);
  if (!thread) throw new Error(t("This chat is no longer available."));
  const branch = sessionBranches(threads.filter(t => t.project_id === thread.project_id)).get(thread.id)!;
  let selected = [thread];
  if (branch.earlier.length) {
    const scope = await ask({ kind: "parts", count: branch.earlier.length + 1, title: thread.title });
    if (scope?.kind !== "parts") return;
    if (scope.all) selected = [...branch.earlier].reverse().concat(branch.head);
  }
  const title = selected.at(-1)!.title || t("Untitled chat");
  const safeName = title.replace(/[<>:"/\\|?*\x00-\x1f]/g, "-").slice(0, 80).trim().replace(/[. ]+$/, "");
  const file = await vscode.window.showSaveDialog({
    title: t("Export chat text and attachment names"), saveLabel: t("Export Chat"),
    defaultUri: vscode.Uri.joinPath(vscode.Uri.file(homedir()), `Infinite-AI-Workflow-${safeName || "chat"}.md`),
    filters: { Markdown: ["md"], JSON: ["json"] },
  });
  if (!file) return;
  await vscode.window.withProgress({
    location: vscode.ProgressLocation.Notification, title: t("Exporting chat"), cancellable: true,
  }, async (_progress, token) => {
    const parts: Part[] = [];
    for (const part of selected) {
      parts.push(await readPart(client, part, token));
      if (token.isCancellationRequested) return;
    }
    const count = parts.reduce((total, part) => total + part.messages.length, 0);
    if (!count) throw new Error(t("This chat has no saved messages to export."));
    const content = file.path.toLowerCase().endsWith(".json")
      ? JSON.stringify({ format: "octoai-infinite.chat", version: 1, title, parts }, null, 2) + "\n"
      : markdown(title, parts);
    await writeVerifiedExport(file, Buffer.from(content));
    void vscode.window.showInformationMessage(t("Exported {0} messages from “{1}”. Only attachment names are included.", count, title));
  });
}
