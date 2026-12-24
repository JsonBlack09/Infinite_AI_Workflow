import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { existsSync } from "node:fs";
import path from "node:path";
import * as vscode from "vscode";
import { t } from "../i18n";
import type { AgentThreadEvent } from "./types";

export function claudeBinary() {
  const root = vscode.extensions?.getExtension?.("anthropic.claude-code")?.extensionPath;
  if (!root) return;
  const file = path.join(root, "resources", "native-binary", process.platform === "win32" ? "claude.exe" : "claude");
  return existsSync(file) ? file : undefined;
}

export type CloudSummary = { id: string; title: string; updated: string; active: boolean };
const validSession = (id: unknown): id is string => typeof id === "string" && /^(?:session|cse)_[A-Za-z0-9_-]{1,160}$/.test(id);

export function summaries(items: unknown[]): CloudSummary[] {
  const unique = new Map<string, CloudSummary>();
  for (const raw of items) {
    const row = raw as any;
    if (!validSession(row?.id) || row.status === "archived") continue;
    const time = Date.parse(row.last_event_at ?? row.updated_at ?? row.created_at);
    unique.set(row.id, {
      id: row.id, title: typeof row.title === "string" && row.title.trim() ? row.title.trim().slice(0, 300) : t("Untitled chat"),
      updated: Number.isFinite(time) ? new Date(time).toISOString() : "",
      active: ["running", "working", "in_progress"].includes(row.status),
    });
  }
  return [...unique.values()].sort((a,b) => b.updated.localeCompare(a.updated));
}

export function cloudMessages(entries: unknown[], sessionId: string): AgentThreadEvent[] {
  const messages = new Map<string, AgentThreadEvent>();
  for (const raw of entries) {
    const row = raw as any;
    if (row?.type !== "user" && row?.type !== "assistant") continue;
    if (row.isMeta || row.isSidechain || typeof row.uuid !== "string") continue;
    const content = row.message?.content;
    const text = typeof content === "string" ? content : Array.isArray(content)
      ? content.filter(block => block?.type === "text" && typeof block.text === "string").map(block => block.text).join("\n\n") : "";
    if (!text.trim()) continue;
    const time = Date.parse(row.timestamp);
    messages.set(row.uuid, { id: row.uuid, thread_id: "claude-cloud:" + sessionId, turn_id: row.uuid,
      role: row.type, kind: row.type === "user" ? "user_message" : "assistant_text",
      ts: Number.isFinite(time) ? new Date(time).toISOString() : "", text, data: {} });
  }
  return [...messages.values()].sort((a,b) => a.ts.localeCompare(b.ts));
}

type ReadRequest = { subtype: "initialize" } | { subtype: "list_cloud_sessions"; user_initiated: true }
  | { subtype: "get_cloud_session_transcript"; session_id: string; limit: number; cursor?: string };

function cloudProblem(reason: unknown) {
  switch (reason) {
    case "policy_unverified": return t("Claude Code could not verify your organization’s policy. Try again later.");
    case "policy_disabled": case "forbidden": return t("Claude Code does not allow access to cloud sessions for this account.");
    case "not_authenticated": case "signed_out": case "not_logged_in": return t("Sign in to Claude Code to load cloud chats.");
    default: return t("Claude Code could not load cloud chats. Check your sign-in and CLI version.");
  }
}

// Read-only control messages. The installed CLI manages its own sign-in and policies.
// No user prompt, workspace context, tools, or session resume command is sent.
export async function readClaude(sessionId?: string, signal?: AbortSignal) {
  const binary = claudeBinary();
  if (!binary || (sessionId !== undefined && !validSession(sessionId))) throw new Error(cloudProblem(null));
  const child = spawn(binary, ["-p", "--input-format", "stream-json", "--output-format", "stream-json",
    "--verbose", "--no-session-persistence", "--strict-mcp-config", "--setting-sources", "user",
    "--tools", "", "--disable-slash-commands"], {
    cwd: tmpdir(), windowsHide: true, shell: false, stdio: ["pipe", "pipe", "ignore"],
  });
  const stop = () => { child.stdin.end(); child.kill(); };
  const timer = setTimeout(stop, 45000);
  signal?.addEventListener("abort", stop, { once: true });
  const lines = createInterface({ input: child.stdout });
  const input = lines[Symbol.asyncIterator]();
  child.on("error", () => lines.close());
  child.stdin.on("error", () => lines.close());
  let bytes = 0;
  async function ask(request: ReadRequest) {
    const request_id = randomUUID();
    child.stdin.write(JSON.stringify({ type: "control_request", request_id, request }) + "\n");
    while (true) {
      const { value, done } = await input.next();
      if (done || signal?.aborted || (bytes += value.length) > 32_000_000) throw new Error(cloudProblem(null));
      let message;
      try { message = JSON.parse(value); } catch { continue; }
      if (message?.type !== "control_response" || message.response?.request_id !== request_id) continue;
      const response = message.response.response;
      if (message.response.subtype !== "success" || (request.subtype !== "initialize" && response?.status !== "ok")) {
        throw new Error(cloudProblem(response?.reason));
      }
      return response;
    }
  }
  try {
    await ask({ subtype: "initialize" });
    if (!sessionId) {
      const data = await ask({ subtype: "list_cloud_sessions", user_initiated: true });
      if (!Array.isArray(data.sessions)) throw new Error(cloudProblem(null));
      return { sessions: summaries(data.sessions), truncated: data.truncated === true };
    }
    const entries: unknown[] = [];
    let cursor: string | undefined;
    const cursors = new Set<string>();
    do {
      const page = await ask({ subtype: "get_cloud_session_transcript", session_id: sessionId, limit: 100, cursor });
      if (!Array.isArray(page.entries)) throw new Error(cloudProblem(null));
      entries.push(...page.entries);
      cursor = typeof page.next_cursor === "string" ? page.next_cursor : undefined;
      if (cursor && (cursors.has(cursor) || cursors.size >= 99)) throw new Error(t("This cloud transcript is too large to display."));
      if (cursor) cursors.add(cursor);
    } while (cursor);
    return { events: cloudMessages(entries, sessionId) };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", stop);
    lines.close();
    stop();
  }
}
