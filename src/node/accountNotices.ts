import { t } from "../i18n";
import type { AgentKind, AppEvent, ProviderAccountStatus } from "./types";

/** An account that its provider refused, and what happens to the work it did. */
export interface AccountRefusal {
  accountId: string;
  name: string;
  agent: AgentKind;
  reason: "sign_in" | "blocked";
  /** What the provider said. */
  message: string;
  /** `null` when the account was idle and only its limits were asked for. */
  threadId: string | null;
  /** The account that goes on with the chat, or `null` when the chat waits. */
  next: { name: string; agent: AgentKind } | null;
}

const PROVIDERS: Partial<Record<AgentKind, string>> = { codex: "Codex", claude_code: "Claude Code" };
const providerName = (agent: AgentKind) => PROVIDERS[agent] ?? agent;

/** The refusal an event reports, if it is one the user does not know about yet. */
export function newAccountRefusal(event: AppEvent): AccountRefusal | null {
  if (event.type !== "activity") return null;
  const activity = event.data as { kind?: string; payload?: any } | null;
  const payload = activity?.payload;
  if (activity?.kind !== "provider_account.rejected" || payload?.notify !== true) return null;
  return {
    accountId: String(payload.account_id),
    name: String(payload.name ?? providerName(payload.agent)),
    agent: payload.agent,
    reason: payload.reason === "blocked" ? "blocked" : "sign_in",
    message: String(payload.message ?? ""),
    threadId: payload.thread_id ?? null,
    next: payload.next ? { name: String(payload.next.name), agent: payload.next.agent } : null,
  };
}

/** A chat that does not go on by itself any more, and why. */
export function stoppedChat(event: AppEvent): { threadId: string; reason: string } | null {
  if (event.type !== "activity") return null;
  const activity = event.data as { kind?: string; payload?: any } | null;
  const payload = activity?.payload;
  const gaveUp = activity?.kind === "scheduler.thread_start_failed" && payload?.retryable === false;
  if (!gaveUp && activity?.kind !== "thread.run_failed") return null;
  return { threadId: String(payload.thread_id), reason: String(payload.error ?? "") };
}

export function stoppedChatText(reason: string, chatTitle?: string): string {
  return t("{0} has stopped and waits for you. {1}", chatName(chatTitle), shorten(reason));
}

const chatName = (title?: string) => (title ? `“${title}”` : t("The chat"));

export function accountRefusalText(refusal: AccountRefusal, chatTitle?: string): string {
  const provider = providerName(refusal.agent);
  const chat = chatName(chatTitle);
  const idle = refusal.threadId === null;
  if (refusal.reason === "sign_in") {
    const waits = idle ? t("Sign in again to use the account.") : t("{0} waits until you sign in again.", chat);
    return t("The {0} sign-in of {1} was revoked. {2}", provider, refusal.name, refusal.next ? continues(chat, refusal) : waits);
  }
  const waits = idle ? t("Infinite AI Workflow uses other accounts for now.") : t("{0} waits for another account.", chat);
  return t("{0} refused {1}: {2} {3}", provider, refusal.name, shorten(refusal.message), refusal.next ? continues(chat, refusal) : waits);
}

function continues(chat: string, refusal: AccountRefusal): string {
  const next = refusal.next!;
  const provider = next.agent === refusal.agent ? "" : t(" in {0}", providerName(next.agent));
  return t("{0} continues{1} with {2}.", chat, provider, next.name);
}

function shorten(message: string): string {
  const text = message.trim().replace(/\s+/g, " ");
  if (text.length > 240) return `${text.slice(0, 239).trimEnd()}…`;
  return /[.!?…]$/.test(text) ? text : `${text}.`;
}

/** The number on the Infinite AI Workflow icon: accounts that work again only after a new sign-in. */
export function signInBadge(accounts: ProviderAccountStatus[]): { value: number; tooltip: string } | undefined {
  const waiting = accounts.filter((account) => account.enabled && account.problem?.kind === "sign_in");
  if (!waiting.length) return undefined;
  return {
    value: waiting.length,
    tooltip:
      waiting.length === 1
        ? t("{0} needs a new sign-in", waiting[0].email || waiting[0].label)
        : t("{0} accounts need a new sign-in", waiting.length),
  };
}
