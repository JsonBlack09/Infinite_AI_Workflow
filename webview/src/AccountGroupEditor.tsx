import { useState } from "react";
import { groupLabel as l, groupModes, groupRules, moveGroupAccount, removeGroup, type AccountGroup } from "../../src/accountGroups";
import { t } from "../../src/i18n";
import { request } from "./bridge";
import { accountName, accountStateLabel, ProviderBadge, useLimitsCheck } from "./accounts";
import { groupInfo, ModeIcon, newGroup } from "./GroupPicker";
import { Quotas } from "./GroupTable";
import { occupiedAccounts, isAvailable } from "./connections";
import { Icon } from "./icons";
import type { WorkbenchSnapshot } from "./types";

function sourceState(snapshot: WorkbenchSnapshot, group: AccountGroup) {
  const rules = groupRules(group);
  if (!rules.lend) return l("closed");
  if (!group.accounts.length) return l("empty");
  if (group.strategy === "off") return l("disabled");
  const { free, limited, available } = groupInfo(snapshot, group);
  if (free) return [l("idle"), free, l("of"), group.accounts.length].join(" ");
  if (limited === group.accounts.length) return l("noQuota");
  if (!available) return l("unavailable");
  return !rules.multiple ? l("full") : l(rules.parallel ? "busyParallel" : "busyQueue");
}

function LimitHelp({ group }: { group: AccountGroup }) {
  const [open, show] = useState<"hover" | "pinned">();
  const help = {
    none: l("waitHelp"), free: l(group.reserve_account_id ? "pinHelp" : "freeHelp"),
    other: l(group.reserve_group_id ? "otherHelp" : "allHelp"), shared: l("sharedHelp"),
  }[group.reserve];
  const preview = () => show(value => value ?? "hover");
  const hide = () => show(value => value === "hover" ? undefined : value);
  return <span className="gp-help" onMouseEnter={preview} onMouseLeave={hide}>
    <button type="button" aria-label={l("strategy")} aria-expanded={!!open} aria-describedby={open ? "gp-help" : undefined}
      onFocus={preview} onBlur={hide} onKeyDown={e => {
        if (e.key === "Escape" && open) { e.preventDefault(); e.stopPropagation(); show(undefined); }
      }} onClick={() => show(open === "pinned" ? undefined : "pinned")}>?</button>
    {open && <span role="tooltip" id="gp-help">{help}</span>}
  </span>;
}

export function AccountGroupEditor({ snapshot, initial }: { snapshot: WorkbenchSnapshot; initial?: string }) {
  useLimitsCheck(true);
  const saved = snapshot.limitPolicy?.account_groups ?? [];
  const [edit, setEdit] = useState<{ before: AccountGroup[]; after: AccountGroup[] }>();
  const groups = edit?.after ?? saved;
  const [current, select] = useState(initial);
  const group = groups.find(g => g.id === current) ?? groups[0];
  const [members, setMembers] = useState(false);
  const [renaming, rename] = useState(false);
  const [query, search] = useState("");
  const chooseGroup = (id: string) => {
    select(id); setConfirm(false); more(""); rename(false); search("");
  };
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [menu, more] = useState("");
  const change = (after: AccountGroup[]) => {
    setEdit({ before: edit?.before ?? saved, after });
    setConfirm(false); setError(""); more("");
  };
  const patch = (data: Partial<AccountGroup>) => change(groups.map(g => g === group ? { ...g, ...data } : g));
  const persist = async (deleting = false) => {
    const previous = edit?.before ?? saved;
    const removal = deleting ? removeGroup(previous, groups, group.id) : undefined;
    setPending(true);
    try {
      if (!removal || removal.persist) {
        await request({ type: "setAccountGroups", previous,
          groups: removal?.saved ?? groups.map(g => ({ ...g, name: g.name.trim() })) });
      }
      setEdit(removal?.edit); setConfirm(false); setError(""); more("");
      if (removal) { select(undefined); rename(false); search(""); }
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setPending(false); }
  };
  const occupied = occupiedAccounts(snapshot);
  const ungrouped = snapshot.providerAccounts.filter(a => a.enabled && a.api_access?.rotation !== false && !groups.some(g => g.accounts.includes(a.id)));
  const others = groups.filter(g => g !== group);
  const sources = others.filter(g => groupRules(g).lend);
  const rules = group && groupRules(group);
  const invalid = groups.some(g => !g.name.trim() || groups.some(other => other !== g && other.name.trim().toLowerCase() === g.name.trim().toLowerCase()));
  const preview = { ...snapshot, limitPolicy: { ...snapshot.limitPolicy!, account_groups: groups } };
  const info = group && groupInfo(preview, group);
  const useFree = group?.reserve === "free";
  const options = useFree ? ungrouped.map(a => ({ id: a.id, name: accountName(a), disabled: false }))
    : others.map(g => ({ id: g.id, name: g.name + " — " + sourceState(preview, g), disabled: !groupRules(g).lend }));
  const sourceId = useFree ? group?.reserve_account_id : group?.reserve_group_id;
  const missing = sourceId && !options.some(o => o.id === sourceId);
  const source = sources.find(g => g.id === sourceId);
  const pinned = ungrouped.find(a => a.id === sourceId);
  const note = missing || (!useFree && sourceId && !source) ? l("lost")
    : useFree ? !ungrouped.length ? l("noFree") : pinned ? !isAvailable(pinned) ? accountStateLabel(pinned)
      : occupied.has(pinned.id) ? l("working") : "" : snapshot.limitPolicy?.ungrouped_strategy === "off" ? l("disabled") : ""
    : !sources.length ? l("noOther") : !source && sources.every(g => g.strategy === "off") ? l("disabled") : "";
  const move = (account: string, dest?: string) => change(moveGroupAccount(groups, account, dest));
  function shift(index: number, step: number) {
    const accounts = [...group.accounts];
    accounts.splice(index + step, 0, ...accounts.splice(index, 1));
    patch({ accounts });
  }
  return <fieldset disabled={pending} className="gp-editor">
    <aside><b>{l("groups")} ({groups.length})</b>
      {!!groups.length && <select className="gp-compact" aria-label={l("groups")} value={group.id} onChange={e => chooseGroup(e.target.value)}>
        {groups.map(g => <option key={g.id} value={g.id}>{g.name || l("add")} ({g.accounts.length})</option>)}
      </select>}
      {groups.map(g => <button key={g.id} aria-pressed={g === group} onClick={() => chooseGroup(g.id)}>
        <Icon name="folder"/><span><b>{g.name || l("add")}</b><small>{l(g.strategy ?? "weekly_balance")}</small></span>{g.accounts.length}</button>)}
      <button disabled={invalid} onClick={() => {
        const created = newGroup(snapshot.limitPolicy?.ungrouped_strategy);
        change([...groups, created]); chooseGroup(created.id); rename(true); setMembers(false);
      }}><Icon name="plus"/>{l("add")}</button>
    </aside>
    {group && info ? <div className="gp-detail">
      <div className="gp-line">
        {renaming ? <input autoFocus onBlur={() => group.name.trim() && rename(false)} onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }} aria-label={t("Group name")} placeholder={t("Group name")} maxLength={60} value={group.name}
          onChange={e => patch({ name: e.target.value })}/> : <>
          <strong className="gp-name">{group.name}</strong>
          <button title={l("rename")} aria-label={l("rename")} onClick={() => rename(true)}><Icon name="edit"/></button></>}
        <button title={t("Delete")} aria-label={t("Delete")} onClick={() => setConfirm(true)}><Icon name="trash"/></button>
      </div>
      {confirm && <div className="gp-line"><button className="danger-text" onClick={() => void persist(true)}>{l("confirm")}</button>
        <button onClick={() => setConfirm(false)}>{t("Cancel")}</button></div>}
      <div className="gp-metrics">{group.accounts.length ? <>
        <span>{l("availableCount")} <b>{info.available}/{group.accounts.length}</b></span>
        <span>{l("working")} <b>{info.working.length}</b></span>
        <span>{l("idle")} <b>{info.free}</b></span>
      </> : l("empty")}</div>
      <div className="gp-tabs">
        <button aria-pressed={!members} onClick={() => setMembers(false)}>{l("rotation")}</button>
        <button aria-pressed={members} onClick={() => setMembers(true)}>{l("accounts")} ({group.accounts.length})</button>
      </div>
      {!members ? <>
      <h4>{l("rotate")}</h4>
      <div className="gp-modes gp-strategy">{groupModes.map(m => <button key={m} aria-pressed={(group.strategy ?? "weekly_balance") === m}
        onClick={() => patch({ strategy: m })}><ModeIcon mode={m}/>{l(m)}</button>)}</div>
      {group.strategy !== "off" && <>
      <small className="gp-description">{l(group.strategy === "in_order" ? "orderHint" : "quotaHint")}</small>
      <h4>{l("reserve")} <LimitHelp group={group}/></h4>
      {(["none","free","other","shared"] as const).map(reserve => <div key={reserve}>
        <label><input type="radio" name="gp-action" checked={group.reserve === reserve} onChange={() => patch({ reserve })}/>{l(reserve)}</label>
        {reserve === group.reserve && (reserve === "free" || reserve === "other") && <div className="gp-source">
          {!!options.length && <select aria-label={l(reserve)} value={sourceId ?? ""} onChange={e => patch(useFree
            ? { reserve_account_id: e.target.value || undefined } : { reserve_group_id: e.target.value || undefined })}>
            {missing && <option disabled value={sourceId}>{l("unavailable")}</option>}
            <option value="" disabled={!useFree && !sources.length}>{l(useFree ? "allFree" : "allOther")}</option>
            {options.map(o => <option key={o.id} value={o.id} disabled={o.disabled}>{o.name}</option>)}
          </select>}
          {note && <small>{note}</small>}
        </div>}
      </div>)}
      </>}
      <label className="gp-advanced"><Icon name="sliders"/><b>{l("advanced")}</b>
        <span aria-hidden="true">{l(rules.advanced ? "on" : "offShort")}</span>
        <input type="checkbox" role="switch" checked={rules.advanced} onChange={() => patch({ advanced: !rules.advanced })}/></label>
      {rules.advanced && <>
      <label><input type="checkbox" checked={group.lend} onChange={() => patch({ lend: !group.lend })}/>{l("lend")}</label>
      <label><input type="checkbox" checked={rules.multiple} onChange={() => patch({ allow_multiple: !rules.multiple })}/>{l("multiple")}</label>
      {rules.multiple && <label className="gp-sub"><input type="checkbox" checked={rules.parallel} onChange={() => patch({ allow_multiple: true, allow_parallel: !rules.parallel })}/>{l("parallel")}</label>}
      {group.lend && <label><input type="checkbox" checked={rules.priority} onChange={() => patch({ own_first: !rules.priority })}/>{l("priority")}</label>}
      </>}
      </> : <>
      <div className="gp-line gp-find">
        <div className="gp-search"><Icon name="search"/><input type="search" value={query} placeholder={l("findMember")} aria-label={l("findMember")} onChange={e => search(e.target.value)}/></div>
        <select aria-label={l("members")} value="" disabled={!ungrouped.length} onChange={e => move(e.target.value,group.id)}>
          <option value="" disabled>+ {l("members")}</option>
          {ungrouped.map(a => <option key={a.id} value={a.id}>{accountName(a)}</option>)}
        </select></div>
      <div className="gp-row gp-header"><span/><Quotas/></div>
      {group.accounts.map((id,i) => {
        const a = snapshot.providerAccounts.find(a => a.id === id);
        if (query.trim() && !(a ? accountName(a) : id).toLowerCase().includes(query.trim().toLowerCase())) return null;
        return <div key={id}><div className="gp-row">
          {a && <ProviderBadge agent={a.agent}/>}<span className="gp-member">{a ? accountName(a) : id}
            <small>{occupied.get(id) || (a && accountStateLabel(a))}</small></span>
          {a && <Quotas account={a}/>}<button aria-expanded={menu === id} onClick={() => more(menu === id ? "" : id)}>…</button>
        </div>
        {menu === id && <div className="gp-modes">
          <button disabled={!i} onClick={() => shift(i,-1)}>↑ {t("Move up")}</button>
          <button disabled={i === group.accounts.length-1} onClick={() => shift(i,1)}>↓ {t("Move down")}</button>
          {!!others.length && <select aria-label={l("move")} value="" onChange={e => move(id,e.target.value)}>
            <option disabled value="">{l("move")}</option>{others.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select>}
          <button onClick={() => move(id)}>{l("removeMember")}</button></div>}
        </div>;
      })}
      </>}
      {(edit || error) && <div className="gp-save">
        {error && <span role="alert">{error}</span>}
        <button onClick={() => { setEdit(undefined); setError(""); setConfirm(false); }}>{t("Cancel")}</button>
        <button className="primary-btn" disabled={invalid || !edit} onClick={() => void persist()}>{t("Save group")}</button>
      </div>}
    </div> : <span>{l("empty")}</span>}
  </fieldset>;
}
