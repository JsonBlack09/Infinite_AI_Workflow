import { useState } from "react";
import { accountName, activeAccount, DEFAULT_ROTATION_STRATEGY, providerName, useLimitsCheck } from "./accounts";
import { request } from "./bridge";
import { Icon } from "./icons";
import { resourceState, ResourceState } from "./loading";
import { SessionCollection, type SessionListProps } from "./sessions";
import type { WorkbenchSnapshot } from "./types";
import { RuntimeEstimate, UsageMeters } from "./usage";
export { threadStatusLabel, WAITING_STATUSES } from "./sessions";

export function sidebarAccount(snapshot: WorkbenchSnapshot | null, selectedId?: string | null) {
  if (!snapshot) return;
  const thread = snapshot.threads.find(item => item.id === selectedId);
  const id = thread?.provider_account_id ?? thread?.pinned_account_id;
  const agent = thread?.active_agent ?? thread?.preferred_agent ?? snapshot.defaults.agent;
  return snapshot.providerAccounts.find(account => account.id === id)
    ?? activeAccount(snapshot, agent)
    ?? snapshot.providerAccounts.find(account => account.active)
    ?? snapshot.providerAccounts.find(account => account.enabled && account.authenticated);
}

export function SessionSidebar(props: SessionListProps & { onNew(): void; onSettings(): void }) {
  const [accountOpen, setAccountOpen] = useState(true);
  const [sessionsOpen, setSessionsOpen] = useState(true);
  const [picking, setPicking] = useState(false);
  const [projectError, setProjectError] = useState("");
  const selectProject = async () => {
    setPicking(true);
    setProjectError("");
    try { await request({ type: "connectLocalRepo" }); }
    catch (error) { setProjectError(error instanceof Error ? error.message : String(error)); }
    finally { setPicking(false); }
  };
  const account = sidebarAccount(props.snapshot, props.selectedId);
  const thread = props.snapshot?.threads.find(item => item.id === props.selectedId);
  const state = resourceState(props.snapshot, "accounts");
  const checking = useLimitsCheck(!!(accountOpen && props.snapshot?.trusted && account?.authenticated &&
    account.enabled && account.installed && account.agent === "codex"));
  return <aside className="session-sidebar" aria-label="Sessions">
    <section className="sidebar-account">
      <div className="sidebar-heading">
        <button aria-controls="sidebar-identity" aria-expanded={accountOpen} onClick={() => setAccountOpen(!accountOpen)}>
          <Icon name="down" />Account &amp; usage
        </button>
        <button className="sidebar-details" onClick={props.onSettings} title="Accounts and usage">View details</button>
      </div>
      <div id="sidebar-identity" hidden={!accountOpen}>
        <strong>Account</strong>
        {state !== "ready" ? <ResourceState state={state} label="account" /> : <>
          <div className="sidebar-identity-row">
            <span>{account && !account.email ? "Profile" : "Email"}</span>
            {account ? <span title={`${providerName(account.agent)} · ${accountName(account)}`}>{accountName(account)}</span>
              : <button className="sidebar-details" onClick={props.onSettings}>Sign in</button>}
          </div>
          {accountOpen && account?.authenticated && props.snapshot && <>
            <UsageMeters usage={account.usage} loading={checking} />
            <RuntimeEstimate accounts={props.snapshot.providerAccounts} current={account}
              threads={props.snapshot.threads} selected={thread}
              rotate={thread?.task_budget?.mode !== "weekly_percent"
                && (thread?.rotate_accounts ?? props.snapshot.limitPolicy?.auto_switch ?? false)}
              strategy={thread?.rotation_strategy ?? DEFAULT_ROTATION_STRATEGY} />
          </>}
        </>}
      </div>
    </section>
    <div className="sidebar-heading">
      <button aria-controls="sidebar-manager" aria-expanded={sessionsOpen} onClick={() => setSessionsOpen(!sessionsOpen)}>
        <Icon name="down" />Session manager
      </button>
    </div>
    <div id="sidebar-manager" hidden={!sessionsOpen}>
      <button className="sidebar-create" onClick={props.onNew}><Icon name="plus" />New session</button>
      <button className="sidebar-local" title="Choose a working folder for a new session" onClick={selectProject} disabled={picking}>
        <Icon name="monitor" strokeWidth="1.1" />Local
      </button>
      {projectError && <p className="inline-error" role="alert">{projectError}</p>}
      <SessionCollection {...props} sidebar />
    </div>
  </aside>;
}
