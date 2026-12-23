import type { AgentThreadEvent, ThreadDetails } from './types';

/** Coalesce token bursts to one paint while preserving completions and order. */
export function createEventBatcher(deliver: (events: AgentThreadEvent[]) => void, schedule: (callback: () => void) => number, cancel: (id: number) => void) {
  const pending = new Map<string, AgentThreadEvent>();
  let frame: number | null = null;
  const flush = () => {
    if (frame !== null) cancel(frame);
    frame = null;
    const events = [...pending.values()]; pending.clear();
    if (events.length) deliver(events);
  };
  return {
    enqueue(event: AgentThreadEvent) {
      const previous = pending.get(event.id);
      pending.set(event.id, previous ? mergeThreadEvents([previous], [event])[0] : event);
      if (frame === null) frame = schedule(flush);
    },
    flush,
    dispose() { if (frame !== null) cancel(frame); frame = null; pending.clear(); },
  };
}

const streaming = (event: AgentThreadEvent) =>
  (event.data as { streaming?: boolean } | null)?.streaming;

/** Structural equality for values that arrived as JSON. */
function sameJson(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const left = a as Record<string, unknown>, right = b as Record<string, unknown>;
  const keys = Object.keys(left);
  if (keys.length !== Object.keys(right).length) return false;
  return keys.every((key) => key in right && sameJson(left[key], right[key]));
}

function sameEvent(a: AgentThreadEvent, b: AgentThreadEvent): boolean {
  return (
    a.text === b.text &&
    a.ts === b.ts &&
    a.kind === b.kind &&
    a.role === b.role &&
    a.turn_id === b.turn_id &&
    (a.client_message_id ?? null) === (b.client_message_id ?? null) &&
    sameJson(a.data, b.data)
  );
}

/** The version to show. An unchanged event keeps its object, so its row does not render again. */
function newerEvent(event: AgentThreadEvent, update: AgentThreadEvent): AgentThreadEvent {
  // A history refresh can recover a completion missed by the live listener.
  if (streaming(event) === false && streaming(update) === true) return event;
  // Both snapshots are cumulative while streaming. A delayed history/live
  // callback must never rewind text that has already reached the screen.
  if (
    streaming(event) === true &&
    streaming(update) === true &&
    (update.text?.length ?? 0) < (event.text?.length ?? 0)
  )
    return event;
  return sameEvent(event, update) ? event : update;
}

/**
 * Merge event updates once per frame, preserving unaffected objects. The same
 * array comes back when nothing changed, so nothing downstream is rebuilt.
 */
export function mergeThreadEvents(
  current: AgentThreadEvent[],
  updates: AgentThreadEvent[],
): AgentThreadEvent[] {
  if (!updates.length) return current;
  const pending = new Map(updates.map((event) => [event.id, event]));
  let changed = false;
  const next = current.map((event) => {
    const update = pending.get(event.id);
    if (!update) return event;
    pending.delete(event.id);
    const merged = newerEvent(event, update);
    if (merged !== event) changed = true;
    return merged;
  });
  if (!changed && !pending.size) return current;
  return pending.size ? [...next, ...pending.values()] : next;
}

/** The part of a conversation the window holds, and whether older events exist. */
export type TranscriptWindow = { events: AgentThreadEvent[]; hasEarlier: boolean };

/**
 * Apply the newest part of the transcript as the host knows it. The tail is
 * complete from its first event on, so rows deleted by an edited message go
 * away, while older pages the user already opened stay in place.
 */
export function applyTranscriptTail(
  current: TranscriptWindow,
  tail: TranscriptWindow,
): TranscriptWindow {
  if (!tail.events.length) return tail;
  const start = current.events.findIndex((event) => event.id === tail.events[0].id);
  // No overlap: this view missed a stretch, so older rows would hide a hole.
  if (start < 0) return tail;
  const known = new Map(current.events.slice(start).map((event) => [event.id, event]));
  const events = tail.events.map((event) => {
    const previous = known.get(event.id);
    return previous ? newerEvent(previous, event) : event;
  });
  const unchanged =
    events.length === current.events.length - start &&
    events.every((event, index) => event === current.events[start + index]);
  const hasEarlier = start > 0 ? current.hasEarlier : tail.hasEarlier;
  if (unchanged) {
    return hasEarlier === current.hasEarlier ? current : { events: current.events, hasEarlier };
  }
  return { events: [...current.events.slice(0, start), ...events], hasEarlier };
}

/** The details to show after a snapshot of the conversation that is already open. */
export function mergeThreadDetails(
  current: ThreadDetails | null | undefined,
  incoming: ThreadDetails,
): ThreadDetails {
  const shown = { events: current?.events ?? [], hasEarlier: current?.hasEarlierEvents ?? false };
  if (incoming.transcript === 'unchanged') {
    // Nothing to keep: the transcript itself is still on its way.
    if (!current || current.transcript === 'unchanged') return { ...incoming, events: shown.events, hasEarlierEvents: shown.hasEarlier };
    return { ...incoming, events: shown.events, hasEarlierEvents: shown.hasEarlier, transcript: 'tail' };
  }
  const next = incoming.transcript === 'tail'
    ? applyTranscriptTail(shown, { events: incoming.events, hasEarlier: incoming.hasEarlierEvents ?? false })
    : { events: mergeThreadEvents(shown.events, incoming.events), hasEarlier: incoming.hasEarlierEvents ?? false };
  return { ...incoming, events: next.events, hasEarlierEvents: next.hasEarlier };
}

/** Put an older page in front of what the window already shows. */
export function prependEarlierEvents(
  current: TranscriptWindow,
  page: TranscriptWindow,
): TranscriptWindow {
  const known = new Set(current.events.map((event) => event.id));
  const older = page.events.filter((event) => !known.has(event.id));
  if (!older.length && page.hasEarlier === current.hasEarlier) return current;
  return {
    events: older.length ? [...older, ...current.events] : current.events,
    hasEarlier: page.hasEarlier,
  };
}

const TOOL_KINDS = new Set(['tool_use', 'tool_call', 'tool_result', 'file_changed']);

/** True when a tool run would not be cut in two by starting the window at `index`. */
function startsBlock(events: AgentThreadEvent[], index: number): boolean {
  return (
    !TOOL_KINDS.has(events[index].kind) ||
    !TOOL_KINDS.has(events[index - 1].kind) ||
    events[index].turn_id !== events[index - 1].turn_id
  );
}

/**
 * Let go of the oldest rows once a long run has outgrown `limit`. They stay in
 * the daemon and come back through "Show earlier messages".
 */
export function trimTranscript(
  current: TranscriptWindow,
  limit: number,
  keep: number,
): TranscriptWindow {
  if (current.events.length <= limit) return current;
  const target = current.events.length - keep;
  let start = target;
  // Prefer a slightly longer window over a tool run that starts in its middle.
  for (let index = target; index > 0 && target - index < (limit - keep) / 2; index--) {
    if (startsBlock(current.events, index)) {
      start = index;
      break;
    }
  }
  return { events: current.events.slice(start), hasEarlier: true };
}

/** Keep live updates received during a fetch, without retaining deleted rows. */
export function mergeSnapshot<T extends { id: string }>(snapshot: T[], updates: T[]): T[] {
  const byId = new Map(snapshot.map((item) => [item.id, item]));
  for (const item of updates) byId.set(item.id, item);
  return [...byId.values()];
}
