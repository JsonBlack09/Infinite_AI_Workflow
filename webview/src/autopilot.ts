import type { AutopilotConfig, AutopilotState } from "../../src/node/types";
import type { AgentThread } from "./types";

export const defaults: AutopilotConfig = {
  enabled: false, profile: "Autonomous", skip_questions: true, follow_up: true,
  strategy: "until_done", delay_secs: 10, max_runs: null, until: null,
  guard: true, change_after: 2, stop_after: 3, keep_awake: false,
  skip_prompt: "Пользователь сейчас недоступен. Самостоятельно выбери наиболее подходящее обратимое решение исходя из поставленной задачи. Продолжай работу. Если какой-либо этап требует обязательного участия пользователя, отложи его и выполни остальные этапы.",
  continue_prompt: "Продолжай выполнение текущей задачи до её полного завершения. Учитывай все мои предыдущие требования и корректировки. Проверь, что уже выполнено, и продолжи с первого незавершённого этапа. Самостоятельно исправляй обнаруженные ошибки и проверяй результат. Если один из этапов заблокирован, выполни остальные. Когда задача полностью выполнена, подведи итог и остановись.",
  change_prompt: "Ты несколько раз пытаешься решить одну и ту же проблему без заметного прогресса. Проанализируй предыдущие попытки. Измени подход к решению задачи. Не повторяй уже проверенные неудачные действия. Если решить проблему сейчас невозможно, перейди к другим незавершённым этапам.",
};

export function localTime(iso: string) {
  const d = new Date(iso);
  return [d.getHours(), d.getMinutes()].map(n => String(n).padStart(2, "0")).join(":");
}

/** Absolute instant on the wire, next local occurrence in the profile editor. */
export function deadline(time: string, now = new Date()) {
  const at = new Date(now);
  const [hours, minutes] = time.split(":").map(Number);
  at.setHours(hours, minutes, 0, 0);
  if (at <= now) at.setDate(at.getDate() + 1);
  return at.toISOString();
}

export function prepare(config: AutopilotConfig, enabled: boolean, now = new Date()) {
  const until = config.until && new Date(config.until) <= now
    ? deadline(localTime(config.until), now) : config.until;
  return { ...config, enabled, until };
}

export function presets(awake: boolean): AutopilotConfig[] {
  return [
    { ...defaults, profile: "Questions only", follow_up: false },
    defaults,
    { ...defaults, profile: "Night", until: deadline("08:00"), keep_awake: awake },
  ];
}

const paused: Record<string, string> = {
  completed: "Task complete", blocked: "Needs your input", budget: "Budget reached", limit: "Run limit reached",
  stalled: "No progress", expired: "Time reached", paused: "Paused", review: "Review result", stopped: "Stopped", failed: "Run failed",
};

export function pilotStatus(thread: AgentThread | null, state: AutopilotState | undefined, now: number) {
  if (!state) return "";
  if (!state.config.enabled) return paused[state.phase] ?? "";
  if (thread?.needs_approval || thread?.status === "awaiting_approval") return "Waiting for approval";
  if (thread?.needs_answer) return "Waiting for answer";
  if (thread?.status === "waiting_for_limit") return thread.handoff_state === "waiting_for_sign_in" ? "Sign in needed" : "Waiting for quota";
  if (thread?.status === "waiting_for_network") return "Waiting for network";
  if (state.due_at) {
    const seconds = Math.max(0, Math.ceil((Date.parse(state.due_at) - now) / 1000));
    const action = state.phase === "change" ? "Changing approach" : state.phase === "question" ? "Skipping question" : "Continuing";
    return seconds ? action + " in " + seconds + "s" : action + "…";
  }
  if (thread?.status === "queued") return "Queued";
  if (thread?.status === "running") return "Working";
  return "Ready";
}

export const pilotEvents: Record<string, string> = {
  skip: "Question skipped", background: "Background question skipped", secret: "Private input withheld",
  continue: "Continued automatically", question: "Resumed after question", change: "Changed approach",
};
