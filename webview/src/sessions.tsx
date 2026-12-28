import { groupLabel } from "../../src/accountGroups";
import { getLanguage, t } from "../../src/i18n";
import { Fragment, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ComposerDrafts } from "./composerDrafts";
import type { AgentThread, SessionGroup, TaskStatus, WorkbenchSnapshot } from "./types";
import { Icon } from "./icons";
import { ActionMenu, ContextActions, MenuItem, RowActions, type RowAction } from "./controls";
import { sessionBranches, sessionMembership, sessionSections } from "./sessionGroups";
import { post, request } from "./bridge";
import { useSheetAccessibility } from "./dialogs";
import { useStableCallback } from "./stableCallback";
import { resourceState, ResourceState } from "./loading";
import { ChatTokenCount, useChatStatistics } from "./ChatStatistics";
export const statusLabel = (status: TaskStatus) => ({ draft: t("Draft"), queued: t("Queued"), running: t("Working"), running_in_cloud: t("Working in cloud"), awaiting_approval: t("Needs approval"), waiting_for_limit: t("Waiting for a reset"), waiting_for_network: t("Waiting for network"), paused: t("Paused"), review: t("Finished"), done: t("Done"), failed: t("Failed"), cancelled: t("Stopped") })[status];
/** The status of a chat, with what it waits for where that is known. */
export const threadStatusLabel = (thread: AgentThread) =>
  thread.handoff_state === "continued" ? t("Earlier part of this chat")
    : thread.needs_answer || thread.autopilot_waiting ? t("Needs answer")
    : thread.autopilot_due ? t("Autopilot · Continuing")
    : thread.handoff_state === "waiting_for_slot" ? groupLabel("slot")
    : thread.handoff_state === "waiting_for_account_queue" ? groupLabel("queuedAccount")
    : thread.handoff_state === "retrying_after_error" && thread.status === "waiting_for_limit" ? t("Waiting to retry")
    : thread.status === "waiting_for_limit" && thread.handoff_state === "waiting_for_sign_in" ? t("Waiting for a new sign-in")
    : thread.status === "queued" && thread.handoff_state === "retrying_after_error" ? t("Trying again soon")
      : statusLabel(thread.status);
/** Chats that go on by themselves later. */
export const WAITING_STATUSES: ReadonlySet<TaskStatus> = new Set<TaskStatus>(["queued", "waiting_for_limit", "waiting_for_network"]);

const filters = ["All sessions", "Active", "Needs approval", "Drafts", "Finished", "Failed"] as const;
type SessionFilter = typeof filters[number];
type SessionEdit =
  | { kind: "group"; accountGroupId?: string; previous?: string; name: string }
  | { kind: "move"; thread: AgentThread }
  | { kind: "rename"; thread: AgentThread; name: string }
  | { kind: "delete"; thread: AgentThread; parts?: string[] };
const canStopSession = ({ status, autopilot_due }: AgentThread) =>
  autopilot_due || WAITING_STATUSES.has(status) || status === "running" || status === "awaiting_approval";
// An async question can still need a reply after the run has finished.
const activeSession = (thread: AgentThread) => thread.needs_answer || thread.autopilot_waiting || thread.status === "running_in_cloud" || canStopSession(thread);
export type ChatLocation = "local" | "cloud";
export function chatLocation(thread: AgentThread): ChatLocation {
  return thread.modelChat?.location ?? (thread.status === "running_in_cloud" || thread.handoff_state === "cloud_active" ? "cloud" : "local");
}

export function filterSessions(threads: AgentThread[], filter: SessionFilter, drafts: ReadonlySet<string | null>) {
  switch (filter) {
    case "Active": return threads.filter(activeSession);
    case "Needs approval": return threads.filter(t => t.status === "awaiting_approval");
    case "Drafts": return threads.filter(t => drafts.has(t.id) || t.status === "draft");
    case "Finished": return threads.filter(t => !activeSession(t) && (t.status === "review" || t.status === "done"));
    case "Failed": return threads.filter(t => t.status === "failed");
    case "All sessions": return threads;
  }
}

export function searchSessions(threads: AgentThread[], query: string) {
  const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return threads.filter((thread) => terms.every((term) => `${thread.title} ${thread.objective ?? ""}`.toLocaleLowerCase().includes(term)));
}
/** Preserve the current chat as context when only an earlier part matches. */
export function sidebarSessions(threads: AgentThread[], matches: Set<string>, searching: boolean, branches = sessionBranches(threads)) {
  const children = new Map<string, AgentThread[]>();
  const heads = threads.filter(thread => {
    const branch = branches.get(thread.id)!;
    if (branch.head !== thread) return false;
    const earlier = searching || !matches.has(thread.id)
      ? branch.earlier.filter(part => matches.has(part.id)) : branch.earlier;
    if (earlier.length) children.set(thread.id, earlier);
    return matches.has(thread.id) || earlier.length > 0;
  });
  return { heads, children };
}
export function editableChatTitle(thread: AgentThread): string {
  return thread.continued_from ? thread.title.replace(/ · \d+$/, "") : thread.title;
}
function relativeTime(date: string, now: number) {
  const minutes = Math.floor((now - Date.parse(date)) / 60000);
  if (!Number.isFinite(minutes)) return "";
  if (minutes < 1) return t("now");
  if (minutes < 60) return minutes + t("m");
  if (minutes < 1440) return Math.floor(minutes / 60) + t("h");
  return Math.floor(minutes / 1440) + t("d");
}

export type SessionListProps = {
  remoteDrafts?: string[];
  snapshot: WorkbenchSnapshot | null;
  drafts: ComposerDrafts;
  selectedId?: string | null;
  initialFoldedChats?: string[];
  onFoldChats?(ids: string[]): void;
  onSelect(id: string): void;
  onReview?(id: string): void;
  onStatistics?(id: string): void;
  onDelete(id: string, force: boolean, parts?: string[]): void | Promise<void>;
};
export function SessionCollection(props: SessionListProps & { autofocus?: boolean; onClose?(): void; sidebar?: boolean; location?: ChatLocation; loadingCloud?: boolean; onNew?(): void }) {
  const draftIds = useSyncExternalStore(props.drafts.subscribe, props.drafts.threadIds);
  const [query, setQuery] = useState("");
  const [edit, setEdit] = useState<SessionEdit | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busyRef = useRef(false);
  const search = useRef<HTMLInputElement>(null);
  const rows = useRef<(HTMLButtonElement | null)[]>([]);
  const dragged = useRef<string | null>(null);
  const history = props.snapshot?.threads ?? [];
  const showTokens = !!(props.sidebar && props.snapshot?.showChatTokens);
  const { rows: statistics } = useChatStatistics(showTokens ? history : [], true);
  const [filter, setFilter] = useState<SessionFilter>("All sessions");
  const [searchOpen, setSearchOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(new Set<string>());
  const [folded, setFolded] = useState(() => new Set(props.initialFoldedChats));
  const pools = props.snapshot?.limitPolicy?.account_groups ?? [];
  const groups = props.sidebar ? props.snapshot?.sessionGroups ?? [] : [];
  const drafts = new Set([...draftIds, ...(props.remoteDrafts ?? [])]);
  // Keep archived parts with their current chat, even across a cloud handoff.
  const branches = useMemo(() => sessionBranches(history), [history]);
  const scoped = useMemo(() => props.location
    ? history.filter(thread => chatLocation(branches.get(thread.id)!.head) === props.location)
    : history, [history, branches, props.location]);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const filtered = filterSessions(searchSessions(scoped, query), filter, drafts);
  const matches = new Set(filtered.map(thread => thread.id));
  const { heads, children } = props.sidebar
    ? sidebarSessions(scoped, matches, !!query.trim(), branches)
    : { heads: filtered, children: new Map<string, AgentThread[]>() };
  const filtering = !!query.trim() || filter !== "All sessions";
  const membership = sessionMembership(history, groups, branches);
  const forcedOpen = (head: AgentThread) => !!query.trim() || !matches.has(head.id);
  const expanded = (head: AgentThread) => forcedOpen(head) || !folded.has(branches.get(head.id)!.id);
  const setExpanded = (head: AgentThread, open: boolean) => {
    const id = branches.get(head.id)!.id;
    const next = new Set(folded);
    if (open) next.delete(id);
    else next.add(id);
    setFolded(next);
    props.onFoldChats?.([...next]);
  };
  const sections = sessionSections(heads, groups, membership.groupOf, collapsed, filtering)
    .filter(section => section.items.length || !section.name || (!filtering && !groups.find(g => g.name === section.name)?.threadIds.length))
    .map(section => ({
    ...section,
    entries: section.open ? section.items.flatMap((head, position) => {
      const parts = children.get(head.id) ?? [];
      const entries = [{ thread: head, head, position }];
      if (expanded(head)) for (const thread of parts) entries.push({ thread, head, position });
      return entries;
    }) : [],
  }));
  const visible = sections.flatMap(section => section.entries.map(entry => entry.thread));
  const firstMatch = visible.find(item => matches.has(item.id));
  const activeCount = scoped.filter(thread => branches.get(thread.id)?.head === thread && activeSession(thread)).length;
  useEffect(() => {
    setEdit(null); setError(null); dragged.current = null;
  }, [props.location]);
  const toggleSearch = () => { setSearchOpen(!searchOpen); setQuery(""); };
  useEffect(() => { if (searchOpen) search.current?.focus(); }, [searchOpen]);
  const historyState = resourceState(props.snapshot, "threads");
  useEffect(() => { if (props.autofocus) search.current?.focus(); }, [props.autofocus]);
  const run = async (action: () => Promise<unknown>, done?: () => void) => {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError(null);
    try { await action(); done?.(); } catch (error) { setError(error instanceof Error ? error.message : String(error)); }
    finally { busyRef.current = false; setBusy(false); }
  };
  const setOpen = (group: string, open: boolean) => {
    setCollapsed(previous => {
      const next = new Set(previous);
      if (open) next.delete(group);
      else next.add(group);
      return next;
    });
  };
  // Selecting an archive from search or another tab should reveal its row.
  // A manual collapse stays in effect until the selection changes.
  const selectedBranch = props.selectedId && branches.get(props.selectedId);
  const selectedArchive = selectedBranch && selectedBranch.head.id !== props.selectedId ? selectedBranch : undefined;
  const revealArchive = useStableCallback(() => {
    if (!props.sidebar || !selectedArchive) return;
    if (folded.has(selectedArchive.id)) setExpanded(selectedArchive.head, true);
    const group = membership.groupOf(selectedArchive.head.id);
    if (group && collapsed.has(group)) setOpen(group, true);
  });
  useEffect(revealArchive, [props.selectedId, selectedArchive?.id, revealArchive]);
  const saveGroups = (groups: SessionGroup[], done?: () => void) =>
    void run(() => request({ type: "setSessionGroups", groups }), done);
  const changeEdit = (next: SessionEdit | null) => {
    setError(null);
    setEdit(next);
    if (!next) search.current?.focus();
  };
  const saveGroupName = () => {
    if (edit?.kind !== "group" || !edit.name.trim()) return;
    const name = edit.name.trim();
    const previous = edit.previous;
    if (groups.some(group => group.name !== previous && group.name.toLowerCase() === name.toLowerCase())) {
      setError(t("A group with this name already exists."));
      return;
    }
    const next = previous
      ? groups.map(group => group.name === previous ? { ...group, name, accountGroupId: edit.accountGroupId } : group)
      : [...groups, { name, threadIds: [], accountGroupId: edit.accountGroupId }];
    saveGroups(next, () => {
      changeEdit(null);
      setOpen(name, true);
      if (!previous) { setFilter("All sessions"); setQuery(""); }
    });
  };
  const assignGroup = (id: string, name?: string) => {
    saveGroups(membership.assign(id, name), () => {
      if (name) setOpen(name, true);
      changeEdit(null);
    });
  };
  const move = (source: string, target: string) => {
    if (source === target || query.trim()) return;
    if (membership.groupOf(source) !== membership.groupOf(target)) {
      assignGroup(source, membership.groupOf(target));
      return;
    }
    if (source.startsWith("model:") || target.startsWith("model:")) return;
    const orderedIds = history.filter(thread => !thread.modelChat).map((thread) => thread.id);
    const from = orderedIds.indexOf(source), to = orderedIds.indexOf(target);
    if (from < 0 || to < 0) return;
    orderedIds.splice(from, 1); orderedIds.splice(to, 0, source);
    void run(() => request({ type: "reorderThreads", orderedIds }));
  };
  const actions = (thread: AgentThread, index: number, siblings: AgentThread[], earlier: boolean): RowAction[] => {
    const common: RowAction[] = [
      { label: t("Open"), onSelect: () => props.onSelect(thread.id) },
      ...(props.onStatistics ? [{ label: t("Statistics"), icon: <Icon name="statistics" />, onSelect: () => props.onStatistics?.(thread.id) }] : []),
    ];
    if (thread.modelChat?.cloudSession) return common;
    return [
      ...common,
      ...(!thread.modelChat && props.snapshot?.trusted ? [{
        label: t("New chat with context"), icon: <Icon name="chat" />, disabled: busy,
        title: t("Review the summary before sending. Attachments are not copied."),
        onSelect: () => void run(() => request({ type: "newSessionWithContext", threadId: thread.id }), props.onClose),
      }] : []),
      { label: t("Export Chat…"), icon: <Icon name="download" />, disabled: busy || !props.snapshot?.trusted,
        onSelect: () => post({ type: "exportChat", threadId: thread.id }) },
      { label: t("Rename"), icon: <Icon name="edit" />, disabled: busy, onSelect: () => changeEdit({ kind: "rename", thread, name: editableChatTitle(thread) }) },
      ...(props.onReview && !thread.modelChat ? [{ label: t("Changes"), icon: <Icon name="repo" />, onSelect: () => props.onReview?.(thread.id) }] : []),
      ...(canStopSession(thread) ? [{ label: WAITING_STATUSES.has(thread.status) ? t("Stop waiting") : t("Stop run"), icon: <Icon name="stop" />, disabled: busy, onSelect: () => { void run(() => request({ type: "stopThread", threadId: thread.id })); } }] : []),
      ...(!earlier && groups.length ? [{ label: t("Move to group…"), icon: <Icon name="folder" />, disabled: busy, onSelect: () => changeEdit({ kind: "move", thread }) }] : []),
      ...(!earlier && !thread.modelChat ? [
        { label: t("Move up"), separated: true, icon: <Icon name="up" />, disabled: busy || !!query.trim() || index === 0 || !!siblings[index - 1]?.modelChat, onSelect: () => move(thread.id, siblings[index - 1].id) },
        { label: t("Move down"), icon: <Icon name="down" />, disabled: busy || !!query.trim() || index === siblings.length - 1 || !!siblings[index + 1]?.modelChat, onSelect: () => move(thread.id, siblings[index + 1].id) },
      ] : []),
      { label: t("Delete"), separated: true, icon: <Icon name="trash" />, danger: true, disabled: busy, onSelect: () => {
        // Freeze the whole branch at confirmation, including hidden search results.
        const branch = branches.get(thread.id);
        const parts = !thread.modelChat && branch?.head.id === thread.id && branch.earlier.length
          ? [thread.id, ...branch.earlier.map(part => part.id)] : undefined;
        changeEdit({ kind: "delete", thread, parts });
      } },
    ];
  };
  let rowIndex = 0;
  return <div className="session-collection" aria-busy={busy}>
    {props.sidebar && <div className="session-filters">
      <ActionMenu label={t("Filter sessions")} align="start" trigger={
        <button title={t("Filter sessions · {0}", t(filter))} aria-label={t("Filter sessions")} className={filter !== "Active" && filter !== "All sessions" ? "filtered" : ""}>
          <Icon name="filter" /><Icon name="down" />
        </button>
      }>
        {filters.map(option => <MenuItem key={option} role="menuitemradio" aria-checked={filter === option} onSelect={() => setFilter(option)}>
          {t(option)}{filter === option && <Icon name="check" />}
        </MenuItem>)}
      </ActionMenu>
      <button title={t("Show active sessions")} aria-pressed={filter === "Active"} onClick={() => setFilter(filter === "Active" ? "All sessions" : "Active")}>
        <Icon name="bolt" />{t("Active ·")} {activeCount}
      </button>
      <button title={t("Search sessions")} aria-label={t("Search sessions")} aria-expanded={searchOpen} onClick={toggleSearch}><Icon name="search" /></button>
      <button disabled={busy || historyState !== "ready"} onClick={() => changeEdit({ kind: "group", name: "" })}>
        <Icon name="plus" />{t("New group")}
      </button>
    </div>}
    {filter !== "All sessions" && filter !== "Active" && <button className="session-filter-clear" onClick={() => setFilter("All sessions")}>
      {t(filter)} <Icon name="close" />
    </button>}
    {(!props.sidebar || searchOpen) && <div className="session-search"><Icon name="search" />
      <input ref={search} data-initial-focus={props.autofocus || undefined} type="search" aria-label={t("Search conversations")} placeholder={t("Search sessions")}
        value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => {
          if (event.key === "Escape" && searchOpen) toggleSearch();
          if (event.key === "ArrowDown" && firstMatch) { event.preventDefault(); rows.current[visible.indexOf(firstMatch)]?.focus(); }
          if (event.key === "Enter" && firstMatch) props.onSelect(firstMatch.id);
        }} />
      {query && <button className="quiet-icon" aria-label={t("Clear search")} onClick={() => { setQuery(""); search.current?.focus(); }}><Icon name="close" /></button>}
    </div>}
    {edit?.kind === "group" && <form className="group-edit" onSubmit={event => { event.preventDefault(); saveGroupName(); }}>
      <input autoFocus aria-label={t("Group name")} placeholder={t("Group name")} maxLength={80} value={edit.name} disabled={busy}
        onChange={event => changeEdit({ ...edit, name: event.target.value })}
        onKeyDown={event => { if (event.key === "Escape") changeEdit(null); }} />
      {!!pools.length && <select aria-label={groupLabel("group")} value={edit.accountGroupId ?? ""} onChange={e => changeEdit({...edit,accountGroupId:e.target.value || undefined})}>
        <option value="">{groupLabel("unbound")}</option>
        {pools.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
      </select>}
      <button className="quiet-icon" aria-label={t("Save group")} disabled={busy || !edit.name.trim()}><Icon name="check" /></button>
      <button type="button" className="quiet-icon" aria-label={t("Cancel")} disabled={busy} onClick={() => changeEdit(null)}><Icon name="close" /></button>
    </form>}
    {edit?.kind === "move" && <div className="group-edit">
      <select aria-label={t("Move to group")} autoFocus disabled={busy} value={membership.groupOf(edit.thread.id) ?? ""}
        onChange={event => assignGroup(edit.thread.id, event.target.value || undefined)}
        onKeyDown={event => { if (event.key === "Escape") changeEdit(null); }}>
        <option value="">{t("Ungrouped")}</option>
        {groups.map(group => <option key={group.name} value={group.name}>{[group.name, pools.find(g=>g.id===group.accountGroupId)?.name].filter(Boolean).join(" / ")}</option>)}
      </select>
      <button className="quiet-icon" aria-label={t("Cancel")} disabled={busy} onClick={() => changeEdit(null)}><Icon name="close" /></button>
    </div>}
    <div className="sidebar-section-label" role="status">{query.trim() ? t(filtered.length === 1 ? "{0} result" : "{0} results", filtered.length) : t("Chats")}</div>
    <div className="sidebar-sessions" role="list" aria-label={t("Conversations")}>
      {historyState !== "ready" && <ResourceState state={historyState} label={t("chats")} />}
      {historyState === "ready" && !filtered.length && !(props.location === "cloud" && props.loadingCloud && !filtering) && <div className="session-empty">
        <span>{filter === "Active" && !query ? t("No active sessions") : filtering ? t("No matches")
          : props.location === "cloud" ? t("No cloud chats yet") : t("No sessions yet")}</span>
        {props.location === "cloud" && !filtering && <p>{t("Choose New chat to start a text chat with a provider. API chat history stays on this device.")}</p>}
        {!props.sidebar && props.onNew && !query && <button className="new-session-button" onClick={props.onNew}><Icon name="plus" />{t("New chat")}</button>}
      </div>}
      {sections.map(({ name, items, open, entries }) => <Fragment key={name ?? ""}>
        {name && <div role="listitem" className="session-group" onDragOver={event => event.preventDefault()} onDrop={() => {
          if (dragged.current) assignGroup(dragged.current, name);
          dragged.current = null;
        }}>
          <button className="session-group-toggle" aria-expanded={open} disabled={filtering} onClick={() => setOpen(name, !open)}>
            <Icon name="down" /><strong>{name}</strong><span>{items.length}</span>
          </button>
          <ActionMenu label={t("Manage {0}", name)} trigger={<button className="quiet-icon" aria-label={t("Group options for {0}", name)}><Icon name="more" /></button>}>
            <MenuItem disabled={busy} onSelect={() => changeEdit({ kind: "group", previous: name, name, accountGroupId: groups.find(g=>g.name===name)?.accountGroupId })}>{t("Rename group")}{!!pools.length && " / "+groupLabel("group")}</MenuItem>
            <MenuItem disabled={busy} onSelect={() => saveGroups(groups.filter(group => group.name !== name), () => changeEdit(null))}>
              {items.length ? t("Ungroup sessions") : t("Delete group")}
            </MenuItem>
          </ActionMenu>
        </div>}
        {entries.map(({ thread, head, position }) => {
          const index = rowIndex++;
          const earlier = thread !== head;
          const parts = children.get(head.id);
          const canToggle = !!parts && !forcedOpen(head);
          const isOpen = expanded(head);
          const menu = actions(thread, position, items, earlier);
          const selected = props.selectedId === thread.id;
          const showQuestion = props.sidebar && (thread.needs_answer || thread.autopilot_waiting);
          const partClass = earlier ? " earlier-part" + (parts?.at(-1) === thread ? " last-part" : "") : parts ? " chat-head" : "";
          const count = parts?.length ?? 0;
          const historyLabel = t("Earlier parts of {1} ({0})", count, head.title);
          const label = canToggle ? `${isOpen ? t("Collapse") : t("Expand")} ${historyLabel}` : historyLabel;
          // Keep the service's part number visible even if the title is truncated.
          const suffix = props.sidebar && thread.continued_from && / · \d+$/.exec(thread.title);
          return <ContextActions actions={menu} key={thread.id}>
            <div role="listitem" className={`session-row${selected ? " selected" : ""}${name ? " grouped" : ""}${partClass}`} draggable={!earlier && !thread.modelChat?.cloudSession && !query.trim() && !busy}
              onDragStart={() => { dragged.current = head.id; }} onDragEnd={() => { dragged.current = null; }}
              onDragOver={event => event.preventDefault()} onDrop={() => { if (dragged.current) move(dragged.current, head.id); dragged.current = null; }}>
              {!earlier && parts && <button className="chat-fold" aria-expanded={isOpen} disabled={!canToggle}
                aria-label={label} title={label} onClick={() => setExpanded(head, !isOpen)}>
                <Icon name="down" />
              </button>}
              <button ref={element => { rows.current[index] = element; }} className="session-select" aria-current={selected ? "page" : undefined}
                title={`${thread.title}, ${threadStatusLabel(thread)}, ${new Date(thread.updated_at).toLocaleDateString(getLanguage())}`}
                onClick={() => props.onSelect(thread.id)} onKeyDown={event => {
                  if (parts && event.key === "ArrowLeft") {
                    event.preventDefault();
                    if (earlier) rows.current[visible.indexOf(head)]?.focus();
                    else if (canToggle && isOpen) setExpanded(head, false);
                    return;
                  }
                  if (parts && !earlier && event.key === "ArrowRight") {
                    event.preventDefault();
                    if (isOpen) rows.current[index + 1]?.focus();
                    else setExpanded(head, true);
                    return;
                  }
                  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
                  event.preventDefault();
                  const next = index + (event.key === "ArrowDown" ? 1 : -1);
                  if (next < 0) search.current?.focus();
                  else rows.current[Math.min(next, visible.length - 1)]?.focus();
                }}>
                <span className={"session-status " + thread.status} aria-hidden={showQuestion} aria-label={threadStatusLabel(thread)} />
                {earlier && <span className="runtime-sr">{t("Earlier part of")} {head.title}</span>}
                <span className="session-copy">
                  {suffix ? <strong className="part-title"><span>{thread.title.slice(0, suffix.index)}</span>{suffix[0]}</strong>
                    : <strong>{thread.title || t("Untitled chat")}</strong>}
                  {thread.modelChat && <small>{thread.modelChat.name} · {thread.modelChat.cloudSession ? t("Cloud") : thread.model}</small>}
                  {!props.sidebar && (activeSession(thread) || thread.status === "failed") && <small>{threadStatusLabel(thread)}</small>}
                </span>
                {showTokens && <ChatTokenCount rows={statistics} thread={thread}
                  earlier={!earlier && !isOpen ? branches.get(thread.id)?.earlier : undefined} />}
                {showQuestion && <span className="session-question" role="img" aria-label={t("Needs answer")} title={t("Needs answer")}>?</span>}
                {props.sidebar && <time dateTime={thread.updated_at}>{relativeTime(thread.updated_at, now)}</time>}
              </button>
              <ActionMenu label={t("Actions for {0}", thread.title)} trigger={<button className="session-remove quiet-icon" title={t("Options for {0}", thread.title)} aria-label={t("Options for {0}", thread.title)}><Icon name="more" /></button>}>
                <RowActions actions={menu} />
              </ActionMenu>
            </div>
          </ContextActions>;
        })}
      </Fragment>)}
    </div>
    {edit?.kind === "rename" && <form className="session-edit" onSubmit={event => {
      event.preventDefault();
      if (edit.name.trim()) void run(
        () => request({ type: "renameThread", threadId: edit.thread.id, title: edit.name.trim() }),
        () => changeEdit(null),
      );
    }}>
      <label>{branches.get(edit.thread.id)?.earlier.length ? t("Rename all parts of this chat") : t("Rename conversation")}
        <input autoFocus aria-label={t("Conversation name")} maxLength={200} value={edit.name} disabled={busy}
          onKeyDown={event => { if (event.key === "Escape") changeEdit(null); }}
          onChange={event => changeEdit({ ...edit, name: event.target.value })} />
      </label>
      <div>
        <button className="secondary-btn" type="button" disabled={busy} onClick={() => changeEdit(null)}>{t("Cancel")}</button>
        <button className="primary-btn" disabled={busy || !edit.name.trim()}>{t("Save name")}</button>
      </div>
    </form>}
    {edit?.kind === "delete" && <div className="session-edit" role="alertdialog" aria-label={t("Delete conversation")}>
      <strong>{t("Delete “")}{edit.thread.title}”?</strong>
      {edit.parts && <p><strong>{t("Entire chat chain")} ({edit.parts.length})</strong></p>}
      <p>{edit.thread.modelChat ? t("This deletes the local copy of this chat.")
        : !edit.parts && edit.thread.handoff_state === "continued" ? t("Only this part")
        : t("This removes conversation history and its managed worktrees.")}</p>
      <div>
        <button className="secondary-btn" disabled={busy} onClick={() => changeEdit(null)}>{t("Cancel")}</button>
        <button className="primary-btn danger" disabled={busy}
          onClick={() => void run(async () => props.onDelete(edit.thread.id, true, edit.parts), () => changeEdit(null))}>
          {busy ? t("Deleting…") : edit.parts ? t("Delete all parts") : t("Delete conversation")}
        </button>
      </div>
    </div>}
    {error && <p className="inline-error" role="alert">{error}</p>}
  </div>;
}
export function NewSessionButton({ drafts, className, onNew }: { drafts: ComposerDrafts; className: string; onNew(): void }) {
  const hasDraft = useSyncExternalStore(drafts.subscribe, () => drafts.threadIds().has(null));
  return <button type="button" className={className} onClick={onNew}>
    <Icon name="plus" />{t("New conversation")}
    {hasDraft && <span className="session-draft">{t("Draft")}</span>}
  </button>;
}

export function SessionHistory(props: SessionListProps & { onClose(): void; onNew(): void }) {
  useSheetAccessibility(true);
  return <div className="sheet-backdrop" onClick={props.onClose}>
    <section className="sheet session-history-sheet" role="dialog" aria-modal="true" aria-label={t("Conversations")} onClick={(event) => event.stopPropagation()}>
      <header><strong>{t("Conversations")}</strong><button className="icon-btn" title={t("Close")} aria-label={t("Close")} onClick={props.onClose}><Icon name="close" /></button></header>
      <SessionCollection {...props} autofocus />
      <footer><NewSessionButton className="secondary-btn" onNew={props.onNew} drafts={props.drafts} /></footer>
    </section>
  </div>;
}
