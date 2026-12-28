import { useState, type ReactNode } from "react";
import { t } from "../../src/i18n";
import { Icon } from "./icons";

/** The card keeps its fields mounted. Only Stop sends an action to the host. */
export function PromptHeader({ children, summary, progress, approval, disabled, onStop, className = "approval-head" }: {
  children: ReactNode;
  summary: string;
  progress?: string;
  approval?: boolean;
  disabled?: boolean;
  onStop(): void;
  className?: string;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const toggle = collapsed ? t("Expand") : t("Collapse");
  const waiting = approval ? t("Waiting for approval") : t("Waiting for answer");
  return <div className={`${className} prompt-header${collapsed ? " collapsed" : ""}`}>
    {collapsed ? <>
      <span className="prompt-summary" title={summary}>{waiting} · <bdi>{summary}</bdi></span>
      {progress && <bdi dir="ltr">{progress}</bdi>}
    </> : children}
    <div className="prompt-controls">
      <button type="button" className="icon-btn prompt-toggle" disabled={disabled}
        aria-expanded={!collapsed} aria-label={toggle} title={toggle}
        onClick={() => setCollapsed(value => !value)}><Icon name="caret" /></button>
      <button type="button" className="icon-btn question-close" disabled={disabled}
        title={t("Stop run")} aria-label={t("Stop run")} onClick={onStop}><Icon name="close" /></button>
    </div>
  </div>;
}
