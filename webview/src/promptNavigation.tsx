import { useLanguage } from "./language";
import { t } from "../../src/i18n";
import { memo, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject, type RefObject } from "react";
import { ActionMenu, MenuItem, MenuLabel } from "./controls";
import { Icon } from "./icons";

const INSET = 12;
const PIN_HEIGHT = 44;
const FOLLOW_DISTANCE = 48;
type Row = Pick<HTMLElement, "offsetTop" | "offsetHeight">;

// Smooth scrolling towards the end generates intermediate scroll events.
// Keep following incoming text until the reader actually scrolls back up.
export function followAfterScroll(following: boolean, previousTop: number, top: number, remaining: number) {
  return remaining < FOLLOW_DISTANCE || (following && top >= previousTop);
}

// Rows are already in reading order. Measure only a few of them per scroll,
// even when many pages of history have been loaded.
export function promptPosition(rows: Row[], top: number, atEnd: boolean) {
  let lo = 0, hi = rows.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (rows[mid].offsetTop <= top + INSET) lo = mid + 1;
    else hi = mid;
  }
  const last = lo - 1;
  const row = rows[last];
  // Long requests (including images and code) scroll normally until the last
  // line reaches the pin. The next bubble pushes the previous one out.
  const pin = row && row.offsetTop < top && row.offsetTop + row.offsetHeight <= top + PIN_HEIGHT
    ? last : -1;
  const shift = pin >= 0 && lo < rows.length
    ? Math.min(0, rows[lo].offsetTop - top - INSET - PIN_HEIGHT) : 0;
  const current = atEnd || !rows.length ? rows.length - 1 : Math.max(0, last);
  return { current, pin, shift };
}

function messageText(row: HTMLElement) {
  // Read only displayed text, excluding actions and attachment payloads.
  return row.querySelector<HTMLElement>(".msg-body")?.innerText.trim().replace(/\s+/g, " ") || t("Attachment");
}

function PromptList({ rows, current, onPick }: {
  rows: HTMLElement[]; current: number; onPick: (row: HTMLElement) => void;
}) {
  const [query, setQuery] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const messages = useMemo(() => rows.map((row, index) => ({ index, row, text: messageText(row) })), [rows]);
  const search = query.trim().toLowerCase();
  const matches = search ? messages.filter(item => item.text.toLowerCase().includes(search)) : messages;
  useLayoutEffect(() => {
    // Radix calculates the available menu height after mounting the portal.
    const frame = requestAnimationFrame(() => {
      const el = list.current;
      if (!el) return;
      const active = !search && el.querySelector<HTMLElement>("[aria-current=true]");
      el.scrollTop = active ? active.offsetTop - (el.clientHeight - active.offsetHeight) / 2 : 0;
    });
    return () => cancelAnimationFrame(frame);
  }, [search]);
  return <>
    <MenuLabel>{t("Your messages")}</MenuLabel>
    {rows.length >= 10 && <div className="choice-search">
      <Icon name="search" />
      <input autoFocus placeholder={t("Search your messages")} aria-label={t("Search your messages")} value={query}
        onChange={event => setQuery(event.target.value)} onKeyDown={event => {
          if (event.key === "Escape" || event.key === "Tab") return;
          event.stopPropagation();
          if (event.nativeEvent.isComposing || !matches.length) return;
          if (event.key === "Enter") onPick(search ? matches[0].row : rows[current]);
          if (event.key === "ArrowDown") {
            event.preventDefault();
            list.current?.querySelector<HTMLElement>(search ? '[role="menuitem"]' : "[aria-current=true]")?.focus();
          }
        }} />
    </div>}
    <div ref={list} className="prompt-options">
      {matches.map(({ index, text, row }) => {
        const hit = text.toLowerCase().indexOf(search);
        const start = hit > 24 ? hit - 12 : 0;
        return <MenuItem key={index} aria-current={index === current || undefined}
          textValue={text.slice(0, 120)} onSelect={() => onPick(row)}>
          <span>{index + 1}</span>
          <span>{start > 0 && "…"}{text.slice(start, hit)}
            {search && <mark>{text.slice(hit, hit + search.length)}</mark>}
            {text.slice(hit + search.length, start + 120)}</span>
        </MenuItem>;
      })}
      {!matches.length && <p className="menu-empty">{t("No matching messages")}</p>}
    </div>
  </>;
}

function prompts(el: HTMLElement) {
  return Array.from(el.querySelectorAll<HTMLElement>(".msg.user"));
}

export function prefersReducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

type Props = {
  transcript: RefObject<HTMLDivElement>;
  follow: MutableRefObject<boolean>;
  hasEarlier: boolean;
  loadingEarlier: boolean;
  onEarlier: () => Promise<boolean>;
};

const initial = {
  rows: [] as HTMLElement[], current: -1, pin: -1, shift: 0, text: "",
  latest: false, overflow: false, scrollbar: 0, compact: false,
};

export const PromptNavigation = memo(function PromptNavigation({ transcript, follow, hasEarlier, loadingEarlier, onEarlier }: Props) {
  useLanguage();
  const [view, setView] = useState(initial);
  const [menu, setMenu] = useState(false);
  const target = useRef<HTMLElement | null>(null);
  const update = useRef(() => {});

  useLayoutEffect(() => {
    const el = transcript.current!;
    const content = el.querySelector(".transcript-content")!;
    let rows = prompts(el);
    let previous = initial;
    let width = el.clientWidth;
    let height = el.clientHeight;
    let previousTop = el.scrollTop;

    function measure() {
      const remaining = el.scrollHeight - el.clientHeight - el.scrollTop;
      const position = promptPosition(rows, el.scrollTop, remaining <= 1);
      // Several short messages can share the same end-of-scroll position.
      const selected = target.current && !follow.current ? rows.indexOf(target.current) : -1;
      if (selected >= 0) position.current = selected;
      else target.current = null;

      const latest = remaining >= FOLLOW_DISTANCE || (selected >= 0 && remaining > 1);
      const overflow = el.scrollHeight > el.clientHeight + 1;
      const scrollbar = el.offsetWidth - el.clientWidth;
      const compact = el.clientHeight < 180;
      if (rows === previous.rows && position.current === previous.current && position.pin === previous.pin &&
          position.shift === previous.shift && latest === previous.latest && overflow === previous.overflow &&
          scrollbar === previous.scrollbar && compact === previous.compact) return;
      const pinned = rows[position.pin];
      const text = pinned === previous.rows[previous.pin] ? previous.text : pinned ? messageText(pinned).slice(0, 240) : "";
      previous = { ...position, rows, text, latest, overflow, scrollbar, compact };
      setView(previous);
    }

    function release() { target.current = null; }
    function scroll() {
      const top = el.scrollTop;
      if (!target.current) {
        follow.current = followAfterScroll(follow.current, previousTop, top, el.scrollHeight - top - el.clientHeight);
      }
      previousTop = top;
      measure();
    }
    const resize = new ResizeObserver(() => {
      const resized = width !== el.clientWidth || height !== el.clientHeight;
      width = el.clientWidth;
      height = el.clientHeight;
      // Preserve the selected prompt as text reflows. Streaming text can
      // continue revealing after the final event has arrived.
      if (follow.current && (resized || el.querySelector(".is-streaming"))) el.scrollTop = el.scrollHeight;
      else if (resized && target.current) el.scrollTop = target.current.offsetTop - INSET;
      measure();
    });
    resize.observe(el);
    resize.observe(content);
    const changes = new MutationObserver(records => {
      const changed = records.some(record => [...record.addedNodes, ...record.removedNodes]
        .some(node => node instanceof HTMLElement && node.matches(".msg.user")));
      if (changed) rows = prompts(el);
      measure();
    });
    changes.observe(content, { childList: true });
    const abort = new AbortController();
    const options = { passive: true, signal: abort.signal };
    el.addEventListener("scroll", scroll, options);
    for (const event of ["wheel", "touchstart", "pointerdown", "keydown"]) el.addEventListener(event, release, options);
    update.current = measure;
    measure();
    return () => {
      update.current = () => {};
      abort.abort();
      resize.disconnect();
      changes.disconnect();
    };
  }, [transcript, follow]);

  function go(row: HTMLElement) {
    const el = transcript.current;
    if (!el?.contains(row)) return;
    setMenu(false);
    const top = Math.max(0, row.offsetTop - INSET);
    target.current = row;
    follow.current = false;
    const motion = !prefersReducedMotion();
    const smooth = motion && Math.abs(el.scrollTop - top) < 2 * el.clientHeight;
    el.scrollTo({ top, behavior: smooth ? "smooth" : "instant" });
    if (motion) row.querySelector(".msg-body")?.animate(
      [{ boxShadow: "0 0 0 1px var(--chat-accent)" }, { boxShadow: "0 0 0 1px transparent" }],
      { duration: 1100, easing: "ease-out" },
    );
    update.current();
  }

  async function older() {
    const el = transcript.current!;
    const active = update.current;
    const first = view.rows[0];
    if (!await onEarlier()) return;
    requestAnimationFrame(() => {
      if (!el.isConnected || active !== update.current || follow.current) return;
      const rows = prompts(el);
      const index = first ? rows.indexOf(first) : rows.length;
      if (index > 0) go(rows[index - 1]);
      else el.scrollTop = 0;
    });
  }

  function latest() {
    const el = transcript.current!;
    target.current = null;
    follow.current = true;
    const smooth = !prefersReducedMotion() && el.scrollHeight - el.scrollTop < 3 * el.clientHeight;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "instant" });
    update.current();
  }

  const { rows, current } = view;
  const pinned = rows[view.pin];
  const previous = rows[current - 1];
  const next = rows[current + 1];
  const up = previous ?? pinned;
  const upLabel = !previous && pinned ? t("Show full message") :
    !previous && hasEarlier ? t("Load earlier messages") : t("Previous message from you");
  const label = t("Your messages");
  const count = rows.length > 99 ? String(current + 1) : (current + 1) + "/" + rows.length;
  return <>
    {pinned && <div className="prompt-pin" style={{ height: PIN_HEIGHT, right: view.scrollbar, transform: "translateY(" + view.shift + "px)" }}>
      <button type="button" title={t("Show full message")} onClick={() => go(pinned)}>
        <span>{view.text}</span><Icon name="up" />
      </button>
    </div>}
    {view.overflow && (rows.length > 1 || pinned || hasEarlier || view.compact && view.latest) &&
      <nav className="prompt-nav" aria-label={t("Message navigation")}>
        <button type="button" title={upLabel} aria-label={upLabel} disabled={!up && (!hasEarlier || loadingEarlier)}
          onClick={() => up ? go(up) : void older()}><Icon name="up" /></button>
        {rows.length > 0 && <ActionMenu label={label} side="left" className="prompt-menu" open={menu} onOpenChange={setMenu}
          trigger={<button type="button" className="prompt-count" title={label + " · " + (current + 1) + " / " + rows.length}
            aria-label={label + ", " + (current + 1) + t(" of ") + rows.length}>{count}</button>}>
          {menu && <PromptList rows={rows} current={current} onPick={go} />}
          {hasEarlier && <MenuItem disabled={loadingEarlier} onSelect={() => void older()}>{t("Load earlier messages")}</MenuItem>}
        </ActionMenu>}
        {view.compact && view.latest && !next
          ? <button type="button" title={t("Latest messages")} aria-label={t("Latest messages")} onClick={latest}><Icon name="latest" /></button>
          : <button type="button" title={t("Next message from you")} aria-label={t("Next message from you")} disabled={!next}
              onClick={() => next && go(next)}><Icon name="down" /></button>}
      </nav>}
    {view.latest && !view.compact && <button type="button" className="jump-to-latest" title={t("Latest messages")} aria-label={t("Latest messages")} onClick={latest}>
      <Icon name="latest" />
    </button>}
  </>;
});
