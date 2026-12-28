import { t } from "../../src/i18n";
import type { AgentThreadEvent } from "./types";

export type UserQuestionOption = { label: string; description: string };
export type UserQuestion = {
  id: string;
  header: string;
  question: string;
  options: UserQuestionOption[];
  multiSelect: boolean;
};

export type FormAnswer = { question: string; values: string[]; options?: UserQuestionOption[] };

// Older services wrote one line per public field with Rust's quoted string
// escapes. Never split the answer on commas: a single choice can contain one.
function unquoteLegacy(text: string) {
  return text.replace(/\\(u\{([0-9a-f]{1,6})\}|[\\nrt0"])/g, (_, escape, hex) => {
    if (hex) {
      const code = parseInt(hex, 16);
      return code <= 0x10ffff ? String.fromCodePoint(code) : _;
    }
    return ({ n: "\n", r: "\r", t: "\t", "0": "\0" } as Record<string, string>)[escape] ?? escape;
  });
}

export function answersFromEvent(event: AgentThreadEvent): FormAnswer[] {
  if (event.kind !== "question_answered") return [];
  const answers = record(event.data)?.answers;
  if (Array.isArray(answers)) return answers.flatMap(entry => {
    const { question, values } = record(entry) ?? {};
    return typeof question === "string" && Array.isArray(values) && values.length &&
      values.every(value => typeof value === "string") ? [{ question, values }] : [];
  });
  return (event.text ?? "").split("\n").flatMap(line => {
    const match = /^Clarification "((?:[^"\\]|\\.)*)" — "((?:[^"\\]|\\.)*)"$/.exec(line);
    return match ? [{ question: unquoteLegacy(match[1]), values: [unquoteLegacy(match[2])] }] : [];
  });
}

export function questionsFromEvent(event: AgentThreadEvent): UserQuestion[] {
  if (event.kind !== "tool_use") return [];
  const tool = (event.text ?? "").toLowerCase().replace(/[^a-z]/g, "");
  if (!["askuserquestion", "requestuserinput", "requestuserinputasync"].includes(tool)) return [];
  const data = record(event.data);
  const input = record(data?.input) ?? data;
  const rawQuestions = Array.isArray(input?.questions) ? input.questions : [];
  return rawQuestions.flatMap((raw, index) => {
    const question = record(raw);
    if (question?.isSecret === true || question?.is_secret === true) return [];
    const text = string(question?.question);
    if (!text) return [];
    const options = Array.isArray(question?.options)
      ? question.options.flatMap((rawOption) => {
          const option = record(rawOption);
          const label = string(option?.label);
          return label
            ? [{ label, description: string(option?.description) }]
            : [];
        })
      : [];
    return [{
      id: string(question?.id) || `${event.id}-${index}`,
      header: string(question?.header) || t("Question {0}", index + 1),
      question: text,
      options,
      multiSelect: question?.multiSelect === true || question?.multi_select === true,
    }];
  });
}

// The provider can report the tool on either side of the submitted answer.
// Match only within this turn and consume each copy once. Message-attached
// forms already receive a normal user message.
export function formHistory(events: AgentThreadEvent[]) {
  const answers = new Map<string, FormAnswer[]>();
  const paired = new Set<string>();
  const forms = new Map<string, { id: string; questions: UserQuestion[] }[]>();
  const key = (event: AgentThreadEvent, rows: {question: string}[]) =>
    JSON.stringify([event.turn_id, ...rows.map(row => row.question.trim())]);
  for (const event of events) {
    if (event.kind !== "tool_use" || event.text === "request_user_input_async") continue;
    const questions = questionsFromEvent(event);
    if (!questions.length) continue;
    const id = key(event, questions);
    const group = forms.get(id) ?? [];
    group.push({ id: event.id, questions });
    forms.set(id, group);
  }
  for (const event of events) {
    if (event.kind !== "question_answered") continue;
    const rows = answersFromEvent(event);
    if (!rows.length) continue;
    const form = forms.get(key(event, rows))?.shift();
    if (form) {
      paired.add(form.id);
      rows.forEach((row, i) => { row.options = form.questions[i].options; });
    }
    answers.set(event.id, rows);
  }
  return { answers, paired };
}

/** Preserve exact provider ids (including Claude's full question text). */
export function questionAnswers(
  questions: readonly { id: string }[],
  choices: ReadonlyMap<string, string[]>,
  custom: ReadonlyMap<string, string>,
): Record<string, string[]> | null {
  const entries = questions.map(({ id }) => {
    const text = custom.get(id)?.trim();
    return [id, text ? [text] : choices.get(id) ?? []] as const;
  });
  return entries.length && entries.every(([, values]) => values.length) ? Object.fromEntries(entries) : null;
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : null;
}

function string(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
