import type { AgentThreadEvent } from "./node/types";

export interface ChatStatistics {
  id: string;
  input: number | null;
  output: number | null;
  partial: boolean;
  active_ms: number | null;
  estimated_time: boolean;
  messages: number | null;
  tools: number | null;
  files: number | null;
  model?: string | null;
}

export type TokenUsage = { input: number; output: number };

export function reportedTokens(input: unknown, output: unknown): TokenUsage | undefined {
  const valid = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
  if (valid(input) && valid(output)) return { input, output };
}

export function tokenCount(row?: ChatStatistics) {
  return row?.input == null || row.output == null ? null : row.input + row.output;
}

export function summarize(rows: readonly ChatStatistics[]): ChatStatistics {
  const sum = (field: "input" | "output" | "active_ms" | "messages" | "tools") => {
    const values = rows.flatMap(row => row[field] == null ? [] : [row[field]]);
    return values.length ? values.reduce((a,b) => a+b, 0) : null;
  };
  return {
    id: "", input: sum("input"), output: sum("output"),
    partial: rows.some(row => row.partial || tokenCount(row) === null),
    active_ms: sum("active_ms"), estimated_time: rows.some(row => row.estimated_time || row.active_ms === null),
    messages: sum("messages"), tools: sum("tools"), files: null,
  };
}

// A stored text chat has no daemon turns. Read only the counts attached to
// completed replies, once per request. Never infer usage from text length.
export function textStatistics(id: string, events: AgentThreadEvent[], cloud: boolean): ChatStatistics {
  const starts = new Map<string, number>();
  const replies = new Set<string>();
  let messages = 0, input = 0, output = 0, reports = 0, elapsed = 0, timed = 0;
  for (const event of events) {
    if (event.role === "user") {
      messages++;
      starts.set(event.turn_id, Date.parse(event.ts));
    }
    if (event.kind !== "assistant_text" || replies.has(event.turn_id)) continue;
    replies.add(event.turn_id);
    const start = starts.get(event.turn_id);
    const ms = Date.parse(event.ts) - (start ?? NaN);
    if (Number.isFinite(ms) && ms >= 0) { elapsed += ms; timed++; }
    const usage = (event.data as { usage?: TokenUsage } | null)?.usage;
    if (usage && reportedTokens(usage.input, usage.output)) {
      input += usage.input; output += usage.output; reports++;
    }
  }
  return {
    id, input: reports ? input : null, output: reports ? output : null, partial: reports < Math.max(messages, replies.size),
    active_ms: timed ? elapsed : null, estimated_time: true, messages: cloud && !events.length ? null : messages,
    tools: null, files: null,
  };
}
