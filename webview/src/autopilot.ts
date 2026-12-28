import { getLanguage, t } from "../../src/i18n";
import { taskSignals } from "../../src/chatMessage";
import type { AutopilotConfig, AutopilotState } from "../../src/node/types";
import type { AgentThread } from "./types";

export const defaults: Required<AutopilotConfig> = {
  enabled: false, profile: "Autonomous", skip_questions: true, follow_up: true,
  approval_mode: "ask",
  strategy: "until_done", on_blocked: "continue", delay_secs: 10, max_runs: null, until: null,
  guard: true, change_after: 2, stop_after: 3, keep_awake: false,
  get skip_prompt() {
    return getLanguage() === "ru" ? "Пользователь сейчас недоступен. Самостоятельно выбери наиболее подходящее обратимое решение исходя из поставленной задачи. Продолжай работу. Если какой-либо этап требует обязательного участия пользователя, отложи его и выполни остальные этапы."
      : "The user is currently unavailable. Choose the most suitable reversible option for the task and continue. Defer steps that require the user and complete the remaining steps.";
  },
  get continue_prompt() {
    return getLanguage() === "ru" ? "Продолжай выполнение текущей задачи до её полного завершения. Учитывай все мои предыдущие требования и корректировки. Проверь, что уже выполнено, и продолжи с первого незавершённого этапа. Самостоятельно исправляй обнаруженные ошибки и проверяй результат. Если один из этапов заблокирован, выполни остальные. Когда задача полностью выполнена, подведи итог и остановись."
      : "Continue the current task until it is complete. Follow my previous requirements and corrections. Check what is already done and resume with the first unfinished step. Fix errors and verify the result. If one step is blocked, complete the others. When the task is fully complete, summarize the result and stop.";
  },
  get help_prompt() {
    return getLanguage() === "ru" ? "Попробуй другой способ в рамках текущих разрешений. Выполни все шаги, для которых не нужен мой ответ. Не выдумывай недостающие данные и не считай моё молчание согласием. Если больше ничего сделать нельзя, объясни, что именно нужно от меня."
      : "Try another approach within the current permissions. Complete any steps that do not need my input. Do not invent missing information or assume my approval. If nothing else can be done, explain exactly what you need from me.";
  },
  get change_prompt() {
    return getLanguage() === "ru" ? "Ты несколько раз пытаешься решить одну и ту же проблему без заметного прогресса. Проанализируй предыдущие попытки. Измени подход к решению задачи. Не повторяй уже проверенные неудачные действия. Если решить проблему сейчас невозможно, перейди к другим незавершённым этапам."
      : "Several attempts to solve the same problem have made little progress. Review those attempts and change your approach. Avoid repeating unsuccessful actions. If the problem cannot be resolved now, move to other unfinished steps.";
  },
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
  return { ...config, enabled, until, approval_mode: config.approval_mode ?? "ask", on_blocked: config.on_blocked ?? defaults.on_blocked,
    help_prompt: config.help_prompt ?? defaults.help_prompt };
}

export function presets(awake: boolean): AutopilotConfig[] {
  return [
    { ...defaults, profile: "Questions only", follow_up: false },
    defaults,
    { ...defaults, profile: "Night", until: deadline("08:00"), keep_awake: awake },
  ];
}

export function profileDescription(profile: string, awake: boolean): string {
  switch (profile) {
    case "Questions only":
      return t("Autopilot answers question forms for you. After a normal reply it waits for your next message.");
    case "Autonomous":
      return t("Autopilot answers question forms and asks your model to keep working until the task is done.");
    case "Night":
      return awake
        ? t("Like Autonomous, but new runs stop at 08:00 local time. Windows stays awake while your model works.")
        : t("Like Autonomous, but new runs stop at 08:00 local time.");
    default:
      return t("These settings apply to this chat. Save them as a profile to reuse them in other chats.");
  }
}

export function strategyDescription(strategy: AutopilotConfig["strategy"]): string {
  switch (strategy) {
    case "smart":
      return t("Autopilot asks your model to continue if it sends CONTINUE or the plan still has unfinished steps.");
    case "until_done":
      return t("Autopilot asks your model to continue until it signals that the task is done.");
    case "always":
      return t("Even after your model says it is done, ask it to continue. Set a limit to avoid extra runs.");
  }
}

export function strategyExample(strategy: AutopilotConfig["strategy"]): string {
  switch (strategy) {
    case "smart":
      return t("For example, your model fixed a bug but tests are still on its plan. Autopilot asks it to continue. If there is no sign of unfinished work, it stops.");
    case "until_done":
      return t("For example, your model says “I’ll check the result” and ends its reply. Autopilot asks it to continue even if there is no plan.");
    case "always":
      return t("For example, you can ask for several rounds of review. Set the total number of automatic runs below so Autopilot knows when to stop.");
  }
}

export function approvalDescription(mode: AutopilotConfig["approval_mode"]) {
  switch (mode) {
    case "deny": return t("Autopilot declines permission requests and asks your model to find another way within its current access.");
    case "read": return t("Autopilot can approve reading existing project files. You decide on other requests.");
    case "edit": return t("Autopilot can approve edits to existing project files. You decide on other requests.");
    case "read_edit": return t("Autopilot can approve reading and editing existing project files. You decide on other requests.");
    default: return t("Autopilot waits for you to allow or deny each request.");
  }
}

export function signalGuide(config: AutopilotConfig, acp = false) {
  const signals = [
    { code: taskSignals.continue, label: t("“I still have work to do.”"), action: t("Autopilot asks your model to keep working.") },
    { code: taskSignals.done, label: t("“I’ve finished the task.”"), action: acp
      ? config.strategy === "always" ? t("Autopilot asks your model to keep working.") : t("Autopilot stops asking your model to continue this task.")
      : config.strategy === "always"
      ? t("In “After every reply” mode, Autopilot asks your model to continue unless another task is queued.")
      : t("Autopilot stops asking your model to continue this task. The next queued task can start.") },
    { code: taskSignals.blocked, label: t("“I can’t continue without your help.”"), action: config.on_blocked === "wait"
      ? t("Autopilot stays on and waits for your reply.")
      : config.help_prompt && config.help_prompt !== defaults.help_prompt
        ? t("Autopilot sends the message you chose for help requests.")
        : t("Autopilot asks your model to try another approach and finish what it can without you.") },
  ];
  return {
    signalHeading: t("Task status signals"),
    signalIntro: t("When your model finishes a reply, it can send Autopilot one of three hidden signals. Autopilot uses your settings to decide what to do next."),
    signals: config.follow_up ? signals : signals.map(signal => ({ ...signal, action: "" })),
    note: !config.follow_up ? t("Automatic continuation is off. These signals do not start a new run.")
      : config.strategy === "smart"
        ? t("Without a signal, Autopilot asks your model to continue only if the plan has unfinished steps.")
        : t("Without a signal, Autopilot asks your model to continue."),
    requestHeading: t("Requests from your model"),
    requestIntro: t("Your model can make these requests while it works. None of the three signals is required."),
    requests: [
      { label: t("Question form"), action: config.skip_questions
        ? acp ? t("Autopilot can send your instructions in a single text field. You answer forms with multiple fields or fixed choices.")
          : t("Autopilot sends your preset instructions to your model in place of your answer.")
        : t("You answer the question in the form. Autopilot leaves it open for you.") },
      { label: t("Permission request"), action: approvalDescription(config.approval_mode) },
    ],
  };
}

// These counts follow “after” / «после» in the two threshold labels.
export function attemptUnit(count: number): string {
  if (getLanguage() === "ru") return count % 10 === 1 && count % 100 !== 11 ? "попытки" : "попыток";
  return count === 1 ? t("attempt") : t("attempts");
}

const paused: Record<string, string> = {
  completed: "Task complete", blocked: "Needs your input", budget: "Budget reached", limit: "Run limit reached",
  stalled: "No progress", expired: "Time reached", paused: "Paused", review: "Review result", stopped: "Stopped", failed: "Run failed",
};

import { groupLabel } from "../../src/accountGroups";
export function pilotStatus(thread: AgentThread | null, state: AutopilotState | undefined, now: number) {
  if (!state) return "";
  if (!state.config.enabled) return t(paused[state.phase] ?? "");
  if (thread?.needs_approval || thread?.status === "awaiting_approval") return t("Waiting for approval");
  if (thread?.needs_answer) return t("Waiting for answer");
  if (thread?.handoff_state === "waiting_for_slot") return groupLabel("slot");
  if (thread?.handoff_state === "waiting_for_account_queue") return groupLabel("queuedAccount");
  if (thread?.status === "waiting_for_limit") return thread.handoff_state === "waiting_for_sign_in" ? t("Sign in needed") : t("Waiting for quota");
  if (thread?.status === "waiting_for_network") return t("Waiting for network");
  if (state.phase === "help_wait") return state.config.guard && state.stalls >= state.config.stop_after
    ? t("No progress · Needs your input") : t("Needs your input");
  if (state.due_at) {
    const seconds = Math.max(0, Math.ceil((Date.parse(state.due_at) - now) / 1000));
    const action = state.phase === "change" || state.phase === "help_change" ? t("Changing approach")
      : state.phase === "question" ? t("Answering a question")
      : state.phase === "help" ? t("Replying to a help request") : t("Continuing");
    if (!seconds) return action + "…";
    const delay = seconds < 60 ? t("{0}s", seconds)
      : seconds < 3600 ? t("{0}m {1}s", Math.floor(seconds / 60), seconds % 60)
      : [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
          .map(n => String(n).padStart(2, "0")).join(":");
    return t("{0} in {1}", action, delay);
  }
  if (thread?.status === "queued") return t("Queued");
  if (thread?.status === "running") return t("In progress");
  return t("Ready");
}

export const pilotEvents: Record<string, string> = {
  approved: "Approved a project file request", denied: "Declined a permission request",
  skip: "Sent an automatic answer", background: "Sent instructions for a background question", secret: "Private input withheld",
  continue: "Continued automatically", question: "Resumed after question", change: "Asked your model to try another approach",
  help: "Sent instructions after a request for help", help_change: "Asked your model to try another approach",
};
