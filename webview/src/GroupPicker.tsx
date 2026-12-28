import { createPortal } from "react-dom";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { groupLabel as l, groupModes, moveGroupAccount, type AccountGroup, type GroupMode } from "../../src/accountGroups";
import { t } from "../../src/i18n";
import { accountName, accountStateLabel, planName, ProviderBadge } from "./accounts";
import { accountState, connectionList, groupCandidates, isAvailable, occupiedAccounts, rankedFree, type ChatRoute } from "./connections";
import { request } from "./bridge";
import { MenuItem, MenuSeparator } from "./controls";
import { Icon } from "./icons";
import type { AgentKind, ProviderAccountStatus as Account, WorkbenchSnapshot as Snapshot } from "./types";
import { GroupTable, Quotas, ResetTime, quotaTimes, type GroupMoves } from "./GroupTable";
import { shortTime, usageText } from "./usageData";
import "./groupPicker.css";

export function ModeIcon({ mode }: { mode: GroupMode }) {
  return <svg className={"gp-icon " + mode} width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {mode === "weekly_balance" ? <path d="M3 13a7.5 7.5 0 1 1 14 0M5 16h10M10 10l4-4"/> :
      mode === "off" ? <path d="M3 3l14 14M8 3a7 7 0 0 1 9 6l-4-1M17 9V4M3 8a7 7 0 0 0 9 9"/> :
        <><path d="M8 4h10M8 10h10M8 16h10"/><g stroke="none" fill="currentColor" fontSize="6" fontWeight="bold">
          <text x="1" y="6">1</text><text x="1" y="12">2</text><text x="1" y="18">3</text></g></>}
  </svg>;
}

export function groupInfo(snapshot: Snapshot, group: AccountGroup) {
  const members = group.accounts.flatMap(id => snapshot.providerAccounts.filter(a => a.id === id));
  const busy = occupiedAccounts(snapshot);
  const working = group.accounts.filter(id => busy.has(id));
  const limited = members.filter(a => accountState(a) === "limited").length;
  const available = members.filter(a => isAvailable(a) && a.api_access?.rotation !== false);
  const free = available.filter(a => !busy.has(a.id)).length;
  const times = members.flatMap(quotaTimes);
  const reset = Math.min(...times);
  const time = times.length ? shortTime(new Date(reset)) : "";
  const next = rankedFree(groupCandidates(snapshot, group.id, true, busy), group.strategy ?? "weekly_balance", busy)[0];
  const origin = next && !group.accounts.includes(next.id)
    ? snapshot.limitPolicy?.account_groups?.find(g => g.accounts.includes(next.id))?.name ?? l("ungrouped") : "";
  let status: string;
  if (!group.accounts.length) status = l("empty");
  else if (!free && next && busy.has(next.id)) status = busy.serial.has(next.id) ? l("inQueue") : "";
  else if (free || next) status = l("available");
  else if (working.length) status = l("working");
  else if (limited) status = time ? l("resetAt") + time : t("Reset unknown");
  else status = members.length ? accountStateLabel(members[0]) : l("unavailable");
  return { members, working, taskCounts: busy.counts, limited, available: available.length, free, reset, next, origin, status };
}

function focusAdjacent(target: HTMLElement, backwards: boolean) {
  const list = target.closest(".gp-list");
  if (!list) return;
  const items = Array.from(list.querySelectorAll<HTMLElement>("input, [role^=menuitem]:not([data-disabled])"))
    .filter(el => el.offsetParent);
  const index = items.indexOf(target);
  items[(index + (backwards ? -1 : 1) + items.length) % items.length]?.focus();
}

function placePreview(menu: Element, row: HTMLElement, popup: HTMLElement) {
  const box = menu.getBoundingClientRect();
  const edge = 8, gap = 4, minWidth = 280, maxWidth = 456;
  const right = window.innerWidth - box.right - gap - edge;
  const left = box.left - gap - edge;
  if (right >= minWidth || left >= minWidth) {
    const onRight = right >= minWidth && (menu.getAttribute("dir") !== "rtl" || left < minWidth);
    const width = Math.min(maxWidth, onRight ? right : left);
    popup.dataset.side = onRight ? "right" : "left";
    Object.assign(popup.style, {
      width: width + "px", left: (onRight ? box.right + gap : box.left - gap - width) + "px",
      maxHeight: window.innerHeight - 2 * edge + "px", bottom: "",
    });
    const anchor = row.getBoundingClientRect();
    const height = popup.offsetHeight;
    const center = anchor.top + (anchor.height - height) / 2;
    popup.style.top = Math.max(edge, Math.min(center, window.innerHeight - height - edge)) + "px";
    return;
  }
  // In a narrow panel keep every row accessible, including the neighbours.
  const below = window.innerHeight - box.bottom;
  const down = below > box.top;
  const width = Math.min(maxWidth, window.innerWidth - 2 * edge);
  popup.dataset.side = down ? "bottom" : "top";
  Object.assign(popup.style, {
    width: width + "px", left: Math.max(edge, Math.min(box.left, window.innerWidth - width - edge)) + "px",
    maxHeight: Math.max(0, (down ? below : box.top) - edge) + "px",
    top: down ? Math.ceil(box.bottom) + "px" : "",
    bottom: down ? "" : Math.ceil(window.innerHeight - box.top) + "px",
  });
}

// Only defer a switch if the pointer is crossing a row towards the open table.
function headingToPreview(event: React.PointerEvent, id: string) {
  const popup = document.getElementById("info-" + id);
  if (!popup) return false;
  const { clientX, clientY, movementX, movementY } = event;
  const { left, right, top, bottom } = popup.getBoundingClientRect();
  if (popup.dataset.side === "top" || popup.dataset.side === "bottom") {
    return clientY < top ? movementY > 0 : movementY < 0;
  }
  const distance = (clientX < left ? left : right) - clientX;
  if (distance * movementX <= 0) return false;
  const y = clientY + movementY * distance / movementX;
  return y >= top - 8 && y <= bottom + 8;
}

function GroupRow({ group, snapshot, active, select, disabled, children, moves, preview, show }: {
  group: AccountGroup; snapshot: Snapshot; active: boolean; disabled: boolean; select(): void;
  children: React.ReactNode; moves: GroupMoves; preview?: string; show(value: boolean): void;
}) {
  const open = preview === group.id;
  const { members, available, free, working, taskCounts, status, reset, limited, origin } = groupInfo(snapshot, group);
  const availability = [l("availableCount"), available, l("of"), group.accounts.length].join(" ");
  const workers = l("workers") + " " + working.length;
  const anchor = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const pick = () => anchor.current?.querySelector<HTMLElement>(".gp-pick");
  const hoverTimer = useRef<number | undefined>(undefined);
  const cancelHover = () => window.clearTimeout(hoverTimer.current);
  useEffect(() => cancelHover, [preview]);
  // The interactive table must never intercept clicks on a neighbouring group.
  useLayoutEffect(() => {
    const row = anchor.current, popup = tip.current;
    if (!open || !row || !popup) return;
    const menu = row.closest(".action-menu")!;
    const place = () => placePreview(menu, row, popup);
    place();
    // Radix repositions the menu after a size change (e.g. the Undo row).
    let frame = 0;
    const reposition = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(place);
    };
    const observer = new ResizeObserver(reposition);
    observer.observe(menu);
    observer.observe(popup);
    menu.addEventListener("scroll", reposition);
    window.addEventListener("resize", reposition);
    // Radix handles Escape in the document capture phase. Close only the innermost layer.
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      const folder = popup.querySelector<HTMLButtonElement>(".gp-folder[data-state=open]");
      if (folder) { folder.click(); return; }
      pick()?.focus({ preventScroll: true });
      show(false);
    };
    window.addEventListener("keydown", escape, true);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      menu.removeEventListener("scroll", reposition);
      window.removeEventListener("resize", reposition);
      window.removeEventListener("keydown", escape, true);
    };
  }, [open]);
  useLayoutEffect(() => {
    // Removing the focused folder also removes the keyboard user's tab stop.
    if (open && !moves.saving && document.activeElement === document.body) {
      (tip.current?.querySelector<HTMLButtonElement>(".gp-undo button") ?? pick())?.focus({ preventScroll: true });
    }
  }, [open, moves.saving]);
  return <div ref={anchor} className={"gp-row" + (active ? " gp-selected" : "")}
    onKeyDown={e => {
      if (!open) return;
      if (e.key === "Tab" && !e.shiftKey && e.target === pick()) {
        const first = tip.current?.querySelector<HTMLElement>("button:enabled");
        if (first) { e.preventDefault(); e.stopPropagation(); first.focus(); }
      }
      if (e.key === "PageDown" || e.key === "PageUp") {
        e.preventDefault(); e.stopPropagation();
        tip.current?.scrollBy(0, (e.key === "PageDown" ? 1 : -1) * tip.current.clientHeight);
      }
    }}>
    {children}
    <MenuItem className="gp-pick" role="menuitemradio" aria-checked={active} aria-disabled={disabled || !group.accounts.length}
      aria-expanded={open} aria-controls={open ? "info-" + group.id : undefined}
      onFocus={() => show(true)}
      onPointerMove={e => {
        if (e.pointerType !== "mouse" || open) return;
        cancelHover();
        if (!preview || !headingToPreview(e, preview)) { show(true); return; }
        // Suppress Radix's automatic focus only while travelling to the table.
        e.preventDefault();
        const item = e.currentTarget;
        hoverTimer.current = window.setTimeout(() => {
          if (item.isConnected) {
            item.focus({ preventScroll: true });
            show(true);
          }
        }, 60);
      }}
      onPointerLeave={e => { cancelHover(); if (open) e.preventDefault(); }}
      onSelect={e => { if (!group.accounts.length || disabled) e.preventDefault(); else select(); }}>
      <strong title={group.name}>{group.name}</strong>
      {!!group.accounts.length && <><span aria-label={availability}>{available}/{group.accounts.length}</span>
        <span className="gp-workers" role="img" aria-label={workers} title={workers}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="9" cy="7.5" r="3.75"/>
            <path d="M2 20v-1.6c0-2.7 2.8-4.4 7-4.4s7 1.7 7 4.4V20M15.5 4a3.7 3.7 0 0 1 0 7.1M18 14.5c2.6.7 4 2.1 4 4.2V20"/>
          </svg>{working.length}
        </span></>}
      {status && <span title={status} className={"gp-status " + (status === l("available") ? "ok" : group.accounts.length ? "warn" : "")}>{status}</span>}
    </MenuItem>
    {open && createPortal(<div ref={tip} role="dialog" aria-label={group.name} id={"info-" + group.id} className="gp-tip"
      onKeyDown={e => {
        if (e.key !== "Tab") return;
        const buttons = Array.from(e.currentTarget.querySelectorAll("button:enabled"));
        const index = buttons.indexOf(e.target as HTMLButtonElement);
        e.preventDefault(); e.stopPropagation();
        const next = buttons[index + (e.shiftKey ? -1 : 1)];
        if (next instanceof HTMLElement) next.focus();
        else {
          const trigger = pick();
          if (e.shiftKey) trigger?.focus();
          else if (trigger) focusAdjacent(trigger, false);
        }
      }}>
      <div className="gp-line"><strong>{group.name}</strong><span>{group.accounts.length ? availability : l("empty")}</span></div>
      {!!working.length && <div className="gp-line">{l("idle")}<b>{free}</b></div>}
      {!!limited && <div className="gp-line">{l("limited")}<b>{limited}</b></div>}
      {Number.isFinite(reset) && <div className="gp-line">{l("nextReset")}<ResetTime at={reset}/></div>}
      {origin && <div className="gp-line">{l("group")}<b>{origin}</b></div>}
      {!!working.length && <div className="gp-section">
        <div className="gp-pair"><b>{l("workers")} ({working.length})</b><b>{l("chat")}</b></div>
        {members.filter(a => working.includes(a.id)).map(a => <div key={a.id} className="gp-pair">
          <span>{accountName(a)}</span><span>{snapshot.threads.filter(c => c.provider_account_id === a.id && ["running","awaiting_approval"].includes(c.status)).map(c => {
            const owner = snapshot.limitPolicy?.account_groups?.find(g => g.id === c.account_route?.split("@")[0]);
            return <div key={c.id}>{(c.title || l("chat")).replace(/ · (\d+)$/, " ($1)")}{owner && owner.id !== group.id && <small>{owner.name}</small>}</div>;
          })}</span></div>)}
      </div>}
      {!!members.length && <GroupTable source={group.id} members={members} taskCounts={taskCounts} moves={moves}/>}
      {moves.undo && <div className="gp-undo" role="status">
        <Icon name="check"/><span title={moves.undo.text}>{moves.undo.text}</span>
        <button disabled={moves.saving} onClick={moves.undo.run}>{l("undo")}</button>
      </div>}
    </div>, document.body)}
  </div>;
}

export const newGroup = (strategy: GroupMode = "weekly_balance"): AccountGroup =>
  ({ id: crypto.randomUUID(), name: "", accounts: [], strategy, reserve: "none",
    advanced: false, lend: true, own_first: false, allow_multiple: true, allow_parallel: true });

export function GroupPicker({ snapshot, route, onPick, onManage, onGroups, busy, onNotice, weeklyBudget }: {
  snapshot: Snapshot; route: ChatRoute; busy: boolean; weeklyBudget: boolean;
  onPick(agent: AgentKind, id: string | null, scope?: string): void; onManage(): void;
  onGroups(id?: string): void; onNotice(text: string): void;
}) {
  const [query, search] = useState("");
  const [preview, previewGroup] = useState<string>();
  const leaveTimer = useRef<number | undefined>(undefined);
  const cancelLeave = () => window.clearTimeout(leaveTimer.current);
  useEffect(() => cancelLeave, [preview]);
  const [panel, setPanel] = useState<{ group?: AccountGroup; account?: Account }>();
  const [name, rename] = useState("");
  const [undo, setUndo] = useState<{ before: AccountGroup[]; after: AccountGroup[]; source?: string; text?: string }>();
  const [saving, save] = useState(false);
  const [, tick] = useState(0);
  const groups = snapshot.limitPolicy!.account_groups!;
  const mode = snapshot.limitPolicy?.ungrouped_strategy;
  const list = connectionList(snapshot);
  const ungrouped = list.accounts.filter(a => !groups.some(g => g.accounts.includes(a.id)));
  const busyMap = occupiedAccounts(snapshot);
  const first = Math.min(...snapshot.providerAccounts.flatMap(quotaTimes));
  useEffect(() => {
    if (!Number.isFinite(first)) return;
    const timer = setTimeout(() => tick(v => v + 1), Math.min(2147483647, first - Date.now() + 10));
    return () => clearTimeout(timer);
  }, [first]);
  const match = (s: string) => s.toLowerCase().includes(query.trim().toLowerCase());
  const selected = route.scope?.split("@")[0];
  const update = async (after: AccountGroup[], nextMode?: GroupMode, move?: { source?: string; text?: string }, previous = groups) => {
    if (saving) return;
    save(true);
    try {
      await request({ type: "setAccountGroups", groups: after, previous, mode: nextMode, previousMode: mode });
      setUndo(move ? { before: groups, after, ...move } : undefined);
      setPanel(undefined);
    } catch (e) { onNotice(String(e)); } finally { save(false); }
  };
  const revert = () => { if (undo) void update(undo.before, undefined, undefined, undo.after); };
  const eligible = new Set(snapshot.providerAccounts.filter(a => isAvailable(a) && a.api_access?.rotation !== false).map(a => a.id));
  const counts = new Map(groups.map(g => [g.id, g.accounts.filter(id => eligible.has(id)).length]));
  const moves: GroupMoves = {
    groups, counts, saving, create: name => ({ ...newGroup(mode), name }),
    move: (account, destination) => {
      const source = groups.find(g => g.accounts.includes(account.id))?.id;
      const all = destination && !groups.includes(destination) ? [...groups, destination] : groups;
      void update(moveGroupAccount(all, account.id, destination?.id), undefined,
        { source, text: accountName(account) + " → " + (destination?.name ?? l("ungrouped")) });
    },
  };
  const button = (g?: AccountGroup) => {
    const current = (g ? g.strategy : mode) ?? "weekly_balance";
    const title = [g?.name ?? l("ungrouped"), l("rotate"), l(current)].join(" — ");
    return <MenuItem className="gp-mode" title={title} aria-label={title} disabled={saving}
      onSelect={e => { e.preventDefault(); previewGroup(undefined); setPanel({ group: g }); }}><ModeIcon mode={current}/></MenuItem>;
  };
  const inputKeys = (e: React.KeyboardEvent) => { if (!["Escape","ArrowDown","ArrowUp","Tab"].includes(e.key)) e.stopPropagation(); };
  const back = () => setPanel(undefined);
  const a = panel?.account;
  const g = panel?.group;
  if (panel) return <div className="gp-panel" onKeyDown={e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); back(); } }}>
    <MenuItem onSelect={e => { e.preventDefault(); back(); }}>← {a ? accountName(a) : g?.name ?? l("ungrouped")}</MenuItem>
    <MenuSeparator/>
    {a ? <>
      {groups.map(item => <MenuItem disabled={saving} key={item.id} onSelect={e => {
        e.preventDefault(); moves.move(a, item);
      }}>{item.name}</MenuItem>)}
      <input value={name} onChange={e => rename(e.target.value)} onKeyDown={inputKeys} maxLength={60} placeholder={t("Group name")}/>
      <MenuItem disabled={saving || !name.trim() || groups.some(item => item.name.toLowerCase() === name.trim().toLowerCase())}
        onSelect={e => { e.preventDefault(); moves.move(a, moves.create(name.trim())); }}>
        <Icon name="plus"/>{l("add")}</MenuItem>
    </> : <>
      {groupModes.map(m => <MenuItem key={m} role="menuitemradio" aria-checked={((g ? g.strategy : mode) ?? "weekly_balance") === m}
        disabled={saving} onSelect={e => {
          e.preventDefault(); void update(g ? groups.map(item => item.id === g.id ? { ...item, strategy: m } : item) : groups, g ? undefined : m);
        }}><ModeIcon mode={m}/>{l(m)}</MenuItem>)}
      <MenuSeparator/><MenuItem onSelect={() => onGroups(g?.id)}><Icon name="settings"/>{l("configure")}</MenuItem>
    </>}
  </div>;
  // Both portal layers are React children of the list. Allow time to cross
  // the menu padding without dismissing the table or its move controls.
  return <div className="gp-list" onMouseEnter={cancelLeave} onMouseLeave={() => {
    cancelLeave();
    leaveTimer.current = window.setTimeout(() => previewGroup(undefined), 200);
  }} onPointerMoveCapture={e => {
    // Radix also tries to focus Auto and Configure while crossing the menu.
    if (preview && e.pointerType === "mouse" && (e.target as Element).closest(".gp-list .action-menu-item:not(.gp-pick)")) e.preventDefault();
  }} onFocusCapture={e => {
    if (!e.target.closest(".gp-pick, .gp-tip, .gp-move-menu")) previewGroup(undefined);
  }} onKeyDown={e => {
    if (e.key !== "Tab") return;
    e.preventDefault(); e.stopPropagation();
    focusAdjacent(e.target as HTMLElement, e.shiftKey);
  }}>
    <div className="gp-line"><strong>{l("accounts")} ({list.accounts.length})</strong><MenuItem onSelect={onManage}>{t("Connections")}</MenuItem></div>
    <div className="gp-search"><Icon name="search"/><input placeholder={l("search")} aria-label={l("search")} value={query} onChange={e => { previewGroup(undefined); search(e.target.value); }} onKeyDown={inputKeys}/></div>
    {weeklyBudget && <small>{t("Weekly budget stays with this account")}</small>}

    {!route.locked && !!list.rotating.length && match(t("Auto")) && <MenuItem className={selected === "auto" ? "gp-selected" : ""} role="menuitemradio"
      aria-checked={selected === "auto"} disabled={busy} onSelect={() => onPick(route.agent, null, "auto")}><Icon name="refresh"/><strong>{t("Auto")}</strong></MenuItem>}
    <div className="gp-line"><span>{l("groups")} ({groups.length})</span><MenuItem onSelect={() => onGroups(selected)}><Icon name="settings"/>{l("configure")}</MenuItem></div>
    {groups.filter(item => (!route.locked || route.locked === item.id) && (preview === item.id || match(item.name) ||
      snapshot.providerAccounts.some(row => item.accounts.includes(row.id) && match(accountName(row))))).map(item =>
      <GroupRow key={item.id} group={item} snapshot={snapshot} active={selected === item.id} disabled={busy}
        preview={preview} show={value => previewGroup(id => value ? item.id : id === item.id ? undefined : id)}
        moves={{ ...moves, undo: undo?.source === item.id && undo.text ? { text: undo.text, run: revert } : undefined }}
        select={() => onPick(groupInfo(snapshot, item).next?.agent ?? snapshot.providerAccounts.find(a => item.accounts.includes(a.id))?.agent ?? route.agent, null, item.id)}>
        {button(item)}
      </GroupRow>)}
    {!route.locked && <>
      <MenuSeparator/>
      <div className="gp-row gp-header">{button()}<span>{l("ungrouped")} ({ungrouped.length})</span><Quotas /></div>
      {ungrouped.filter(row => match(accountName(row))).map(row =>
        <div key={row.id} className={"gp-row" + (!selected && row.id === route.account?.id ? " gp-selected" : "")}>
          <MenuItem className="gp-account" role="menuitemradio" aria-checked={!selected && row.id === route.account?.id}
            title={[accountName(row),accountStateLabel(row),...usageText(row.usage)].join("\n")} disabled={busy || !isAvailable(row)}
            onSelect={() => onPick(row.agent, row.id)}>
            <ProviderBadge agent={row.agent}/><span>{accountName(row)}<small>{[planName(row.plan), !isAvailable(row) && accountStateLabel(row), busyMap.get(row.id), row.api_access?.rotation === false && t("Manual")].filter(Boolean).join(" — ")}</small></span><Quotas account={row}/>
          </MenuItem>
          {row.api_access?.rotation !== false && <MenuItem className="gp-mode" aria-label={l("move") + " — " + accountName(row)} title={l("move")}
            disabled={saving} onSelect={e => { e.preventDefault(); previewGroup(undefined); rename(""); setPanel({ account: row }); }}>
            <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M10 16H2V4h6l2 2h8v4M15 10v9M11 14.5h8"/></svg>
          </MenuItem>}
        </div>)}
      {list.text.filter(p => match(p.name)).map(p => <MenuItem key={p.id} disabled={busy}
        onSelect={() => void request({ type: "newModelChat", id: p.id }).catch(e => onNotice(String(e)))}><Icon name="plus"/>{p.name} — {p.model}</MenuItem>)}
    </>}
    {undo && <MenuItem className="gp-undo-outside" disabled={saving} onSelect={e => { e.preventDefault(); revert(); }}>
      ↶ {l("undo")} {undo.text}</MenuItem>}
  </div>;
}
