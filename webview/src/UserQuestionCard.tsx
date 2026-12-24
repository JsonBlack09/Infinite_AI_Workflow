import { t } from "../../src/i18n";
import { useState } from "react";
import type { QuestionRequest } from "../../src/node/types";
import { request } from "./bridge";
import { Icon } from "./icons";
import { questionAnswers } from "./userQuestions";

/** Keep the form separate so answering never replaces the composer's draft. */
export function UserQuestionCard({ prompt }: { prompt: QuestionRequest }) {
  const [selected, setSelected] = useState(new Map<string, string[]>());
  const [custom, setCustom] = useState(new Map<string, string>());
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const answers = questionAnswers(prompt.questions, selected, custom);

  const submit = async () => {
    if (!answers || sending) return;
    setSending(true);
    setError("");
    try {
      await request({ type: "answerQuestions", id: prompt.id, threadId: prompt.thread_id, answers });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      setSending(false);
    }
  };
  return <article className="user-question-card" aria-busy={sending}>
    {prompt.questions.map(({ id, header, question, options, multiSelect, isSecret }) => {
      const values = selected.get(id) ?? [];
      const input = {
        disabled: sending,
        value: custom.get(id) ?? "",
        placeholder: options?.length ? t("Or type your own answer") : t("Type your answer"),
        "aria-label": question,
        onChange(event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
          const value = event.target.value;
          setCustom(new Map(custom).set(id, value));
          if (value.trim()) setSelected(new Map(selected).set(id, []));
        },
      };
      return <section key={id} className="user-question-section">
        <div className="user-question-header">{header}{multiSelect && t(" · Select all that apply")}</div>
        <div className="user-question-text">{question}</div>
        {!!options?.length && <div className="user-question-options">
          {options.map(({ label, description }) => {
            const active = values.includes(label);
            return <button key={label} type="button" className={`user-question-option${active ? " active" : ""}`}
              aria-pressed={active} disabled={sending} onClick={() => {
                const next = !multiSelect ? [label] : active ? values.filter(v => v !== label) : [...values, label];
                setSelected(new Map(selected).set(id, next));
                setCustom(new Map(custom).set(id, ""));
              }}>
              <strong>{label}{active && <Icon name="check" />}</strong>
              {description && <small>{description}</small>}
            </button>;
          })}
        </div>}
        <div className="user-question-other">
          {isSecret ? <input type="password" autoComplete="off" {...input} /> : <textarea rows={1} {...input} />}
        </div>
      </section>;
    })}
    {error && <span role="alert">{error}</span>}
    <button type="button" className="primary-btn user-question-submit" disabled={!answers || sending}
      onClick={() => void submit()}>{sending ? t("Sending…") : t("Continue")}</button>
  </article>;
}
