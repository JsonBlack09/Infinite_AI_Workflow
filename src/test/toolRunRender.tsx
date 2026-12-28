import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ToolRun } from "../../webview/src/ai";
import type { AgentThreadEvent } from "../../webview/src/types";

export function render(events: AgentThreadEvent[], live: boolean) {
  return renderToStaticMarkup(createElement(ToolRun, { events, live, onOpenExternal: () => {} }));
}
