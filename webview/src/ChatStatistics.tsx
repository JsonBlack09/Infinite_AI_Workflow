import { useEffect, useMemo, useState, type ComponentProps } from "react";
import { getLanguage, t } from "../../src/i18n";
import { summarize, tokenCount, type ChatStatistics } from "../../src/chatStatistics";
import { sessionBranches } from "./sessionGroups";
import { accountName } from "./accounts";
import { request } from "./bridge";
import { ActionMenu, MenuItem, MenuSeparator } from "./controls";
import { useSheetAccessibility } from "./dialogs";
import { Icon } from "./icons";
import type { AgentThread, WorkbenchSnapshot } from "./types";
import "./chatStatistics.css";

type Rows = Map<string, ChatStatistics>;
const active = (thread: AgentThread) => thread.status === "running" || thread.status === "awaiting_approval";

// Only read the ledger for the requested chats. Transcript deltas frequently
// replace the snapshot, even when no session has started or ended.
export function useChatStatistics(threads: AgentThread[], tokensOnly: boolean) {
  const [values, setValues] = useState<Rows>(new Map());
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const key = JSON.stringify(threads.filter(thread => !thread.modelChat).map(thread =>
    [thread.id, thread.status, active(thread) ? null : thread.updated_at]));
  useEffect(() => {
    const targets: [string, string][] = JSON.parse(key);
    const ids = targets.map(([id]) => id);
    const live = targets.filter(([,status]) => status === "running" || status === "awaiting_approval").map(([id]) => id);
    let stopped = false;
    let timer: number | undefined;
    setFailed(false);
    const load = async (initial: boolean) => {
      try {
        const requested = initial ? ids : live;
        const result = await request<ChatStatistics[]>({ type: "chatStatistics", ids: requested, tokensOnly });
        if (stopped) return;
        if (result.length !== requested.length) { setFailed(true); return; }
        setValues(previous => {
          const next = initial ? new Map<string, ChatStatistics>() : new Map(previous);
          for (const row of result) next.set(row.id, row);
          return next;
        });
        if (live.length) timer = window.setTimeout(() => void load(false), 5000);
      } catch {
        if (!stopped) setFailed(true);
      }
    };
    if (ids.length) void load(true);
    else setValues(new Map());
    return () => { stopped = true; window.clearTimeout(timer); };
  }, [key, tokensOnly, attempt]);
  const rows = useMemo(() => {
    const result = new Map(values);
    for (const thread of threads) {
      if (thread.modelChat?.statistics) result.set(thread.id, thread.modelChat.statistics);
    }
    return result;
  }, [values, threads]);
  return { rows, failed, retry: () => retry(n => n + 1) };
}

const format = (n: number | null) => n === null ? "—" : n.toLocaleString(getLanguage());
const shortNumbers = new Map<string, Intl.NumberFormat>();
function tokens(row?: ChatStatistics, compact = false) {
  const n = tokenCount(row);
  if (n === null) return "—";
  const locale = getLanguage();
  if (!shortNumbers.has(locale)) shortNumbers.set(locale,
    new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 }));
  return (row?.partial ? "≥ " : "") + (compact ? shortNumbers.get(locale)!.format(n) : format(n));
}

function clock(row: ChatStatistics) {
  if (row.active_ms === null) return "—";
  const seconds = Math.round(row.active_ms / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const time = [hours ? t("{0}h", hours) : "", minutes ? t("{0}m", minutes) : "",
    seconds % 60 || !seconds ? t("{0}s", seconds % 60) : ""];
  return (row.estimated_time ? "≈ " : "") + time.filter(Boolean).join(" ");
}

export function ChatTokenCount({ rows, thread, earlier }: { rows: Rows; thread: AgentThread; earlier?: AgentThread[] }) {
  const parts = [thread, ...(earlier ?? [])];
  const data = parts.flatMap(item => rows.get(item.id) ?? []);
  const row = data.length === parts.length ? summarize(data) : undefined;
  const label = (parts.length > 1 ? t("Entire chat chain") : thread.title) + " · " + t("Tokens") + " " + tokens(row);
  return <span className="chat-token-count" title={label} aria-label={label}>
    {tokenCount(row) !== null && <Icon name="tokens" />}{tokens(row, true)}
  </span>;
}

function Metric({icon, label, value}: {icon?: ComponentProps<typeof Icon>["name"]; label: string; value: string}) {
  return <div className="stat-metric">{icon && <Icon name={icon} />}<span>{label}</span><b>{value}</b></div>;
}

export function ChatStatisticsDialog({snapshot, id, status, onClose}: {
  snapshot: WorkbenchSnapshot; id: string; status(thread: AgentThread): string; onClose(): void;
}) {
  const [selected, select] = useState<string | null>(id);
  const [saving, setSaving] = useState(false);
  const branch = useMemo(() => sessionBranches(snapshot.threads).get(id), [snapshot.threads, id]);
  const chats = useMemo(() => branch ? [branch.head, ...branch.earlier] : [], [branch]);
  const { rows, failed, retry } = useChatStatistics(chats, false);
  useSheetAccessibility(true);
  useEffect(() => { if (!branch) onClose(); }, [branch, onClose]);
  if (!branch) return null;
  const chain = chats.length > 1 && selected === null;
  const current = chats.find(chat => chat.id === selected) ?? chats.find(chat => chat.id === id)!;
  const entries = chats.flatMap(chat => rows.get(chat.id) ?? []);
  const total = entries.length === chats.length ? summarize(entries) : undefined;
  const data = chain ? total : rows.get(current.id);
  const count = tokenCount(data);
  const accountId = (chat: AgentThread) => chat.provider_account_id ?? chat.pinned_account_id;
  const account = (chat: AgentThread) => {
    const found = snapshot.providerAccounts.find(a => a.id === accountId(chat));
    return found ? accountName(found) : chat.modelChat?.name || "—";
  };
  const names = chats.map(chat => chat.title || t("Untitled chat"));
  const duplicate = (i: number) => names.indexOf(names[i]) !== names.lastIndexOf(names[i]);
  const subtitle = (i: number) => (duplicate(i) ? t("Part") + " " + (chats.length - i) + " · " : "") + account(chats[i]);
  const title = (i: number, full = false) => <span className="stat-title">
    <strong>{i < 0 ? t("Entire chat chain") : names[i]}</strong>
    {i >= 0 && (full || duplicate(i)) && <small>{subtitle(i)}</small>}
  </span>;
  const option = (chat: AgentThread | null, i: number) => {
    const chosen = chat ? !chain && chat.id === current.id : chain;
    return <MenuItem key={chat?.id ?? "all"} role="menuitemradio" aria-checked={chosen}
      onSelect={() => select(chat?.id ?? null)} textValue={i < 0 ? t("Entire chat chain") : names[i]}>
      <Icon name={chosen ? "check" : chat ? "chat" : "repo"} />{title(i,true)}
      <b>{tokens(chat ? rows.get(chat.id) : total)}</b>
    </MenuItem>;
  };
  const switches = chats.filter(chat => {
    const previous = chats.find(item => item.id === chat.continued_from);
    return previous && accountId(previous) && accountId(chat) && accountId(previous) !== accountId(chat);
  }).length;
  const max = Math.max(1, ...entries.map(row => tokenCount(row) ?? 0));
  const toggle = async () => {
    setSaving(true);
    try { await request({type: "setShowChatTokens", enabled: !snapshot.showChatTokens}); }
    catch { /* The host reports the failed settings update. */ }
    finally { setSaving(false); }
  };
  return <div className="sheet-backdrop stat-backdrop" onClick={onClose}>
    <section className="sheet stat-sheet" role="dialog" aria-modal="true" aria-label={t("Chat statistics")} onClick={e => e.stopPropagation()}>
      <header><Icon name="statistics" /><strong>{t("Chat statistics")}</strong>
        <button className="icon-btn" title={t("Close")} aria-label={t("Close")} onClick={onClose}><Icon name="close"/></button>
      </header>
      <div className="stat-content">
        {chats.length < 2 ? <div className="stat-single">{title(0)}</div> :
          <ActionMenu label={t("Chats")} align="start" className="stat-picker" trigger={
            <button type="button" className="stat-trigger"><Icon name={chain ? "repo" : "chat"} />
              {title(chain ? -1 : chats.indexOf(current))}<Icon name="caret"/></button>}>
            {option(null,-1)}<MenuSeparator />
            <div className="stat-labels"><span>{t("Chats")}</span><span>{t("Tokens")}</span></div>
            {chats.map(option)}
          </ActionMenu>}
        {failed && <button className="secondary-btn" onClick={retry}>{t("Retry")}</button>}
        {!data && !failed && <div role="status">{t("Loading")}</div>}
        {data && <>
          <div className="stat-total">{t("Tokens")} <strong>{tokens(data)}</strong></div>
          <div className="stat-bar" aria-hidden="true">{!!count && <>
            <i style={{flex:data.input ?? 0}}/><i style={{flex:data.output ?? 0}}/></>}</div>
          <div className="stat-keys"><span>{t("Input")} <b>{format(data.input)}</b></span><span>{t("Output")} <b>{format(data.output)}</b></span></div>
          {(count === null || data.partial) && <small className="stat-note">{count === null ? t("No token data") : t("Partial data")}</small>}
          <div className="stat-list">
            <Metric icon="clock" label={t("Agent time")} value={clock(data)}/>
            <Metric icon="chat" label={t("Your messages")} value={format(data.messages)}/>
            <Metric icon="terminal" label={t("Tool calls")} value={format(data.tools)}/>
            {chain ? <Metric icon="refresh" label={t("Account switches")} value={format(switches)}/>
              : <Metric icon="file" label={t("Files changed")} value={format(data.files)}/>}
          </div>
          {chain ? <>
            <strong>{t("Tokens by chat")}</strong>
            {chats.map((chat,i) => {
              const row = rows.get(chat.id);
              return <button type="button" className="stat-usage" key={chat.id} onClick={() => select(chat.id)}>
                {title(i)}<b>{tokens(row)}</b>
                <span className="stat-track"><i style={{width: ((tokenCount(row) ?? 0) / max * 100)+"%"}} /></span>
              </button>;
            })}
          </> : <>
            <strong>{t("Connection")}</strong>
            <Metric label={t("Account")} value={account(current)} />
            <Metric label={t("Model")} value={data.model || current.model || "—"}/>
            <Metric label={t("Status")} value={status(current)}/>
          </>}
        </>}
      </div>
      <footer><button role="switch" aria-checked={!!snapshot.showChatTokens} disabled={saving} onClick={() => void toggle()}>
        {t("Show tokens in the chat list")}<span /></button></footer>
    </section>
  </div>;
}
