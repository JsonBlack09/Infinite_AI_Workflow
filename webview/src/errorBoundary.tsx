import { t } from "../../src/i18n";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { post } from "./bridge";

function describe(error: unknown): string {
  return error instanceof Error ? (error.stack ?? error.message) : String(error);
}

/** Tell the host, so the reason ends up in the Infinite AI Workflow output log. */
export function reportError(source: string, error: unknown): void {
  try {
    post({ type: "webviewError", message: `${source}: ${describe(error)}` });
  } catch {
    // The host is gone. There is nobody left to tell.
  }
}

let reported = 0;
/** Errors outside of rendering do not break the page, but they should not be silent. */
export function reportUncaughtErrors(): void {
  const report = (source: string, error: unknown) => {
    // One broken timer must not flood the log.
    if (++reported <= 20) reportError(source, error);
  };
  window.addEventListener("error", (event) => report("error", event.error ?? event.message));
  window.addEventListener("unhandledrejection", (event) => report("unhandled rejection", event.reason));
}

/**
 * React removes the whole page when a component throws while rendering, which
 * looks like a dead gray window. Say what happened and offer a way back. The
 * tasks run outside of this window and are not affected.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: unknown }> {
  state: { error: unknown } = { error: null };

  static getDerivedStateFromError(error: unknown) {
    return { error: error ?? new Error(t("Unknown error")) };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    reportError("render", `${describe(error)}\n${info.componentStack ?? ""}`);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="window-error" role="alert">
        <strong>{t("Infinite AI Workflow could not draw this window")}</strong>
        <p>{t("Your tasks keep running. The details are in the Infinite AI Workflow output log.")}</p>
        <button type="button" className="primary-btn" onClick={() => this.setState({ error: null })}>
          {t("Reload window")}
        </button>
      </div>
    );
  }
}
