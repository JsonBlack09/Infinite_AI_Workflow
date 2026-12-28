import * as Popover from "@radix-ui/react-popover";
import { useState } from "react";
import { groupLabel as l, type AccountGroup } from "../../src/accountGroups";
import { getLanguage, t } from "../../src/i18n";
import { accountName, planName, ProviderBadge } from "./accounts";
import { Icon } from "./icons";
import type { ProviderAccountStatus as Account } from "./types";
import { usageText, usageWindows } from "./usageData";

export function quotaTimes(a: Account) {
  return [Date.parse(a.reset_at ?? ""), ...usageWindows(a.usage).map(w => w.reset?.getTime() ?? 0)].filter(n => n > Date.now());
}

export function ResetTime({ at }: { at?: number }) {
  if (!at || !Number.isFinite(at)) return <>—</>;
  const date = new Date(at);
  const day = date.toLocaleDateString(getLanguage(), { weekday: "short" });
  return <time dateTime={date.toISOString()} title={date.toLocaleString()}>
    <span>{day}</span> {date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
  </time>;
}

function percentages(account?: Account) {
  const windows = usageWindows(account?.usage);
  return [300, 10080].map(minutes => {
    const w = windows.find(w => (account?.usage?.[w.key]?.minutes ?? (w.key === "weekly" ? 10080 : 300)) === minutes);
    return w ? Math.round(w.remaining) : undefined;
  });
}

function Percent({ value }: { value?: number }) {
  return <span className={"gp-percent" + (value !== undefined && value <= 10 ? " low" : "")}>
    {value === undefined ? "—" : value + "%"}</span>;
}

export function Quotas({ account }: { account?: Account }) {
  return <>{percentages(account).map((value, i) => account ? <Percent key={i} value={value}/> :
    <span key={i} className="gp-percent">{l(i ? "week" : "hours")}</span>)}</>;
}

export interface GroupMoves {
  saving: boolean;
  groups: AccountGroup[];
  counts: Map<string, number>;
  move(account: Account, destination?: AccountGroup): void;
  create(name: string): AccountGroup;
  undo?: { text: string; run(): void };
}

function MoveAccount({ account, source, moves }: { account: Account; source: string; moves: GroupMoves }) {
  const [open, setOpen] = useState(false);
  const [padding, setPadding] = useState({ top: 7, bottom: 7, left: 7, right: 7 });
  const [creating, setCreating] = useState(false);
  const [name, rename] = useState("");
  const address = accountName(account);
  const label = l("move") + " — " + address;
  const valid = name.trim() && !moves.groups.some(g => g.name.toLowerCase() === name.trim().toLowerCase());
  function choose(destination?: AccountGroup) {
    setOpen(false);
    moves.move(account, destination);
  }
  return <Popover.Root open={open} onOpenChange={value => { setOpen(value); setCreating(false); rename(""); }}>
    <Popover.Trigger className="gp-folder" title={label} aria-label={label} disabled={moves.saving}
      onClick={event => {
        // Keep the destination list on the table's side of the account menu.
        const panel = event.currentTarget.closest<HTMLElement>(".gp-tip")!;
        const box = panel.getBoundingClientRect();
        const side = panel.dataset.side;
        setPadding({
          top: side === "bottom" ? box.top + 4 : 7, bottom: side === "top" ? innerHeight - box.bottom + 4 : 7,
          left: side === "right" ? box.left + 4 : 7, right: side === "left" ? innerWidth - box.right + 4 : 7,
        });
      }}>
      <svg viewBox="0 0 18 18" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.4"
        strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
        <path d="M8 14H2V3h5l2 2h7v3"/><path className="gp-folder-end" d="M16 8v6H8"/>
        <path className="gp-folder-arrow" d="M9 12h8m-3-3 3 3-3 3"/>
      </svg>
    </Popover.Trigger>
    <Popover.Portal>
      <Popover.Content className="gp-move-menu" align="start" sideOffset={3} collisionPadding={padding}
        aria-label={label} onKeyDown={event => {
          event.stopPropagation();
          if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
          event.preventDefault();
          const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("button:enabled,input"));
          const i = items.indexOf(event.target as HTMLElement);
          items[(i + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
        }}>
        <strong>{creating ? l("create") : l("move")}</strong>
        <div className="gp-address">{address}</div>
        {creating ? <form onSubmit={event => {
          event.preventDefault();
          if (valid && !moves.saving) choose(moves.create(name.trim()));
        }}>
          <input autoFocus aria-label={t("Group name")} placeholder={t("Group name")} maxLength={60}
            value={name} onChange={event => rename(event.target.value)}/>
          <button type="submit" disabled={!valid || moves.saving}><Icon name="plus"/>{l("create")}</button>
        </form> : <>
          {moves.groups.filter(g => g.id !== source).map(g =>
            <button key={g.id} onClick={() => choose(g)} disabled={moves.saving}>
              <Icon name="folder"/><span>{g.name}</span><span>{moves.counts.get(g.id) ?? 0}/{g.accounts.length}</span>
            </button>)}
          <div className="action-menu-separator"/>
          <button onClick={() => choose()} disabled={moves.saving}><Icon name="folder"/>{l("ungrouped")}</button>
          <button onClick={() => setCreating(true)} disabled={moves.saving}><Icon name="plus"/>{l("create")}…</button>
        </>}
      </Popover.Content>
    </Popover.Portal>
  </Popover.Root>;
}

const columns = ["account", "plan", "hours", "week", "resetColumn"] as const;
type Column = typeof columns[number];

export function GroupTable({ source, members, taskCounts, moves }: {
  source: string; members: Account[]; taskCounts: ReadonlyMap<string, number>; moves: GroupMoves;
}) {
  const [sort, setSort] = useState<{ by: Column; descending: boolean }>({ by: "resetColumn", descending: false });
  // Sort a projection only. Unknown values stay at the end in either direction.
  const rows = members.map(member => {
    const [hours, week] = percentages(member);
    const reset = Math.min(...quotaTimes(member));
    return { member, account: accountName(member), tasks: taskCounts.get(member.id), plan: planName(member.plan), hours, week,
      resetColumn: Number.isFinite(reset) ? reset : undefined };
  });
  rows.sort((a, b) => {
    const x = a[sort.by], y = b[sort.by];
    if (x == null || y == null) return Number(x == null) - Number(y == null);
    const comparison = typeof x === "number" ? x - Number(y)
      : x.localeCompare(String(y), undefined, { numeric: true, sensitivity: "base" });
    return sort.descending ? -comparison : comparison;
  });
  const digits = rows.reduce((max, row) => Math.max(max, row.tasks?.toString().length ?? 0), 0);
  return <div className="gp-section gp-members">
    <table aria-label={l("accounts")} className={digits ? "gp-with-tasks" : undefined}>
      <thead><tr className="gp-table">{columns.map(by => {
        const active = by === sort.by;
        return <th key={by} scope="col" colSpan={by === "account" && digits ? 2 : 1}
          aria-sort={active ? sort.descending ? "descending" : "ascending" : undefined}>
          <button onClick={() => setSort({ by, descending: active && !sort.descending })}>
            {l(by)}{active && <svg width="12" height="14" viewBox="0 0 12 14" stroke="currentColor" fill="none" aria-hidden="true">
              <path d={sort.descending ? "M6 2v10m-4-4 4 4 4-4" : "M6 12V2M2 6l4-4 4 4"}/>
            </svg>}
          </button>
        </th>;
      })}</tr></thead>
      <tbody>{rows.map(row =>
        <tr key={row.member.id} className="gp-table">
          <td><div className="gp-identity">
            <MoveAccount account={row.member} source={source} moves={moves}/>
            <ProviderBadge agent={row.member.agent}/>
            <span title={[row.account, ...usageText(row.member.usage)].join("\n")}>{row.account}</span>
          </div></td>
          {!!digits && <td className="gp-task-cell">
            {row.tasks && <span className="gp-tasks" role="img" title={l("tasks") + " " + row.tasks}
              aria-label={l("tasks") + " " + row.tasks}>
              <svg width="8" height="10" viewBox="0 0 8 10" aria-hidden="true">
                <path fill="currentColor" d="M0 .6 8 5 0 9.4Z"/>
              </svg>
              <span style={{minWidth: digits + "ch"}}>{row.tasks}</span>
            </span>}
          </td>}
          <td className="gp-plan" title={row.plan ?? undefined}>{row.plan ?? "—"}</td>
          <td><Percent value={row.hours}/></td><td><Percent value={row.week}/></td>
          <td><ResetTime at={row.resetColumn}/></td>
        </tr>)}</tbody>
    </table>
  </div>;
}
