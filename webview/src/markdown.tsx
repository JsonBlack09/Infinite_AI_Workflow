import { useLanguage } from "./language";
import { t } from "../../src/i18n";
import MarkdownIt from "markdown-it";
import type Token from "markdown-it/lib/token.mjs";
import { createElement, memo, type ReactNode } from "react";
import { MarkdownLink, LocalImage, isLocalPath } from "./markdownFiles";
import { CopyButton } from "./CopyButton";

const parser = new MarkdownIt({ html: false, linkify: true });
parser.linkify.set({ fuzzyLink: false, fuzzyEmail: false });
const validateLink = parser.validateLink;
parser.validateLink = href => /^file:\/\/\/(?!\/)/i.test(href) || validateLink(href);

const tags = new Set([
  "p", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "ul", "ol", "li",
  "strong", "em", "s", "thead", "tbody", "tr", "th", "td",
]);

function link(href: string, label: ReactNode, title: string | undefined, key: number) {
  if (/^https?:\/\/|^mailto:/i.test(href) || isLocalPath(href)) {
    return <MarkdownLink key={key} href={href} title={title}>{label}</MarkdownLink>;
  }
  return <span key={key}>{label}</span>;
}

// Render only known elements and attributes. Text and code remain React text
// nodes, even when the response contains literal HTML or an unfinished fence.
function render(tokens: Token[], streaming: boolean, source?: string): ReactNode[] {
  let index = 0;
  let lines: string[] | undefined;
  function group(inLink = false): ReactNode[] {
    const nodes: ReactNode[] = [];
    while (index < tokens.length) {
      const key = index;
      const token = tokens[index++];
      if (token.nesting === -1) break;
      if (token.nesting === 1) {
        const { tag } = token;
        const props: Record<string, unknown> = { key };
        if (tag === "ol") props.start = token.attrGet("start") ?? undefined;
        if (tag === "td" || tag === "th") {
          const align = token.attrGet("style")?.match(/^text-align:(left|center|right)$/);
          if (align) props["data-align"] = align[1];
        }
        if (tag === "li" && tokens[index]?.type === "paragraph_open") {
          const inline = tokens[index + 1];
          const first = inline?.children?.[0];
          const task = inline?.content.match(/^\[([ xX])\]\s+/);
          if (task && first?.type === "text" && first.content.startsWith(task[0])) {
            props.className = "md-task";
            first.content = first.content.slice(task[0].length);
            first.meta = { checked: task[1] !== " " };
          }
        }
        const children = group(inLink || tag === "a");
        if (tag === "a") {
          nodes.push(link(token.attrGet("href") ?? "", children, token.attrGet("title") ?? undefined, key));
        } else if (tag === "table") {
          // Use the source range so copying preserves alignment markers,
          // escaped pipes and formatting inside cells.
          lines ??= source?.split(/\r\n?|\n/);
          const table = token.map && lines?.slice(...token.map).join("\n");
          nodes.push(
            <div key={key} className="md-table-block">
              <div className="md-table" tabIndex={0}><table>{children}</table></div>
              {table && <CopyButton kind="table" text={table} />}
            </div>
          );
        } else if (token.hidden || !tags.has(tag)) {
          nodes.push(children);
        } else {
          nodes.push(createElement(tag, props, children));
        }
        continue;
      }

      switch (token.type) {
        case "inline":
          nodes.push(render(token.children ?? [], streaming));
          break;
        case "text":
          if (token.meta?.checked !== undefined) {
            nodes.push(<input key={key} type="checkbox" checked={token.meta.checked} disabled />);
          }
          nodes.push(token.content);
          break;
        case "softbreak":
        case "hardbreak":
          nodes.push(<br key={key} />);
          break;
        case "hr":
          nodes.push(<hr key={key} />);
          break;
        case "code_inline":
          nodes.push(<code key={key} className="md-code">{token.content}</code>);
          break;
        case "code_block":
        case "fence": {
          const language = token.info.trim().split(/\s+/, 1)[0];
          const code = token.content.replace(/\n$/, "");
          nodes.push(
            <div key={key} className="md-code-block">
              <div className="md-code-toolbar">
                <span>{/^(md|markdown)$/i.test(language) ? "Markdown" : language}</span>
                <CopyButton kind="code" text={code} />
              </div>
              <pre className="md-pre" data-lang={language || undefined}><code>{code}</code></pre>
            </div>
          );
          break;
        }
        case "image": {
          const src = token.attrGet("src") ?? "";
          const alt = parser.renderer.renderInlineAsText(token.children ?? [], parser.options, {}) || t("Image");
          const title = token.attrGet("title") ?? undefined;
          if (/^data:image\/(?:png|gif|jpeg|webp);base64,/i.test(src)) {
            nodes.push(<img key={key} src={src} alt={alt} title={title} className="md-image" />);
          } else if (isLocalPath(src) && !streaming) {
            nodes.push(<LocalImage key={src + ":" + key} path={src} alt={alt} title={title} inLink={inLink} />);
          } else {
            // Do not contact external image hosts just by opening a transcript.
            nodes.push(inLink ? alt : link(src, alt, title, key));
          }
          break;
        }
        default:
          nodes.push(token.content);
      }
    }
    return nodes;
  }
  return group();
}

// Unchanged messages keep their parsed tree during unrelated snapshot updates.
export const Markdown = memo(function Markdown({ text, streaming = false }: { text: string; streaming?: boolean }) {
  useLanguage();
  return <div className="md">{render(parser.parse(text, {}), streaming, text)}</div>;
});
