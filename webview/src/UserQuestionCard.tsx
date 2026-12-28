import { t } from "../../src/i18n";
import { useLayoutEffect, useRef, useState } from "react";
import type { QuestionRequest } from "../../src/node/types";
import { request } from "./bridge";
import { Icon } from "./icons";
import { questionAnswers } from "./userQuestions";
import { McpForm } from "./McpForm";
import { PromptHeader } from "./PromptHeader";

/** One pager for the chat. Each tool call keeps its own draft and its own reply. */
export function UserQuestionCards({ prompts }: { prompts: QuestionRequest[] }) {
  const [active, setActive] = useState<{ promptId: string; index: number }>();
  const pages = prompts.flatMap(prompt => prompt.questions[0]?.mcp ? [] :
    prompt.questions.map((_, index) => ({ promptId: prompt.id, index })));
  const position = Math.max(0, pages.findIndex(p => p.promptId === active?.promptId && p.index === active.index));
  const current = pages[position];
  if (!prompts.some(p => p.questions.length)) return null;
  return <section className="pending-questions" aria-label={t("Questions")} aria-live="polite">
    {prompts.map(prompt => {
      const form = prompt.questions[0]?.mcp;
      if (form) return <McpForm key={prompt.id} prompt={prompt} form={form} />;
      return <QuestionCard key={prompt.id} prompt={prompt} position={position} total={pages.length}
        page={current?.promptId === prompt.id ? current.index : -1}
        go={offset => setActive(pages[position + offset])} />;
    })}
  </section>;
}

function QuestionCard({ prompt, page, position, total, go }: {
  prompt: QuestionRequest; page: number; position: number; total: number; go: (offset: number) => void;
}) {
  const [selected, setSelected] = useState(new Map<string, string[]>());
  const [custom, setCustom] = useState(new Map<string, string>());
  const [pending, setPending] = useState<"send" | "dismiss" | null>(null);
  const [error, setError] = useState("");
  const section = useRef<HTMLElement>(null);
  const previous = useRef(page);

  // Move focus only on navigation. A newly arrived prompt must not steal it from the composer.
  useLayoutEffect(() => {
    if (previous.current === page) return;
    previous.current = page;
    section.current?.focus({ preventScroll: true });
  }, [page]);

  if (page < 0) return null;
  const { questions } = prompt;
  const { id, header, question, options, multiSelect, isSecret } = questions[page];
  const values = selected.get(id) ?? [];
  const answers = questionAnswers(questions, selected, custom);
  const busy = pending !== null;

  // A skipped question stays unanswered. Wrap back to it before offering Send.
  const next = () => {
    for (let offset = 1; offset < questions.length; offset++) {
      const index = (page + offset) % questions.length;
      const key = questions[index].id;
      if (!custom.get(key)?.trim() && !selected.get(key)?.length) {
        go(index - page);
        return;
      }
    }
  };

  const finish = async (action: "send" | "dismiss") => {
    if (busy || (action === "send" && !answers)) return;
    setPending(action);
    setError("");
    try {
      const target = { id: prompt.id, threadId: prompt.thread_id };
      await request(action === "dismiss"
        ? { type: "dismissQuestions", ...target }
        : { type: "answerQuestions", ...target, answers });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      setPending(null);
    }
  };
  const advance = () => answers ? void finish("send") : next();
  const input = {
    disabled: busy,
    value: custom.get(id) ?? "",
    placeholder: options?.length ? t("Or type your own answer") : t("Type your answer"),
    "aria-label": question,
    onChange(event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
      const value = event.target.value;
      setCustom(new Map(custom).set(id, value));
      if (value.trim()) setSelected(new Map(selected).set(id, []));
    },
    onKeyDown(event: React.KeyboardEvent) {
      if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
      event.preventDefault();
      if (!event.repeat && custom.get(id)?.trim()) advance();
    },
  };
  const title = header === `Question ${page + 1}` || !header ? t("Question {0}", position + 1) : header;
  return <article className="user-question-card question-pages" aria-busy={busy}
    onKeyDown={event => {
      if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
      event.stopPropagation();
      event.preventDefault();
      void finish("dismiss");
    }}>
    <PromptHeader className="user-question-header" summary={title} disabled={busy}
      progress={total > 1 ? `${position + 1}/${total}` : undefined} onStop={() => void finish("dismiss")}>
      <span title={title}>{title}{multiSelect && t(" · Select all that apply")}</span>
      {total > 1 && <div className="question-pager">
        <button type="button" className="icon-btn" disabled={!position || busy} onClick={() => go(-1)}
          aria-label={t("Previous question")} title={t("Previous question")}><Icon name="caret" /></button>
        <bdi dir="ltr">{position + 1}/{total}</bdi>
        <button type="button" className="icon-btn" disabled={position === total - 1 || busy}
          onClick={() => go(1)} aria-label={t("Next question")} title={t("Next question")}><Icon name="caret" /></button>
      </div>}
    </PromptHeader>
    <section key={id} ref={section} className="user-question-section" tabIndex={-1} aria-label={question}>
      <div className="user-question-text" dir="auto">{question}</div>
      {!!options?.length && <div className="user-question-options">
        {options.map(({ label, description }) => {
          const active = values.includes(label);
          return <button key={label} type="button" className={`user-question-option${active ? " active" : ""}`}
            aria-pressed={active} disabled={busy} onClick={() => {
              const choices = !multiSelect ? [label] : active ? values.filter(v => v !== label) : [...values, label];
              setSelected(new Map(selected).set(id, choices));
              setCustom(new Map(custom).set(id, ""));
              if (!multiSelect) next();
            }}>
            <strong>{label}{active && <Icon name="check" />}</strong>
            {description && <small>{description}</small>}
          </button>;
        })}
      </div>}
    </section>
    {error && <span role="alert">{error}</span>}
    <div className="user-question-other">
      {isSecret ? <input key={id} type="password" autoComplete="off" {...input} /> : <textarea key={id} rows={1} {...input} />}
      <button type="button" className="primary-btn user-question-submit"
        disabled={busy || (!values.length && !custom.get(id)?.trim())} onClick={advance}>
        {pending === "send" ? t("Sending…") : answers || questions.length === 1 ? t("Send") : t("Next")}
      </button>
    </div>
  </article>;
}
