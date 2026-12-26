import { t } from "../../src/i18n";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { post } from "./bridge";
import { ContextActions, type RowAction } from "./controls";
import { Icon } from "./icons";

export function isLocalPath(href: string) {
  return !!href && !/^(?:#|\?|\/\/)/.test(href) &&
    (!/^[a-z][\w+.-]*:/i.test(href) || /^(?:file:\/\/\/(?!\/)|[a-z]:(?:\/|%5c))/i.test(href));
}

export function MarkdownLink({ href, title, children }: { href: string; title?: string; children: ReactNode }) {
  const trigger = useRef<HTMLAnchorElement | HTMLButtonElement | null>(null);
  const attach = (element: typeof trigger.current) => { trigger.current = element; };
  const local = isLocalPath(href);
  const file = (action: "open" | "editor" | "browser" | "reveal" | "copyPath") =>
    post({ type: "openMarkdownFile", path: href, action });
  const copy = (text: string) => post({ type: "copyChatText", text });
  const actions: RowAction[] = [
    { label: local ? t("Open in VS Code") : t("Open link"), icon: <Icon name={local ? "file" : "window"} />,
      onSelect: () => local ? file("editor") : trigger.current?.click() },
  ];
  if (local) {
    if (/\.html?(?:[?#]|$)/i.test(href)) {
      actions.push({ label: t("Open in browser"), icon: <Icon name="window" />, onSelect: () => file("browser") });
    }
    actions.push({ label: t("Show in folder"), icon: <Icon name="folder" />, onSelect: () => file("reveal") });
  }
  actions.push(
    { label: t("Copy link"), icon: <Icon name="copy" />, separated: true, onSelect: () => copy(href) },
    { label: t("Copy link text"), icon: <Icon name="copy" />, onSelect: () => {
      const el = trigger.current;
      copy(el?.innerText.trim() || el?.querySelector("img")?.alt || href);
    } },
  );
  if (local) actions.push({ label: t("Copy file path"), icon: <Icon name="file" />, onSelect: () => file("copyPath") });
  return (
    <ContextActions actions={actions} address={href}>
      {local
        ? <button ref={attach} className="md-file" type="button" title={title || href}
            onClick={() => file("open")}>{children}</button>
        : <a ref={attach} href={href} title={title || href} target="_blank" rel="noopener noreferrer">{children}</a>}
    </ContextActions>
  );
}

let nextImageId = 0;

// The host verifies file type, size and folder. Only request previews near the
// viewport, so reopening a long thread doesn't load its entire image history.
export function LocalImage({ path, alt, title, inLink }: {
  path: string; alt: string; title?: string; inLink: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    const id = ++nextImageId;
    function receive(event: MessageEvent) {
      if (event.data?.type !== "markdownImage" || event.data.id !== id) return;
      window.removeEventListener("message", receive);
      setSrc(event.data.src);
    }
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      window.addEventListener("message", receive);
      post({ type: "markdownImage", id, path });
    }, { rootMargin: "300px" });
    observer.observe(ref.current!);
    return () => {
      observer.disconnect();
      window.removeEventListener("message", receive);
    };
  }, [path]);
  const content = src
    ? <img className="md-image" src={src} alt={alt} title={title} onError={() => setSrc(undefined)} />
    : alt;
  return <span ref={ref}>{inLink ? content : <MarkdownLink href={path} title={title}>{content}</MarkdownLink>}</span>;
}
