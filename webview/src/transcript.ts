import { accountProviders, isAccountProvider } from "../../src/accountProviders";
import { getLanguage, t } from "../../src/i18n";
import { assistantMessageText, displayMessage } from "../../src/chatMessage";
import type {
  ActivityEvent,
  AgentKind,
  AgentThread,
  AgentThreadEvent,
  CloudRun,
  QueuedTurn,
} from "./types";
import { formHistory, questionsFromEvent, type FormAnswer } from "./userQuestions";

/** Icon names the transcript may ask the view for, so the glyph carries the
 * meaning (a clock waits, an alert failed) rather than merely echoing the tone. */
export type TransitionIcon =
  | "clock"
  | "refresh"
  | "alert"
  | "queue"
  | "cloud"
  | "terminal";

export type TranscriptItem =
  | { type: "event"; event: AgentThreadEvent }
  | { type: "answers"; id: string; ts: string; rows: FormAnswer[] }
  | {
      type: "transition";
      id: string;
      tone: "info" | "warning" | "danger";
      text: string;
      detail?: string | null;
      icon?: TransitionIcon;
    }
  | FailureItem
  | { type: "pending"; id: string; text: string; firstTurn?: boolean };

/** Why a run stopped, in the words of the provider or of Infinite AI Workflow. */
export type FailureItem = {
  type: "failure";
  id: string;
  /** A warning is about something that passes by itself. */
  tone: "warning" | "danger";
  text: string;
  ts: string;
};

export type PendingTranscriptMessage = {
  id: string;
  text: string;
  firstTurn?: boolean;
};

export type ToolTranscriptBlock = { type: "tools"; id: string; events: AgentThreadEvent[] };
export type TranscriptBlock = TranscriptItem | ToolTranscriptBlock;

// The daemon stores calls as `tool_use`. `tool_call` is the name older fixtures use.
const TOOL_KINDS = new Set(["tool_use", "tool_call", "tool_result", "file_changed"]);

/**
 * Keep native tool calls/results together between conversational messages. A
 * question to the user is a tool call too, but it stays a card of its own. Pass
 * the previous result to get the same block back for a run that did not change.
 */
export function groupToolRuns(
  items: TranscriptItem[],
  previousBlocks: TranscriptBlock[] = [],
): TranscriptBlock[] {
  const blocks: TranscriptBlock[] = [];
  for (const item of items) {
    if (
      item.type === "event" &&
      TOOL_KINDS.has(item.event.kind) &&
      !questionsFromEvent(item.event).length
    ) {
      const previous = blocks[blocks.length - 1];
      if (previous?.type === "tools" && previous.events[0].turn_id === item.event.turn_id) previous.events.push(item.event);
      else blocks.push({ type: "tools", id: item.event.id, events: [item.event] });
    } else blocks.push(item);
  }
  const known = new Map<string, ToolTranscriptBlock>();
  for (const block of previousBlocks) if (block.type === "tools") known.set(block.id, block);
  return blocks.map((block) => {
    if (block.type !== "tools") return block;
    const previous = known.get(block.id);
    return previous && sameItems(previous.events, block.events) ? previous : block;
  });
}

function sameItems<T>(a: T[], b: T[]): boolean {
  return a.length === b.length && a.every((item, index) => item === b[index]);
}

export function reconcilePendingMessages(input: {
  pending: PendingTranscriptMessage[];
  selectedStatus: AgentThread["status"] | null | undefined;
  events: AgentThreadEvent[];
  queued: QueuedTurn[];
}): PendingTranscriptMessage[] {
  if (!input.selectedStatus || input.selectedStatus === "draft") {
    return input.pending;
  }
  const remaining = input.pending.filter((item) => {
    // Keep the optimistic first bubble mounted while the welcome screen exits.
    // The persisted duplicate is hidden by the view until assistant output
    // starts, which gives the layout one stable element to animate.
    if (
      item.firstTurn &&
      input.selectedStatus === "running" &&
      !input.events.some((event) => event.role === "assistant")
    ) {
      return true;
    }
    if (
      input.events.some((event) => eventClientMessageId(event) === item.id) ||
      input.queued.some((turn) => turn.client_message_id === item.id)
    ) {
      return false;
    }
    // Legacy snapshots did not include client ids; only use text matching when
    // no stable id exists on either side.
    const legacyEventMatch = input.events.some(
      (event) =>
        !eventClientMessageId(event) &&
        event.role === "user" &&
        (event.text ?? "").trim() === item.text,
    );
    if (legacyEventMatch) return false;
    return !input.queued.some(
      (turn) => !turn.client_message_id && turn.message.trim() === item.text,
    );
  });
  // The same array means "nothing to render again".
  return remaining.length === input.pending.length ? input.pending : remaining;
}

import { groupLabel } from "../../src/accountGroups";
export function buildTranscriptItems(input: {
  position?: number;
  groupWait?: string;
  thread: AgentThread | null;
  events: AgentThreadEvent[];
  questions?: readonly { id: string }[];
  activities: ActivityEvent[];
  queued: QueuedTurn[];
  cloudRuns: CloudRun[];
  pending?: PendingTranscriptMessage[];
  /** Set when `events` is only the newest part of the conversation. */
  hasEarlierEvents?: boolean;
}): TranscriptItem[] {
  // Notices about messages that are not loaded would pile up above the oldest
  // row. They come back together with the messages they belong to.
  const oldest = input.hasEarlierEvents ? Date.parse(input.events[0]?.ts ?? "") || 0 : 0;
  const activities = oldest
    ? input.activities.filter((activity) => (Date.parse(activity.ts) || 0) >= oldest)
    : input.activities;
  const items: TranscriptItem[] = [];
  const transitionIds = new Set<string>();
  const noAssistantUserTexts = new Set<string>();
  const pending = input.pending ?? [];
  const pendingIds = new Set(pending.map((message) => message.id));
  // Where each optimistic bubble sits once its persisted twin exists. The view
  // keeps the bubble and hides the twin (it animates the first turn), so the
  // bubble has to inherit the twin's place in the conversation — otherwise
  // anything anchored to that message, like a rate-limit notice, sorts above the
  // bubble and then jumps below it when the bubble is finally dropped.
  const sortKeys = new Map<string, number>();
  let suppressedUsageLimit = false;
  let limitTransitionAdded = false;

  const forms = formHistory(input.events);
  for (const event of input.events) {
    // A non-blocking form and its history item share an id. Show its
    // transcript summary only after the card leaves the composer.
    if (input.questions?.some(q => q.id === event.id)) continue;
    // question_asked is a copy for conversation memory. Keep the public
    // answers separate from both system envelopes and editable user turns.
    if (event.kind === "question_asked" || forms.paired.has(event.id)) continue;
    const rows = forms.answers.get(event.id);
    if (rows) {
      items.push({ type: "answers", id: event.id, ts: event.ts, rows });
      continue;
    }
    const failure = failureFromEvent(event);
    if (failure) {
      items.push(failure);
      continue;
    }
    if (isRoutineEvent(event)) {
      if (event.kind === "usage_limit") suppressedUsageLimit = true;
      continue;
    }
    if (event.role === "user") {
      const clientId = eventClientMessageId(event);
      if (clientId && pendingIds.has(clientId)) {
        sortKeys.set(clientId, Date.parse(event.ts) || 0);
        continue;
      }
      const text = publicUserMessage(event.text ?? "").trim();
      if (text && noAssistantUserTexts.has(text)) continue;
      if (text) noAssistantUserTexts.add(text);
      items.push({ type: "event", event: displayedEvent(event, text) });
      continue;
    } else if (event.role === "assistant" || event.role === "tool") {
      noAssistantUserTexts.clear();
    }
    if (event.role === "assistant" && (event.kind === "assistant_text" || event.kind === "message")) {
      const text = assistantMessageText(event);
      if (text) items.push({ type: "event", event: displayedEvent(event, text) });
      continue;
    }
    items.push({ type: "event", event });
  }

  const superseded = supersededActivities(activities);
  for (const activity of activities) {
    if (superseded.has(activity.id)) {
      limitTransitionAdded = true;
      continue;
    }
    const transition = transitionFromActivity(activity);
    if (!transition) continue;
    if (isLimitActivity(activity.kind)) limitTransitionAdded = true;
    transitionIds.add(transition.id);
    items.push(transition);
  }

  // The notice about a limit may be older than the activity that is kept. It is
  // only worth repeating while the limit still decides what the chat does.
  const original = input.thread?.original_agent ?? input.thread?.preferred_agent;
  const waiting = input.thread?.status === "waiting_for_limit";
  // Preflight can queue a new message before any turn or user event exists.
  // Keep the accepted request visible until the scheduler starts it.
  if (waiting) {
    for (const turn of input.queued) {
      const id = turn.client_message_id;
      if (!turn.echo_user_message || !id || pendingIds.has(id) ||
          input.events.some(event => eventClientMessageId(event) === id)) continue;
      items.push({
        type: "transition", id: `waiting-${turn.id}`, tone: "warning", icon: "clock",
        text: input.thread?.handoff_state === "waiting_for_slot"
          ? [groupLabel("slot"), input.position && groupLabel("position") + " " + input.position].filter(Boolean).join(" · ")
          : input.groupWait ?? t("Waiting for quota"), detail: publicUserMessage(displayMessage(turn.message)),
      });
    }
  }
  if (waiting && input.groupWait && !items.some(i => i.type === "transition" && i.text === input.groupWait)) {
    items.push({ type: "transition", id: "group-wait", tone: "warning", icon: "clock", text: input.groupWait });
  }
  const fallback = waiting || input.thread?.fallback_agent === original ? null : input.thread?.fallback_agent;
  if (!input.groupWait && suppressedUsageLimit && !limitTransitionAdded && input.thread && (waiting || fallback)) {
    const text = fallback
      ? t("{0} rate-limited, switching to {1}", labelAgent(original), labelAgent(fallback))
      : t("{0} rate-limited, waiting for the reset", labelAgent(original));
    items.push({
      type: "transition",
      id: `usage-limit-${input.thread.id}`,
      tone: fallback ? "warning" : "danger",
      text,
      detail: input.thread.limit_reset_at
        ? t("Resets at {0}", formatReset(input.thread.limit_reset_at))
        : null,
      icon: fallback ? "refresh" : "clock",
    });
  }

  for (const run of input.cloudRuns) {
    if (!isActiveCloudRun(run.status)) continue;
    const id = `cloud-active-${run.id}`;
    if (transitionIds.has(id)) continue;
    items.push({
      type: "transition",
      id,
      tone: run.status === "stalled" ? "warning" : "info",
      text: t("Continuing in {0} Cloud", labelAgent(run.agent_kind)),
      detail: run.url ?? run.branch,
      icon: "cloud",
    });
  }

  for (const message of pending) {
    items.push({
      type: "pending",
      id: message.id,
      text: message.text,
      firstTurn: message.firstTurn,
    });
  }

  for (const [id, key] of sendTimeAnchors(activities, input.events)) {
    sortKeys.set(id, key);
  }
  const activityTimes = new Map(
    activities.map((activity) => [`activity-${activity.id}`, Date.parse(activity.ts) || 0]),
  );
  // One key per item: comparing through the raw timestamps would parse every
  // date and search every activity again for each comparison.
  const sorted = items
    .map((item) => ({ item, key: itemTs(item, input.cloudRuns, activityTimes, sortKeys) }))
    .sort((a, b) => a.key - b.key)
    .map(({ item }) => item);
  const retries = new Set(
    activities
      .filter((activity) => activity.kind === "thread.retry_scheduled")
      .map((activity) => `activity-${activity.id}`),
  );
  return withoutRepeatedFailures(sorted, retries);
}

/** What the user has to know about a run that did not come to its end. */
function failureFromEvent(event: AgentThreadEvent): FailureItem | null {
  if (event.role !== "system") return null;
  const text = event.text?.trim();
  const data = asRecord(event.data);
  // A refused account has a notice of its own, with what happens to the chat.
  const told = event.kind === "awaiting_approval" || (event.kind === "error" && !data.account_problem);
  if (!text || !told) return null;
  const passes = event.kind === "awaiting_approval" || data.retryable === true;
  return { type: "failure", id: event.id, tone: passes ? "warning" : "danger", text, ts: event.ts };
}

/**
 * During an outage a chat is tried again many times. As long as nothing else
 * happens in between, only the last failure and its next try are news.
 */
function withoutRepeatedFailures(items: TranscriptItem[], retries: Set<string>): TranscriptItem[] {
  const kept: TranscriptItem[] = [];
  let laterFailure = false;
  let laterRetry = false;
  for (const item of [...items].reverse()) {
    const failure = item.type === "failure";
    const retry = item.type === "transition" && retries.has(item.id);
    if (!failure && !retry) {
      laterFailure = laterRetry = false;
    } else if (laterFailure || (retry && laterRetry)) {
      continue;
    }
    laterFailure ||= failure;
    laterRetry ||= retry;
    kept.push(item);
  }
  return kept.reverse();
}

const displayedEvents = new WeakMap<AgentThreadEvent, AgentThreadEvent>();

/** Keep the same object for the rendered message across snapshot updates. */
function displayedEvent(event: AgentThreadEvent, text: string): AgentThreadEvent {
  if (text === event.text) return event;
  const known = displayedEvents.get(event);
  if (known) return known;
  const displayed = { ...event, text };
  displayedEvents.set(event, displayed);
  return displayed;
}

/**
 * Some transitions announce something they immediately resolve, and the outcome
 * already carries the news: "Codex rate-limited" next to "Codex rate-limited,
 * switching to Claude" says it twice, as does "Codex is available again,
 * switching back" next to "Back on Codex". Keep only the outcome. An opener that
 * never resolves still speaks for itself, which is what makes it worth showing.
 */
function supersededActivities(activities: ActivityEvent[]): Set<string> {
  const ordered = [...activities].sort(
    (a, b) => (Date.parse(a.ts) || 0) - (Date.parse(b.ts) || 0),
  );
  const superseded = new Set<string>();
  ordered.forEach((activity, index) => {
    const agent = openerAgent(activity);
    if (!agent) return;
    for (const later of ordered.slice(index + 1)) {
      // A repeat of the same opener starts a new episode: stop looking, so an
      // earlier unresolved opener is never cancelled by a later one's outcome.
      if (later.kind === activity.kind && openerAgent(later) === agent) break;
      if (!resolves(activity.kind, later, agent)) continue;
      superseded.add(activity.id);
      break;
    }
  });
  return superseded;
}

/** The agent an opening transition is about, or null if it does not open one. */
function openerAgent(activity: ActivityEvent): AgentKind | null {
  const payload = asRecord(activity.payload);
  if (activity.kind === "thread.agent_limited") return parseAgent(payload.agent);
  if (activity.kind === "thread.switchback_started") return parseAgent(payload.to);
  return null;
}

function resolves(
  opener: string,
  activity: ActivityEvent,
  agent: AgentKind | null,
): boolean {
  const payload = asRecord(activity.payload);
  if (opener === "thread.agent_limited") {
    switch (activity.kind) {
      case "thread.fallback_started":
        return parseAgent(payload.from) === agent;
      case "thread.account_switched":
        return parseAgent(payload.from_agent) === agent;
      case "thread.fallback_waiting":
      case "thread.fallback_disabled":
        return parseAgent(payload.agent) === agent;
      default:
        return false;
    }
  }
  if (opener === "thread.switchback_started") {
    return (
      activity.kind === "thread.switchback_completed" &&
      parseAgent(payload.agent) === agent
    );
  }
  return false;
}

/**
 * The daemon checks limits while starting a turn, which happens before the
 * user's message is persisted, so those activities carry an earlier timestamp
 * than the message that triggered them. Anchoring them to that message keeps the
 * transcript in the order the user experienced it: they ask, the workbench says
 * the agent is limited and what it is switching to, then the answer arrives.
 * Only send-time checks carry one of these reasons; a limit hit mid-run is
 * already in the right place.
 */
const SEND_TIME_LIMIT_REASONS = new Set([
  "preflight",
  "known_limited",
  "no_ready_fallback",
  "auto_switch_disabled",
]);

function sendTimeAnchors(
  activities: ActivityEvent[],
  events: AgentThreadEvent[],
): Map<string, number> {
  const userTimes = events
    .filter((event) => event.role === "user" && !isRoutineEvent(event))
    .map((event) => Date.parse(event.ts) || 0)
    .sort((a, b) => a - b);
  const anchors = new Map<string, number>();
  for (const activity of activities) {
    if (!isLimitActivity(activity.kind)) continue;
    const payload = asRecord(activity.payload);
    const reason = payload.reason;
    // Without a run there was no account to switch from.
    const beforeRun = activity.kind === "thread.account_switched" && payload.from_name === null;
    if (!beforeRun && (typeof reason !== "string" || !SEND_TIME_LIMIT_REASONS.has(reason))) {
      continue;
    }
    const ts = Date.parse(activity.ts) || 0;
    const trigger = userTimes.find((time) => time >= ts);
    // Until the message is persisted it is still the optimistic bubble at the
    // end of the transcript, so trail everything rather than briefly sorting
    // above it and then jumping once the real event lands.
    // Half a millisecond lands the notice after the message but before any reply.
    anchors.set(
      `activity-${activity.id}`,
      trigger === undefined ? TRAILING_RANK : trigger + 0.5,
    );
  }
  return anchors;
}

function isRoutineEvent(event: AgentThreadEvent): boolean {
  // Provider/system envelopes are operational metadata, never conversation.
  // Keeping this boundary here prevents a newly introduced system-prompt event
  // from accidentally becoming visible just because the renderer understands it.
  if (event.role === "system") return true;
  if (event.kind === "session_started") return true;
  if (event.kind === "token_usage") return true;
  if (event.kind === "usage_limit") return true;
  if (event.kind === "session_ended") {
    const status = String((event.data as { status?: unknown } | null)?.status ?? event.text ?? "")
      .toLowerCase();
    return status === "completed" || status === "interrupted" || status === "failed";
  }
  return false;
}

/**
 * App-owned slash commands are expanded into provider instructions before they
 * leave the webview. Persisted transcripts must show what the user typed, not
 * those internal implementation prompts.
 */
export function publicUserMessage(value: string): string {
  const text = value.trim();
  const commands: Array<[RegExp, string]> = [
    [/^Create an implementation plan[\s\S]*?\n\nRequest:\n([\s\S]+)$/i, "plan"],
    [/^Perform a read-only code review[\s\S]*?\n\nScope:\n([\s\S]+)$/i, "review"],
    [/^Perform a read-only security review[\s\S]*?\n\nScope:\n([\s\S]+)$/i, "security-review"],
    [/^Diagnose and fix the concrete problem[\s\S]*?\n\nProblem:\n([\s\S]+)$/i, "debug"],
  ];
  for (const [pattern, command] of commands) {
    const match = pattern.exec(text);
    if (match) return `/${command} ${match[1].trim()}`;
  }
  if (/^Initialize durable agent guidance for /i.test(text)) return "/init";
  if (/^Simplify [\s\S]+ without changing observable behavior\./i.test(text)) return "/simplify";
  if (/^Build and launch [\s\S]+, then exercise the relevant behavior/i.test(text)) return "/run";
  if (/^Verify [\s\S]+ end to end\./i.test(text)) return "/verify";
  return value;
}

type TransitionItem = Extract<TranscriptItem, { type: "transition" }>;

function transitionFromActivity(activity: ActivityEvent): TransitionItem | null {
  const payload = asRecord(activity.payload);
  const agent = parseAgent(payload.agent);
  const from = parseAgent(payload.from);
  const to = parseAgent(payload.to);
  const reset = typeof payload.reset_at === "string" ? payload.reset_at : null;
  const detail = reset ? t("Resets at {0}", formatReset(reset)) : detailText(payload);
  switch (activity.kind) {
    case "thread.agent_limited":
      return transition(activity, "warning", t("{0} rate-limited", labelAgent(agent)), detail, "clock");
    case "thread.fallback_started":
      return transition(
        activity,
        "warning",
        t("{0} rate-limited, switching to {1}", labelAgent(from), labelAgent(to)),
        detail,
        "refresh",
      );
    case "thread.fallback_waiting":
      return transition(
        activity,
        "danger",
        t("{0} rate-limited, waiting for the reset", labelAgent(agent)),
        detail,
        "clock",
      );
    case "thread.fallback_disabled":
      return transition(
        activity,
        "danger",
        t("{0} rate-limited, auto-switch is off", labelAgent(agent)),
        detail,
        "clock",
      );
    case "thread.account_switched": {
      const remaining = payload.weekly_remaining;
      const detail = payload.rotation_strategy === "weekly_balance"
        ? typeof remaining === "number" && Number.isFinite(remaining)
          ? t("Balance limits · {0}% of weekly quota left", Math.round(remaining))
          : t("Weekly limits unavailable · followed account order")
        : null;
      return transition(activity, "warning", accountSwitchText(payload), detail, "refresh");
    }
    case "provider_account.rejected":
      // With another account to go on with, the switch tells the whole story.
      if (payload.next || payload.outdated) return null;
      return transition(
        activity,
        "danger",
        payload.reason === "blocked"
          ? t("{0} was refused by the provider, waiting for another account", accountLabel(payload.name, agent))
          : t("{0} needs a new sign-in, waiting for it", accountLabel(payload.name, agent)),
        typeof payload.message === "string" ? payload.message : null,
        "alert",
      );
    case "thread.switchback_started":
      return transition(
        activity,
        "info",
        t("{0} is available again, switching back", labelAgent(to)),
        null,
        "refresh",
      );
    case "thread.switchback_completed":
      return transition(activity, "info", t("Back on {0}", labelAgent(agent)), null, "refresh");
    case "thread.capacity_queued":
      return transition(
        activity,
        "info",
        t("Waiting for a free {0} slot", labelAgent(agent)),
        null,
        "queue",
      );
    // thread.context_handoff is not a context limit: it fires at the end of every
    // turn to roll that turn's progress into the thread's context files. Routine
    // bookkeeping, never a notice.
    case "thread.network_unavailable":
      return transition(
        activity,
        "warning",
        t("{0} lost its network connection", labelAgent(agent)),
        detailText(payload),
        "alert",
      );
    case "thread.network_waiting":
      return transition(activity, "warning", t("Waiting for the network to come back"), null, "clock");
    case "thread.retry_scheduled":
      return transition(activity, "info", t("Trying again at {0}", formatReset(String(payload.retry_at))), null, "clock");
    case "thread.local_fallback_started":
      return transition(
        activity,
        "warning",
        t("Cloud unavailable, switching to local {0}", labelAgent(to)),
        localProviderLabel(payload) ?? detail,
        "terminal",
      );
    case "thread.local_fallback_failed":
      return transition(activity, "danger", t("Local fallback failed"), detail, "alert");
    case "thread.local_switchback_started":
      return transition(
        activity,
        "info",
        t("Network is back, resuming {0}", labelAgent(agent)),
        null,
        "refresh",
      );
    case "thread.cloud_handoff_started":
      return transition(activity, "info", t("Continuing in {0} Cloud", labelAgent(agent)), detailText(payload), "cloud");
    case "thread.cloud_handoff_failed":
      return transition(activity, "danger", t("Cloud handoff failed"), detailText(payload), "alert");
    case "thread.cloud_reclaimed":
      return transition(activity, "info", t("Cloud run reclaimed"), detailText(payload), "cloud");
    default:
      return null;
  }
}

function accountLabel(name: unknown, agent: AgentKind | null): string {
  return typeof name === "string" && name ? name : t("The {0} account", labelAgent(agent));
}

/** Why the chat left its account, and which one goes on with it. */
function accountSwitchText(payload: Record<string, unknown>): string {
  const from = parseAgent(payload.from_agent);
  const to = parseAgent(payload.to_agent);
  const cause =
    payload.from_name === null
      ? t("No {0} account is ready", labelAgent(from))
      : payload.reason === "sign_in"
        ? t("{0} needs a new sign-in", accountLabel(payload.from_name, from))
        : payload.reason === "blocked"
          ? t("{0} was refused by the provider", accountLabel(payload.from_name, from))
          : payload.reason === "error" || payload.reason === "network" || payload.reason === "reset"
            ? t("{0} was unavailable", accountLabel(payload.from_name, from))
            : t("{0} reached its usage limit", accountLabel(payload.from_name, from));
  const next = typeof payload.to_name === "string" ? payload.to_name : t("another account");
  return t("{0}, continuing {1}with {2}", cause, from === to ? "" : t("in {0} ", labelAgent(to)), next);
}

function localProviderLabel(payload: Record<string, unknown>): string | null {
  const provider = payload.provider;
  if (provider === "ollama") return "Ollama";
  if (provider === "lm_studio") return "LM Studio";
  return null;
}

function transition(
  activity: ActivityEvent,
  tone: "info" | "warning" | "danger",
  text: string,
  detail: string | null,
  icon?: TransitionIcon,
): TransitionItem {
  return { type: "transition", id: `activity-${activity.id}`, tone, text, detail, icon };
}

function detailText(payload: Record<string, unknown>): string | null {
  for (const key of ["detail", "url", "reason", "branch"]) {
    const value = payload[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function isLimitActivity(kind: string): boolean {
  return (
    kind === "thread.agent_limited" ||
    kind === "thread.account_switched" ||
    kind === "thread.fallback_started" ||
    kind === "thread.fallback_waiting" ||
    kind === "thread.fallback_disabled"
  );
}

// Ranks for items that have no useful timestamp of their own. They sit far above
// any real epoch value, so they always trail the conversation in this order:
// the message the user just sent, then any notice about it.
const PENDING_RANK = 2e15;
const TRAILING_RANK = 3e15;

function itemTs(
  item: TranscriptItem,
  cloudRuns: CloudRun[],
  activityTimes: Map<string, number>,
  sortKeys: Map<string, number>,
): number {
  if (item.type === "event") return Date.parse(item.event.ts) || 0;
  if (item.type === "failure" || item.type === "answers") return Date.parse(item.ts) || 0;
  // An optimistic bubble holds its persisted twin's place once that lands, and
  // trails the transcript until then.
  if (item.type === "pending") return sortKeys.get(item.id) ?? PENDING_RANK;
  const anchored = sortKeys.get(item.id);
  if (anchored !== undefined) return anchored;
  const activityTime = activityTimes.get(item.id);
  if (activityTime !== undefined) return activityTime;
  const cloud = cloudRuns.find((run) => `cloud-active-${run.id}` === item.id);
  if (cloud) return Date.parse(cloud.last_activity_at ?? cloud.launched_at) || 0;
  return Number.MAX_SAFE_INTEGER;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function eventClientMessageId(event: AgentThreadEvent): string | null {
  if (event.client_message_id) return event.client_message_id;
  const data = asRecord(event.data);
  const id = data.client_message_id;
  return typeof id === "string" && id.trim() ? id.trim() : null;
}

function parseAgent(value: unknown): AgentKind | null {
  return isAccountProvider(value) ? value : null;
}

function labelAgent(agent: AgentKind | null | undefined): string {
  if (agent === "claude_code") return "Claude";
  return agent ? accountProviders[agent].name : t("Agent");
}

function formatReset(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleTimeString(getLanguage(), { hour: "numeric", minute: "2-digit" });
}

function isActiveCloudRun(status: CloudRun["status"]): boolean {
  return status === "provisioning" || status === "running" || status === "stalled";
}
