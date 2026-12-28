import type { AgentThread, AgentThreadEvent } from "./types";
import { sessionBranches } from "../sessionBranches";
import { promptTexts, type PromptCursor, type PromptPage } from "../promptHistory";

/** How many events a view gets when it opens a conversation, and per older page. */
export const TRANSCRIPT_PAGE = 600;

export type TranscriptPage = { events: AgentThreadEvent[]; hasEarlier: boolean };

export type TranscriptTail = TranscriptPage & {
  /** Changes whenever the events were loaded again instead of being continued. */
  key: string;
};

export type FetchTranscript = (
  threadId: string,
  page: { limit: number; before?: string | null },
) => Promise<AgentThreadEvent[]>;

/** Read outside the visible transcript without moving its scroll position or
 * sending tool output to the webview. A single turn can span many pages. */
export async function earlierPrompts(
  threads: AgentThread[], threadId: string, cursor: PromptCursor, fetch: FetchTranscript,
): Promise<PromptPage> {
  const thread = threads.find(t => t.id === threadId);
  const branch = thread && sessionBranches(threads.filter(t => t.project_id === thread.project_id)).get(threadId);
  const parts = branch ? [branch.head, ...branch.earlier] : [];
  let index = parts.findIndex(part => part.id === cursor.partId);
  let before = cursor.before;
  const seen = new Set<string>();
  while (index >= 0 && parts[0].id === threadId) {
    if (!before) index++;
    const partId = parts[index]?.id;
    if (!partId) break;
    const events = await fetch(partId, { limit: TRANSCRIPT_PAGE + 1, before });
    const next = events.length > TRANSCRIPT_PAGE ? events[1].id : null;
    if (next && (next === before || seen.has(next))) break;
    if (next) seen.add(next);
    const texts = promptTexts(partId, events.slice(-TRANSCRIPT_PAGE));
    if (texts.length) return { texts, older: next || parts[index + 1] ? { partId, before: next } : null };
    before = next;
  }
  return { texts: [], older: null };
}

type Loading = {
  threadId: string;
  live: Map<string, AgentThreadEvent>;
  promise: Promise<void>;
};

/**
 * The newest part of the open conversation: loaded once, then kept current by
 * the live event stream. The daemon stores every event before it publishes it,
 * so nothing falls in between unless the stream itself reports a gap. This is
 * what lets a refresh leave the transcript out. A long task holds tens of
 * thousands of events, and sending all of them twice a second is what used to
 * fill the memory of the window and slow VS Code down.
 */
export class TranscriptCache {
  private threadId: string | null = null;
  private events = new Map<string, AgentThreadEvent>();
  private hasEarlier = false;
  private generation = 0;
  private loading: Loading | null = null;

  constructor(private readonly pageSize = TRANSCRIPT_PAGE) {}

  /** Make sure the newest events of `threadId` are loaded. */
  async ensure(threadId: string, fetch: FetchTranscript): Promise<void> {
    // A gap reported while the events were on their way makes them unusable.
    for (let attempt = 0; attempt < 3 && this.threadId !== threadId; attempt++) {
      if (this.loading?.threadId !== threadId) this.loading = this.load(threadId, fetch);
      await this.loading.promise;
    }
  }

  /** Add a live event. Events of other conversations are ignored. */
  apply(event: AgentThreadEvent): void {
    if (this.loading?.threadId === event.thread_id) put(this.loading.live, event);
    if (this.threadId !== event.thread_id) return;
    put(this.events, event);
    if (this.events.size <= this.pageSize * 2) return;
    this.events = new Map([...this.events].slice(-this.pageSize));
    this.hasEarlier = true;
  }

  /** Events were missed or removed: load them again before the next snapshot. */
  invalidate(): void {
    this.threadId = null;
    this.loading = null;
    this.events = new Map();
    this.hasEarlier = false;
  }

  tail(threadId: string | null): TranscriptTail | null {
    if (!threadId || this.threadId !== threadId) return null;
    return {
      key: `${threadId}:${this.generation}`,
      events: [...this.events.values()],
      hasEarlier: this.hasEarlier,
    };
  }

  /** Whether a view that received `key` in full only needs the live events since. */
  isCurrent(threadId: string | null, key: string | null): boolean {
    return !!threadId && this.threadId === threadId && key === `${threadId}:${this.generation}`;
  }

  /** The page of events right before `before`. */
  async earlier(threadId: string, before: string, fetch: FetchTranscript): Promise<TranscriptPage> {
    return this.page(await fetch(threadId, { limit: this.pageSize + 1, before }));
  }

  private load(threadId: string, fetch: FetchTranscript): Loading {
    const loading: Loading = { threadId, live: new Map(), promise: Promise.resolve() };
    loading.promise = (async () => {
      try {
        const page = this.page(await fetch(threadId, { limit: this.pageSize + 1 }));
        if (this.loading !== loading) return;
        this.threadId = threadId;
        this.generation += 1;
        this.hasEarlier = page.hasEarlier;
        this.events = new Map(page.events.map((event) => [event.id, event]));
        for (const event of loading.live.values()) put(this.events, event);
      } finally {
        if (this.loading === loading) this.loading = null;
      }
    })();
    return loading;
  }

  /** One event more than a page is requested, to learn whether older ones exist. */
  private page(events: AgentThreadEvent[]): TranscriptPage {
    return {
      events: events.slice(-this.pageSize),
      hasEarlier: events.length > this.pageSize,
    };
  }
}

function isStreaming(event: AgentThreadEvent): boolean | undefined {
  return (event.data as { streaming?: boolean } | null)?.streaming;
}

/** Streaming updates are cumulative, so an older one must not rewind the text. */
function put(events: Map<string, AgentThreadEvent>, event: AgentThreadEvent): void {
  const previous = events.get(event.id);
  if (previous && isStreaming(event)) {
    if (isStreaming(previous) === false) return;
    if ((event.text?.length ?? 0) < (previous.text?.length ?? 0)) return;
  }
  events.set(event.id, event);
}
