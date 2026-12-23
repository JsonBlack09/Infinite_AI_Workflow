// Bundle React and the webview together for server-side assertions.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Markdown } from "../../webview/src/markdown";

export function render(text: string, streaming = false) {
  return renderToStaticMarkup(createElement(Markdown, { text, streaming }));
}
