import { useLanguage } from "./language";
import { PluginCard, pluginSuggestions } from "./pluginCards";
import { t } from "../../src/i18n";
/*
 * Agent activity primitives: shimmer text, tool-run trace, and
 * file chips. Adapted from Beautiful UI (https://www.beautifului.dev),
 * MIT License, Copyright (c) 2026 Shane Levine. See licenses/beautiful-ui.txt.
 */
import {
  memo,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { AgentThreadEvent } from './types';


const cn = (...values: (string | false | null | undefined)[]) => values.filter(Boolean).join(' ');
function shellCommand(command: string) {
  const match = /^\s*"?[^"\s]*?\b(?:powershell|pwsh|cmd|bash|sh|zsh)(?:\.exe)?"?\s+(?:-NoProfile\s+|-NoLogo\s+)*(?:-Command|-c|-lc|\/c)\s+([\s\S]+)$/i.exec(command);
  if (!match) return command.trim();
  const inner = match[1].trim(), quote = inner[0];
  return (quote === "'" || quote === '"') && inner.endsWith(quote) && inner.length > 1 ? inner.slice(1,-1) : inner;
}

const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)';

// ---- Loader ------------------------------------------------------------------

// A larger viewBox limits cumulative dash rounding across the repeated curves.
const rightLobe = "C143 137 167 154 190 154 C236 154 236 86 190 86 C167 86 143 103 120 120";
const leftLobe = "C97 137 73 154 50 154 C4 154 4 86 50 86 C73 86 97 103 120 120";
const topLobe = "C137 97 154 73 154 50 C154 4 86 4 86 50 C86 73 103 97 120 120";
const horizontal = `${rightLobe} ${leftLobe}`;
const infinityPath = `M120 120 ${horizontal} Z`;
// The dash travels backwards through two eights and into the top lobe.
// The extra right lobe holds the trail where the rotated top lobe left it.
const glintPath = `M120 120 ${topLobe} ${horizontal} ${horizontal} ${rightLobe}`;

export function InfinityLoader() {
  return (
    <svg className="ai-infinity" viewBox="0 0 240 240" width="21" height="21"
      fill="none" stroke="currentColor" strokeWidth="17" strokeLinecap="round"
      strokeLinejoin="round" aria-hidden="true">
      <g className="ai-infinity-rotor">
        <g className="ai-infinity-track" opacity=".42">
          <path d={infinityPath} />
          <path d={infinityPath} transform="rotate(90 120 120)" />
        </g>
        <g className="ai-infinity-glint">
          <path d={glintPath} pathLength="300" strokeDasharray="22 300" opacity=".23" />
          <path d={glintPath} pathLength="300" strokeDasharray="14 300" opacity=".45" />
          <path d={glintPath} pathLength="300" strokeDasharray="7 300" strokeWidth="20" />
        </g>
      </g>
    </svg>
  );
}

/** Text with a light sweeping across it while work is in progress. */
export function ShimmerText({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn('ai-shimmer', className)}
      style={{
        backgroundImage:
          'linear-gradient(90deg, var(--am-faint) 35%, var(--vscode-foreground) 50%, var(--am-faint) 65%)',
        backgroundSize: '200% 100%',
        animation: 'shimmer-text 1.4s linear infinite',
      }}
    >
      {children}
    </span>
  );
}

function formatElapsed(seconds: number) {
  if (seconds < 60) return t("{0}s", seconds.toFixed(1));
  return t("{0}m {1}s", Math.floor(seconds / 60), Math.floor(seconds % 60));
}

/** Live time since `since`, in tabular mono figures. */
export function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(timer);
  }, []);
  return (
    <span className="ai-elapsed" aria-hidden="true">
      {formatElapsed(Math.max(0, (now - since) / 1000))}
    </span>
  );
}

/** The status line shown while an agent works: loader, label, elapsed time. */
export function LoadingState({ label, since }: { label: string; since: number }) {
  return (
    <div role="status" className="ai-loading">
      <InfinityLoader />
      <span className="ai-loading-label">{label}</span>
      <Elapsed since={since} />
    </div>
  );
}

// ---- Tool run ------------------------------------------------------------------

const ICONS: Record<string, ReactNode> = {
  think: <path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z" />,
  write: <path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z" />,
  run: <path d="M4 17l6-5-6-5M12 19h8" />,
  read: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.3-4.3" />
    </>
  ),
};

type Step = {
  id: string;
  callId: string | null;
  done: boolean;
  icon: keyof typeof ICONS;
  label: string;
  chip: string | null;
  mono: boolean;
  detail: string[];
  failed: boolean;
};

type FileChip = { path: string; change: 'added' | 'deleted' | 'modified' };

function toolKind(name: string): { icon: keyof typeof ICONS; label: string } {
  if (name === "codex_apps/plugin_management.suggest_plugins") return { icon: "run", label: t("Connection") };
  if (name === "codex_apps/plugin_management.get_app_permissions") return { icon: "read", label: t("Permissions") };
  const n = name.toLowerCase();
  if (/read|view|open|cat\b|get-content/.test(n)) return { icon: 'read', label: t("Read") };
  if (/edit|write|patch|create|replace|multiedit/.test(n)) return { icon: 'write', label: t("Edit") };
  if (/grep|glob|search|find|list|ls\b/.test(n)) return { icon: 'search', label: t("Search") };
  if (/think|reason|plan|todo/.test(n)) return { icon: 'think', label: name };
  return { icon: 'run', label: /command|bash|shell|exec|run/.test(n) ? t("Run") : name };
}

function inputTarget(input: Record<string, unknown>) {
  const raw = Array.isArray(input.command)
    ? input.command.join(' ')
    : typeof input.command === 'string'
      ? input.command
      : null;
  if (raw) return { text: shellCommand(raw), mono: true };
  for (const key of ['file_path', 'path', 'pattern', 'url', 'query', 'description']) {
    const value = input[key];
    if (typeof value === 'string' && value.trim())
      return { text: value, mono: key !== 'description' };
  }
  return null;
}

/** Pairs each tool call with the result that follows it, and collects file edits. */
export function toolRun(events: AgentThreadEvent[]) {
  const steps: Step[] = [];
  const files = new Map<string, FileChip>();
  const byCallId = new Map<string, Step>();
  for (const event of events) {
    const data = (event.data ?? {}) as Record<string, unknown>;
    if (event.kind === 'file_changed') {
      const text = event.text ?? '';
      const space = text.indexOf(' ');
      const path = space > 0 ? text.slice(space + 1) : text;
      const verb = text.slice(0, Math.max(space, 0)).toLowerCase();
      files.set(path, {
        path,
        change: /add|creat|new/.test(verb)
          ? 'added'
          : /delet|remov/.test(verb)
            ? 'deleted'
            : 'modified',
      });
      continue;
    }
    if (event.kind === 'tool_result') {
      // Pair by the provider's call id; older events without one fall back
      // to the earliest call still waiting for a result.
      const callId = typeof data.call_id === 'string' ? data.call_id : null;
      const step = callId ? byCallId.get(callId) : steps.find((s) => !s.done);
      if (step) {
        const summary = String(data.summary ?? event.text ?? '').trim();
        const detail = step.label === t("Permissions") && summary === "not_installed" ? t("Not installed") : summary;
        step.detail = detail ? detail.split(/\r?\n/).filter(Boolean).slice(0, 8) : [];
        step.failed = data.ok === false;
        step.done = true;
      }
      continue;
    }
    // The daemon stores calls as `tool_use`. `tool_call` is the older name.
    if (event.kind !== 'tool_use' && event.kind !== 'tool_call') continue;
    const { icon, label } = toolKind(event.text || t("Tool"));
    const target = inputTarget((data.input ?? {}) as Record<string, unknown>);
    const step: Step = {
      id: event.id,
      callId: typeof data.call_id === 'string' ? data.call_id : null,
      done: false,
      icon,
      label,
      chip: target?.text ?? null,
      mono: target?.mono ?? false,
      detail: [],
      failed: false,
    };
    steps.push(step);
    if (step.callId && !byCallId.has(step.callId)) byCallId.set(step.callId, step);
  }
  return { steps, files: [...files.values()] };
}

function Chevron({ open, size = 12 }: { open: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="transition-transform duration-200"
      style={{ transform: open ? 'rotate(0deg)' : 'rotate(-90deg)' }}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

const COLLAPSE_MS = 300;

/**
 * Collapsed content is not rendered at all: a long conversation holds thousands
 * of steps and almost all of them are closed. The rows leave after the closing
 * transition has played.
 */
function Collapse({ open, children }: { open: boolean; children: () => ReactNode }) {
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  useEffect(() => {
    if (open || !mounted) return;
    const timer = setTimeout(() => setMounted(false), COLLAPSE_MS + 50);
    return () => clearTimeout(timer);
  }, [open, mounted]);
  return (
    <div
      className="ai-collapse"
      style={{
        gridTemplateRows: open ? '1fr' : '0fr',
        opacity: open ? 1 : 0,
        transitionTimingFunction: EASE,
      }}
    >
      <div className="ai-collapse-inner" aria-hidden={!open} {...(!open ? { inert: "" } : {})}>{open || mounted ? children() : null}</div>
    </div>
  );
}

/** Steps are rebuilt with every event of their run, but only a result changes one. */
function sameStep(a: { step: Step }, b: { step: Step }) {
  return (
    a.step.id === b.step.id &&
    a.step.done === b.step.done &&
    a.step.failed === b.step.failed &&
    a.step.label === b.step.label && a.step.icon === b.step.icon &&
    a.step.chip === b.step.chip && a.step.mono === b.step.mono &&
    a.step.detail.length === b.step.detail.length &&
    a.step.detail.every((line, i) => line === b.step.detail[i])
  );
}

const ToolRow = memo(function ToolRow({ step }: { step: Step }) {
  useLanguage();
  const [open, setOpen] = useState(false);
  const expandable = step.detail.length > 0;
  return (
    <div style={{ animation: `fade-up 300ms ${EASE} both` }}>
      <button
        type="button"
        aria-expanded={open}
        disabled={!expandable}
        onClick={() => setOpen((v) => !v)}
        className="ai-tool-row"
      >
        <span
          className={cn(
            'ai-tool-icon',
            step.failed ? 'ai-danger' : 'ai-faint',
          )}
        >
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill={step.icon === 'think' ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={cn(
              'ai-icon-glyph',
              expandable && 'ai-expandable-glyph',
              open && 'ai-hidden',
            )}
          >
            {ICONS[step.icon]}
          </svg>
          {expandable && (
            <span
              className={cn(
                'ai-tool-chevron',
                open ? 'ai-visible' : 'ai-hidden',
              )}
            >
              <Chevron open={open} />
            </span>
          )}
        </span>
        <span className="ai-tool-label">{step.label}</span>
        {step.chip && (
          <span
            title={step.chip}
            className={cn(
              'ai-tool-target',
              step.mono && 'ai-mono',
            )}
          >
            <span className="ai-truncate">{step.chip}</span>
          </span>
        )}
        {step.failed && <span className="ai-tool-failure">{t("Failed")}</span>}
      </button>
      <Collapse open={open}>{() => (
        <div className="ai-tool-output">
          {step.detail.map((line, index) => (
            <span
              key={index}
              className={cn(
                'ai-output-line',
                step.failed ? 'ai-danger' : 'ai-muted',
              )}
            >
              {line}
            </span>
          ))}
        </div>
      )}</Collapse>
    </div>
  );
}, sameStep);

/** Enough to follow the work. The rest is one click away. */
const VISIBLE_STEPS = 30;
const VISIBLE_FILES = 12;

/**
 * One stretch of agent work between messages: an expandable list of tool
 * calls and chips for the files it changed. While live, the header shimmers.
 */
export const ToolRun = memo(function ToolRun({
  events,
  live,
  onOpenFiles,
  onOpenExternal,
}: {
  events: AgentThreadEvent[];
  live: boolean;
  onOpenFiles?: () => void;
  onOpenExternal: (url: string) => void;
}) {
  const language = useLanguage();
  const { steps, files } = useMemo(() => toolRun(events), [events, language]);
  const [open, setOpen] = useState(false);
  const [allSteps, setAllSteps] = useState(false);
  const [allFiles, setAllFiles] = useState(false);
  // A page can start between the original call and its suggestion.
  const apps = useMemo(() => pluginSuggestions(events), [events]);
  const cards = apps.map(app => <PluginCard key={app.id} app={app} onOpen={onOpenExternal} />);
  if (!steps.length && !files.length) return apps.length ? <div className="ai-tool-run">{cards}</div> : null;
  const hiddenSteps = allSteps ? 0 : Math.max(0, steps.length - VISIBLE_STEPS);
  const hiddenFiles = allFiles ? 0 : Math.max(0, files.length - VISIBLE_FILES);
  const calls = steps.length;
  const summary = [
    calls > 0 && t("Tool calls: {0}", calls),
    files.length > 0 && t("Files changed: {0}", files.length),
  ]
    .filter(Boolean)
    .join(', ');
  const current = steps[steps.length - 1];
  const activeLabel =
    current?.icon === 'read'
      ? t("Reading")
      : current?.icon === 'write'
        ? t("Editing")
        : current?.icon === 'search'
          ? t("Searching")
          : current?.icon === 'run'
            ? t("Running a command")
            : t("Working");
  return (
    <div className="ai-tool-run">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="ai-run-heading"
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill={live ? 'var(--am-muted)' : 'var(--am-faint)'}
        >
          <path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z" />
        </svg>
        {live ? (
          <ShimmerText className="ai-run-label">{activeLabel}</ShimmerText>
        ) : (
          <span
            className="ai-run-summary"
            style={{ animation: 'fade-in 350ms ease-out both' }}
          >
            {summary || t("Worked")}
          </span>
        )}
        {steps.some((s) => s.failed) && !live && (
          <span className="ai-tool-failure">{t("Some steps failed")}</span>
        )}
        <span className="ai-faint">
          <Chevron open={open} />
        </span>
      </button>
      <Collapse open={open}>{() => (
        <div className="ai-tool-tree">
          <span aria-hidden className="ai-tree-line" />
          <div className="ai-tool-steps">
            {hiddenSteps > 0 && (
              <button type="button" className="ai-more" onClick={() => setAllSteps(true)}>
                {t("Show earlier steps ({0})", hiddenSteps)}
              </button>
            )}
            {(hiddenSteps ? steps.slice(hiddenSteps) : steps).map((step) => (
              <ToolRow key={step.id} step={step} />
            ))}
          </div>
        </div>
      )}</Collapse>
      {cards}
      {files.length > 0 && (
        <div className="ai-file-chips">
          {(hiddenFiles ? files.slice(0, VISIBLE_FILES) : files).map((file, index) => {
            const slash = Math.max(file.path.lastIndexOf('/'), file.path.lastIndexOf('\\'));
            return (
              <button
                key={file.path}
                type="button"
                title={t("{0}: open Changes", file.path)}
                onClick={onOpenFiles}
                className="ai-file-chip"
                style={{ animation: `bui-pop-in 250ms ${EASE} ${Math.min(index, VISIBLE_FILES) * 60}ms both` }}
              >
                <span className="ai-truncate">{file.path.slice(slash + 1)}</span>
                <span
                  className={cn(
                    'ai-file-change',
                    file.change === 'added'
                      ? 'ai-success'
                      : file.change === 'deleted'
                        ? 'ai-danger'
                        : 'ai-faint',
                  )}
                >
                  {file.change === 'added'
                    ? 'new'
                    : file.change === 'deleted'
                      ? 'deleted'
                      : 'edited'}
                </span>
              </button>
            );
          })}
          {hiddenFiles > 0 && (
            <button type="button" className="ai-more" onClick={() => setAllFiles(true)}>
              {t("More files: {0}", hiddenFiles)}
            </button>
          )}
        </div>
      )}
    </div>
  );
});
