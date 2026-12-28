import type { KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { promptTexts, type PromptPage } from "../../src/promptHistory";
import { request } from "./bridge";
import type { ComposerDrafts, Recall } from "./composerDrafts";
import { publicUserMessage } from "./transcript";
import type { WorkbenchSnapshot } from "./types";

// Use the browser's own line layout, including soft wraps, zoom and RTL.
function atEdge(field: HTMLTextAreaElement, up: boolean) {
  const { value, selectionStart: caret, scrollTop, scrollLeft } = field;
  const edge = up ? 0 : value.length;
  if (caret === edge) return true;
  if ((up ? value.slice(0, caret) : value.slice(caret)).includes("\n")) return false;
  const selection = field.ownerDocument.getSelection();
  if (!selection?.modify) return false;
  try {
    selection.modify("move", up ? "backward" : "forward", "lineboundary");
    return field.selectionStart === edge;
  } finally {
    field.setSelectionRange(caret, caret);
    field.scrollTop = scrollTop;
    field.scrollLeft = scrollLeft;
  }
}

function start(snapshot: WorkbenchSnapshot, id: string, text: string, caret: number): Recall {
  const thread = snapshot.threads.find(t => t.id === id);
  const details = snapshot.details;
  const events = details?.events ?? [];
  const texts = promptTexts(id, events);
  const before = details?.hasEarlierEvents ? events[0]?.id : null;
  const previous = thread?.continued_from || (thread?.workspace_thread_id && thread.workspace_thread_id !== id);
  return {
    texts: [text, ...thread?.modelChat ? texts : texts.map(publicUserMessage)],
    index: 0, caret,
    older: before || previous ? { partId: id, before: before ?? null } : null,
  };
}

// A later keystroke must always take precedence over a delayed page.
const pending = new WeakMap<HTMLTextAreaElement, Recall>();

export function recallPrompt(
  event: KeyboardEvent<HTMLTextAreaElement>, drafts: ComposerDrafts,
  id: string | null, snapshot: WorkbenchSnapshot | null,
) {
  const field = event.currentTarget;
  pending.delete(field);
  const up = event.key === "ArrowUp";
  if ((!up && event.key !== "ArrowDown") || event.defaultPrevented || event.nativeEvent.isComposing ||
      event.shiftKey || event.ctrlKey || event.altKey || event.metaKey || field.readOnly ||
      field.selectionStart !== field.selectionEnd || !id || snapshot?.selectedThreadId !== id) return;
  const draft = drafts.get(id);
  if (draft.edit || (!up && !draft.recall) || !atEdge(field, up)) return;
  const caret = field.selectionStart;
  const walk = draft.recall ?? start(snapshot, id, draft.text, caret);
  const index = walk.index + (up ? 1 : -1);
  const show = (page?: PromptPage) => {
    const texts = page ? walk.texts.concat(page.texts.map(publicUserMessage)) : walk.texts;
    const text = texts[index];
    if (text === undefined) return;
    // Keep an edited copy when moving between entries, never change the transcript.
    const next = index ? { ...walk, index, texts: texts.slice(), older: page ? page.older : walk.older } : null;
    if (next) next.texts[walk.index] = draft.text;
    flushSync(() => drafts.setText(id, text, next));
    const position = index ? field.value.length : walk.caret;
    field.setSelectionRange(position, position);
  };
  if (index < walk.texts.length) {
    event.preventDefault();
    show();
  } else if (walk.older) {
    event.preventDefault();
    pending.set(field, walk);
    void request<PromptPage>({ type: "earlierPrompts", threadId: id, cursor: walk.older }).then(page => {
      if (pending.get(field) !== walk || !page || drafts.get(id) !== draft ||
          field.ownerDocument.activeElement !== field || field.selectionStart !== caret || field.selectionEnd !== caret) return;
      show(page);
    }, () => { /* The host reports the error in the chat. */ });
  }
}
