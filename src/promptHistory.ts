import { unpackMessage } from "./chatMessage";
import type { AgentThreadEvent } from "./node/types";

/** A null boundary means we've exhausted this part of the conversation. */
export type PromptCursor = { partId: string; before: string | null };
export type PromptPage = { texts: string[]; older: PromptCursor | null };

/** Newest first. Include repeated sends, but never replay files or form answers. */
export function promptTexts(threadId: string, events: readonly AgentThreadEvent[]): string[] {
  const texts: string[] = [];
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i];
    if (event.thread_id !== threadId || event.role !== "user" || !event.text ||
        (event.kind !== "user_message" && event.kind !== "message")) continue;
    const { text } = unpackMessage(event.text);
    if (text.trim()) texts.push(text.replace(/\r\n?/g, "\n"));
  }
  return texts;
}
