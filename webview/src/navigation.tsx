import { t } from "../../src/i18n";
import { useEffect, useState } from "react";
import { accountName, activeAccount, DEFAULT_ROTATION_STRATEGY, providerName, useLimitsCheck } from "./accounts";
import { request } from "./bridge";
import { Icon } from "./icons";
import { resourceState, ResourceState } from "./loading";
import { SessionCollection, chatLocation, type SessionListProps, type ChatLocation } from "./sessions";
import { sessionBranches } from "./sessionGroups";
import type { WorkbenchSnapshot } from "./types";
import { RuntimeEstimate, UsageMeters } from "./usage";
export { threadStatusLabel, WAITING_STATUSES } from "./sessions";

export function sidebarAccount(snapshot: WorkbenchSnapshot | null, selectedId?: string | null) {
  if (!snapshot) return;
  const thread = snapshot.threads.find(item => item.id === selectedId);
  const id = thread?.provider_account_id ?? thread?.pinned_account_id;
  const agent = thread?.active_agent ?? thread?.preferred_agent ?? snapshot.defaults.agent;
  if (thread?.modelChat) return;
  if (id) return snapshot.providerAccounts.find(account => account.id === id && account.enabled);
  return activeAccount(snapshot, agent)
    ?? snapshot.providerAccounts.find(account => account.enabled && account.active)
    ?? snapshot.providerAccounts.find(account => account.enabled && account.authenticated && account.api_access?.rotation !== false);
}

export function SessionSidebar(props: SessionListProps & {
  onNew(): void; onSettings(): void; onProviders(): void;
  initialLocation?: ChatLocation; onLocation?(value: ChatLocation): void;
}) {
  const [location, setLocation] = useState<ChatLocation>(props.initialLocation ?? "local");
  const choose = (next: ChatLocation) => { setLocation(next); props.onLocation?.(next); };
  const [accountOpen, setAccountOpen] = useState(true);
  const [sessionsOpen, setSessionsOpen] = useState(true);
  const [picking, setPicking] = useState(false);
  const [projectError, setProjectError] = useState("");
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudNotice, setCloudNotice] = useState("");
  const cloudConnected = props.snapshot?.claudeCloudAvailable && props.snapshot.providerAccounts.some(a =>
    a.agent === "claude_code" && a.auth_mode === "system" && a.enabled && a.authenticated);
  const loadCloud = async () => {
    if (cloudBusy || !props.snapshot?.trusted || !cloudConnected) return;
    setCloudBusy(true); setCloudNotice("");
    try {
      const { truncated } = await request<{ truncated: boolean }>({ type: "listClaudeCloud" });
      if (truncated) setCloudNotice(t("Claude Code returned only part of the chat list."));
    } catch (error) { setCloudNotice((error as Error).message); }
    finally { setCloudBusy(false); }
  };
  const selectProject = async () => {
    setPicking(true);
    setProjectError("");
    try { await request({ type: "connectLocalRepo" }); }
    catch (error) { setProjectError(error instanceof Error ? error.message : String(error)); }
    finally { setPicking(false); }
  };
  const account = sidebarAccount(props.snapshot, props.selectedId);
  const thread = props.snapshot?.threads.find(item => item.id === props.selectedId);
  const selectedLocation = thread && chatLocation(sessionBranches(props.snapshot!.threads).get(thread.id)!.head);
  useEffect(() => {
    if (selectedLocation) choose(selectedLocation);
  }, [thread?.id, selectedLocation]);
  const state = resourceState(props.snapshot, "accounts");
  const checking = useLimitsCheck(!!(accountOpen && props.snapshot?.trusted && account?.authenticated &&
    account.enabled && account.installed && account.agent === "codex"));
  return <aside className="session-sidebar" aria-label={t("Sessions")}>
    <section className="sidebar-account">
      <div className="sidebar-heading">
        <button aria-controls="sidebar-identity" aria-expanded={accountOpen} onClick={() => setAccountOpen(!accountOpen)}>
          <Icon name="down" />{t("Account & usage")}
        </button>
        <button className="sidebar-details" onClick={props.onSettings} title={t("Accounts and usage")}>{t("Connections")}</button>
      </div>
      <div id="sidebar-identity" hidden={!accountOpen}>
        {state !== "ready" ? <ResourceState state={state} label={t("account")} /> : <>
          <div className="sidebar-identity-row">
            <span>{account ? providerName(account.agent) : t("Account")}</span>
            {account ? <span title={`${providerName(account.agent)} · ${accountName(account)}`}>{accountName(account)}</span>
              : <button className="sidebar-details" onClick={props.onSettings}>{t("Add connection")}</button>}
          </div>
          {accountOpen && account?.authenticated && props.snapshot && <>
            <UsageMeters usage={account.usage} loading={checking} />
            <RuntimeEstimate accounts={props.snapshot.providerAccounts} current={account}
              threads={props.snapshot.threads} selected={thread}
              rotate={thread?.task_budget?.mode !== "weekly_percent"
                && (thread?.rotate_accounts ?? props.snapshot.limitPolicy?.auto_switch ?? false)}
              strategy={thread?.rotation_strategy ?? props.snapshot.defaultRotationStrategy ?? DEFAULT_ROTATION_STRATEGY} />
          </>}
        </>}
      </div>
    </section>
    <div className="sidebar-heading">
      <button aria-controls="sidebar-manager" aria-expanded={sessionsOpen} onClick={() => setSessionsOpen(!sessionsOpen)}>
        <Icon name="down" />{t("Session manager")}
      </button>
    </div>
    <div id="sidebar-manager" hidden={!sessionsOpen}>
      <div className="sidebar-actions">
        <button className="sidebar-create" onClick={location === "local" ? props.onNew : props.onProviders}>
          <Icon name="plus" />{t("New session")}
        </button>
        {location === "local" && <button className="sidebar-folder" title={t("Choose a working folder for a new session")}
          aria-label={t("Choose a working folder for a new session")} onClick={selectProject} disabled={picking}>
          <Icon name="folder" />
        </button>}
      </div>
      <div className="sidebar-locations" role="group" aria-label={t("Chat location")}>
        {(["local", "cloud"] as const).map(value => <button key={value} aria-pressed={location === value}
          title={value === "local" ? t("Show local chats") : t("Show cloud chats in Infinite AI Workflow")}
          onClick={() => {
            choose(value);
            if (value === "cloud" && location !== "cloud" && cloudConnected) void loadCloud();
          }}>
          <Icon name={value === "local" ? "monitor" : "cloud"} strokeWidth="1.2" />
          {value === "local" ? t("Local") : t("Cloud")}
        </button>)}
      </div>
      {location === "cloud" && cloudConnected && <div className="claude-history">
        <button type="button" disabled={cloudBusy} onClick={() => void loadCloud()}><Icon name="refresh" />
          {cloudBusy ? t("Loading Claude Code chats…") : t("Refresh Claude Code chats")}
        </button>
        {cloudNotice && <p role="status">{cloudNotice}</p>}
      </div>}
      {location === "local" && projectError && <p className="inline-error" role="alert">{projectError}</p>}
      <SessionCollection {...props} sidebar location={location} loadingCloud={cloudBusy || !!cloudNotice} />
    </div>
  </aside>;
}
