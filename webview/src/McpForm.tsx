import { useRef, useState } from "react";
import { t } from "../../src/i18n";
import type { McpField, McpPrompt, QuestionRequest } from "../../src/node/types";
import { request } from "./bridge";
import { PromptHeader } from "./PromptHeader";

function Field({field, required}: {field: McpField; required: boolean}) {
  const multiple = field.type === "array";
  const choices = field.type === "boolean"
    ? [{const:"true",title:t("Yes")}, {const:"false",title:t("No")}]
    : field.oneOf ?? field.items?.anyOf ?? (field.enum ?? field.items?.enum)?.map((value, i) =>
      ({const:value, title:field.enumNames?.[i] ?? value}));
  const initial = field.default;
  if (choices) {
    return <select required={required} multiple={multiple}
      defaultValue={multiple ? (initial as string[] ?? []) : String(initial ?? "")}>
      {!multiple && <option value="">{t("Select an option")}</option>}
      {choices.map(({const:value,title}) => <option key={value} value={value}>{title}</option>)}
    </select>;
  }
  const numeric = field.type === "integer" || field.type === "number";
  const type = numeric ? "number" : field.format === "uri" ? "url" :
    field.format === "date-time" ? "text" : field.format ?? "text";
  return <input autoComplete="off" type={type} required={required}
    placeholder={field.format === "date-time" ? "2026-01-01T12:00:00Z" : undefined}
    min={field.minimum} max={field.maximum} step={field.type === "integer" ? 1 : numeric ? "any" : undefined}
    defaultValue={String(initial ?? "")} />;
}

export function McpForm({prompt,form}: {prompt: QuestionRequest; form: McpPrompt}) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const card = useRef<HTMLElement>(null);
  const question = prompt.questions[0];
  const fields = Object.entries(form.schema?.properties ?? {});
  async function answer(action: "accept" | "decline" | "cancel") {
    if (sending || !card.current) return;
    const content: Record<string, unknown> = Object.create(null);
    if (action === "accept" && !form.url) {
      const inputs = card.current.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input,select");
      for (const [i, [key, field]] of fields.entries()) {
        const input = inputs[i];
        if (!input.reportValidity()) return;
        const value = input.value;
        if (!value && !input.required) continue;
        const invalid = () => {
          input.focus();
          setError((field.title || key) + " · " + t("Error"));
        };
        if (input instanceof HTMLSelectElement && input.multiple) {
          const values = Array.from(input.selectedOptions, o => o.value);
          if (values.length < (field.minItems ?? 0) || values.length > (field.maxItems ?? Infinity)) return invalid();
          content[key] = values;
        } else if (field.type === "boolean") {
          content[key] = value === "true";
        } else if (field.type === "number" || field.type === "integer") {
          const n = Number(value);
          if (!Number.isFinite(n) || (field.type === "integer" && !Number.isSafeInteger(n))) return invalid();
          content[key] = n;
        } else {
          const length = Array.from(value).length;
          if (length < (field.minLength ?? 0) || length > (field.maxLength ?? 65536)) return invalid();
          if (field.format === "date-time" && (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?(Z|[+-]\d\d:\d\d)$/i.test(value)
              || !Number.isFinite(Date.parse(value)))) return invalid();
          content[key] = value;
        }
      }
    }
    const result = action === "accept" && !form.url ? {action,content} : {action};
    setError("");
    setSending(true);
    try {
      const target = {id:prompt.id,threadId:prompt.thread_id};
      await request(action === "cancel"
        ? {type:"dismissQuestions", ...target}
        : {type:"answerQuestions", ...target, answers:{mcp:[JSON.stringify(result)]}});
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      setSending(false);
    }
  }
  return <article ref={card} className="user-question-card mcp-form" aria-busy={sending}
    onKeyDown={event => {
      if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      void answer("cancel");
    }}>
    <PromptHeader summary={`MCP · ${question.header}`} disabled={sending} onStop={() => void answer("cancel")}>
      <strong>MCP · <bdi>{question.header}</bdi></strong>
    </PromptHeader>
    <div dir="auto">{question.question}</div>
    {form.url && <span dir="ltr">{form.url}</span>}
    {fields.length > 0 && <small>{t("Do not enter passwords or API keys.")}</small>}
    {fields.map(([key,field]) => {
      const required = !!form.schema?.required?.includes(key);
      return <label key={key}>
        <span>{field.title || key}{required && " *"}</span>
        {field.description && <small>{field.description}</small>}
        <Field field={field} required={required} />
      </label>;
    })}
    {error && <span role="alert">{error}</span>}
    <div className="mcp-buttons">
      <button type="button" className="primary-btn" disabled={sending} onClick={() => void answer("accept")}>
        {form.url ? t("Open in browser") : t("Send")}
      </button>
      <button type="button" className="secondary-btn" disabled={sending} onClick={() => void answer("decline")}>{t("Deny")}</button>
      <button type="button" className="secondary-btn" disabled={sending} onClick={() => void answer("cancel")}>{t("Stop run")}</button>
    </div>
  </article>;
}
