import { t } from "../../src/i18n";
import { hasPendingRequests, post } from "./bridge";
import type { ComposerDrafts } from "./composerDrafts";

/** A window that has grown this much loads itself again. It would die at 4 GB. */
const MEMORY_LIMIT_BYTES = 1.5 * 1024 ** 3;

export function canReload(drafts: ComposerDrafts): boolean {
  // Hidden chats and attachment-only messages have no text in the DOM.
  if (drafts.threadIds().size || hasPendingRequests()) return false;
  return ![...document.querySelectorAll<HTMLTextAreaElement>("textarea")].some((field) => field.value.trim());
}

/**
 * Answer the questions of the host, see `checkViews` in webviewProvider.ts. This
 * does not depend on React, so it also works while the error screen is shown.
 */
export function answerHealthChecks(drafts: ComposerDrafts): void {
  window.addEventListener("message", (event) => {
    if (event.data?.type !== "ping") return;
    const { memory } = performance as Performance & { memory?: { usedJSHeapSize: number } };
    const used = memory?.usedJSHeapSize ?? 0;
    if (used > MEMORY_LIMIT_BYTES && canReload(drafts)) {
      post({ type: "reload", reason: t("{0} MB of memory in use", Math.round(used / 1024 ** 2)) });
    } else {
      post({ type: "pong" });
    }
  });
}
