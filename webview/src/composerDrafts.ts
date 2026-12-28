import { t } from "../../src/i18n";
import { attachmentBytes, MAX_BYTES, readAttachments, unpackMessage, type Attachment } from "./attachments";
import type { PromptPage } from "../../src/promptHistory";

type ThreadId = string | null;
export type SendMessage = (text: string, attachments: Attachment[], editEventId?: string) => boolean;
// Slot zero is the unsent draft. Edits to recalled text stay local to this walk.
export type Recall = PromptPage & { index: number; caret: number };
type Content = { text: string; attachments: Attachment[] };
type Draft = Content & {
  recall?: Recall | null;
  reading: boolean;
  edit: { eventId: string; previous: Content } | null;
  failed: Content[];
};

const EMPTY: Draft = { text: "", attachments: [], reading: false, edit: null, failed: [] };
const FILE_LIMIT = "Attach up to 10 files totaling 20 MB.";

/**
 * Each webview holds its own unsent messages in memory. The null key belongs
 * to New Session. Text and files stay out of the persisted UI settings.
 */
export class ComposerDrafts {
  private readonly drafts = new Map<ThreadId, Draft>();
  private readonly reads = new Map<ThreadId, { id: ThreadId }>();
  private readonly listeners = new Set<() => void>();
  private ids = new Set<ThreadId>();

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  get(id: ThreadId): Draft {
    return this.drafts.get(id) ?? EMPTY;
  }

  // The list of chats only needs an update when a draft appears or disappears.
  threadIds = (): ReadonlySet<ThreadId> => this.ids;

  private save(id: ThreadId, draft: Draft) {
    const occupied = !!(draft.text || draft.recall?.texts[0] || draft.attachments.length || draft.reading || draft.edit || draft.failed.length);
    if (occupied) this.drafts.set(id, draft);
    else this.drafts.delete(id);
    if (this.ids.has(id) !== occupied) this.ids = new Set(this.drafts.keys());
    for (const listener of this.listeners) listener();
  }

  forget(id: string) {
    this.reads.delete(id);
    if (this.drafts.has(id)) this.save(id, EMPTY);
  }

  /** A provider change keeps this editor and its unsent work. Event ids
   * belong to the archived transcript, so an edit becomes ordinary text. */
  continueIn(from: ThreadId, to: string) {
    const draft = this.drafts.get(from);
    if (!draft || from === to) return;
    const read = this.reads.get(from);
    if (read) {
      this.reads.delete(from);
      read.id = to;
      this.reads.set(to, read);
    }
    const previous = draft.edit?.previous;
    const failed = [...draft.failed];
    if (previous?.text || previous?.attachments.length) failed.push(previous);
    const target = this.drafts.get(to);
    if (target) failed.push({ text: target.text, attachments: target.attachments }, ...target.failed);
    this.drafts.delete(from);
    this.drafts.set(to, { ...draft, edit: null, failed });
    this.ids = new Set(this.drafts.keys());
    for (const listener of this.listeners) listener();
  }

  setText(id: ThreadId, text: string, recall = this.get(id).recall) {
    this.save(id, { ...this.get(id), text, recall });
  }

  removeFile(id: ThreadId, fileId: string) {
    const draft = this.get(id);
    this.save(id, { ...draft, attachments: draft.attachments.filter((file) => file.id !== fileId) });
  }

  async addFiles(id: ThreadId, files: File[]) {
    const draft = this.get(id);
    if (!files.length || draft.reading) return;
    if (draft.attachments.length + files.length > 10 ||
        attachmentBytes(draft.attachments) + files.reduce((total, file) => total + file.size, 0) > MAX_BYTES) {
      throw new Error(t(FILE_LIMIT));
    }
    const read = { id };
    this.reads.set(id, read);
    this.save(id, { ...draft, reading: true });
    try {
      const added = await readAttachments(files);
      // The reader can finish after typing, switching chats or deleting this chat.
      if (this.reads.get(read.id) === read) {
        const current = this.get(read.id);
        this.save(read.id, { ...current, reading: false, attachments: [...current.attachments, ...added] });
      }
    } catch (error) {
      if (this.reads.get(read.id) === read) this.save(read.id, { ...this.get(read.id), reading: false });
      throw error;
    } finally {
      if (this.reads.get(read.id) === read) this.reads.delete(read.id);
    }
  }

  beginEdit(id: string, eventId: string, message: string) {
    const draft = this.get(id);
    if (draft.reading) return;
    const previous = draft.edit?.previous ?? { text: draft.text, attachments: draft.attachments };
    this.save(id, { ...draft, ...unpackMessage(message), edit: { eventId, previous } });
  }

  finishEdit(id: ThreadId) {
    const draft = this.get(id);
    if (draft.edit) this.save(id, { ...draft, ...draft.edit.previous, edit: null });
  }

  submit(id: ThreadId, appOnly: boolean, send: SendMessage) {
    const draft = this.get(id);
    if (draft.reading) return;
    // Local commands consume only the text. Files must never become part
    // of a setting such as the model name or disappear on /status.
    if (appOnly) {
      if (send(draft.text, [])) this.setText(id, "", null);
      return;
    }
    if (!send(draft.text, draft.attachments, draft.edit?.eventId)) return;
    // Edits stay available until the host acknowledges the replacement.
    if (!draft.edit) this.save(id, { ...draft, text: "", attachments: [], recall: null });
  }

  recover(id: ThreadId, message: string) {
    const draft = this.get(id);
    const content = unpackMessage(message);
    if (draft === EMPTY) {
      this.save(id, { ...EMPTY, ...content });
    } else {
      this.save(id, { ...draft, failed: [...draft.failed, content] });
    }
  }

  dismiss(id: ThreadId) {
    const draft = this.get(id);
    this.save(id, { ...draft, failed: draft.failed.slice(1) });
  }

  restore(id: ThreadId) {
    const draft = this.get(id);
    const [message, ...failed] = draft.failed;
    if (!message || draft.reading || draft.edit) return;
    const attachments = [...draft.attachments, ...message.attachments];
    if (attachments.length > 10 || attachmentBytes(attachments) > MAX_BYTES) throw new Error(t(FILE_LIMIT));
    const text = [draft.text, message.text].filter(Boolean).join("\n\n");
    this.save(id, { ...draft, text, attachments, failed });
  }
}
