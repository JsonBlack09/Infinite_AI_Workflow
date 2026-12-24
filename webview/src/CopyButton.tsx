import { t } from "../../src/i18n";
import { useEffect, useRef, useState } from "react";
import { request } from "./bridge";
import { Icon } from "./icons";

type CopyKind = "message" | "code" | "table";
const labels = { message: "Copy message", code: "Copy code", table: "Copy table as Markdown" };

async function writeClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Embedded webviews can deny the browser clipboard API even on a click.
    await request({ type: "copyChatText", text });
  }
}

export function CopyButton({ text, kind }: { text: string; kind: CopyKind }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);
  async function copy() {
    try {
      await writeClipboard(text);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setStatus("idle"), 2000);
  }
  const label = status === "idle" ? t(labels[kind]) : status === "copied" ? t("Copied") : t("Copy failed");
  return (
    <button type="button" className={kind === "message" ? "message-edit-btn" : "md-copy"}
      data-status={status} title={label} aria-label={label} onClick={copy} disabled={!text}>
      {kind === "message"
        ? (status === "idle" ? t("Copy") : label)
        : <Icon name={status === "idle" ? "copy" : status === "copied" ? "check" : "alert"} />}
    </button>
  );
}
