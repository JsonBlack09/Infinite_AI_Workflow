import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { AutopilotConfig as Config } from "../../src/node/types";
import type { AgentThread, WorkbenchSnapshot } from "./types";
import { post, request } from "./bridge";
import { Icon } from "./icons";
import { deadline, defaults, localTime, pilotStatus, prepare, presets } from "./autopilot";

type Props = {
  queueSwitch?: import("react").ReactNode;
  snapshot: WorkbenchSnapshot;
  thread: AgentThread | null;
  draft?: Config;
  onDraft(value: Config): void;
  busy: boolean;
  onStop(): void;
  onNotice(value: string): void;
};

export function AutopilotBar({ snapshot, thread, draft, onDraft, busy, onStop, onNotice, queueSwitch }: Props) {
  const state = thread ? snapshot.details?.autopilot : undefined;
  const config = state?.config ?? (!thread && draft || defaults);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [now, setNow] = useState(Date.now);
  const timerId = editing && state?.due_at && state.phase !== "question" ? thread?.id : null;
  useEffect(() => {
    if (!timerId) return;
    const hold = () => post({ type: "editAutopilot", threadId: timerId, editing: true });
    hold();
    const timer = window.setInterval(hold, 15000);
    return () => {
      clearInterval(timer);
      post({ type: "editAutopilot", threadId: timerId, editing: false });
    };
  }, [timerId]);
  useEffect(() => {
    if (!state?.due_at) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [state?.due_at]);
  const canResume = thread && !thread.needs_answer && !thread.needs_approval && !state?.due_at &&
    ["review", "paused"].includes(thread.status) && config.follow_up;
  const canStop = thread && (state?.due_at || ["running", "queued", "awaiting_approval", "waiting_for_limit", "waiting_for_network"].includes(thread.status));
  const status = pilotStatus(thread, state, now);
  const disabled = busy || saving || !snapshot.trusted;
  async function save(next: Config, resume = false) {
    if (thread) await request({ type: "setAutopilot", threadId: thread.id, config: next, resume });
    else onDraft(next);
    setEditing(false);
  }
  async function apply(enabled: boolean, resume = false) {
    if (snapshot.autopilotAvailable === false) return onNotice("Restart all VS Code windows to load the Autopilot service.");
    setSaving(true);
    try { await save(prepare(config, enabled), resume); }
    catch (error) { onNotice(String(error)); }
    finally { setSaving(false); }
  }
  return <div className="pilot-bar">
    <div className="pilot-group" role="group" aria-label="Autopilot controls">
      <button className="pilot-toggle" role="switch" aria-label="Autopilot" aria-checked={config.enabled} disabled={disabled}
        title={config.enabled ? "Disable Autopilot for this chat" : "Enable Autopilot for this chat"}
        onClick={() => void apply(!config.enabled)}>
        <span className="pilot-track" />Autopilot{config.enabled && config.until && " · " + localTime(config.until)}
      </button>
      <button className="pilot-settings" title="Autopilot settings" aria-label="Autopilot settings" disabled={disabled}
        onClick={() => snapshot.autopilotAvailable === false ? onNotice("Restart all VS Code windows to load the Autopilot service.") : setEditing(true)}>
        <Icon name="settings" />
      </button>
    </div>
    {queueSwitch}
    <span className="pilot-status" title={status}>{status}</span>
    {config.enabled && <span className="pilot-count" title="Automatic runs">{state?.runs ?? 0} / {config.max_runs ?? "∞"}</span>}
    {config.enabled && canResume && <button className="pilot-action" disabled={disabled} onClick={() => void apply(true, true)}>Continue now</button>}
    {config.enabled && canStop && <button className="pilot-action" onClick={onStop}>Stop</button>}
    {editing && <PilotEditor config={config} profiles={snapshot.autopilotProfiles ?? []} awake={!!snapshot.canKeepAwake}
      save={save} close={() => setEditing(false)} status={timerId ? "Countdown paused while editing" : status} scheduled={!!state?.due_at} stop={onStop} />}
  </div>;
}

type EditorProps = {
  config: Config;
  profiles: Config[];
  awake: boolean;
  status: string;
  scheduled: boolean;
  save(next: Config): Promise<void>;
  close(): void;
  stop(): void;
};

function PilotEditor({ config, profiles, awake, save, close, status, scheduled, stop }: EditorProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState(() => prepare(config, config.enabled));
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const builtins = presets(awake);
  const choices = [...builtins, ...profiles];
  const custom = profiles.some(p => p.profile === value.profile);
  const patch = (change: Partial<Config>) => setValue(prev => ({ ...prev, profile: "", ...change }));
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const valid = value.skip_questions || value.follow_up;
  function verify() {
    if (!valid) return "Enable at least one action.";
    if (![value.delay_secs, value.change_after, value.stop_after, value.max_runs ?? 1].every(Number.isInteger)) return "Enter whole numbers for the limits.";
    if (value.guard && value.change_after >= value.stop_after) return "Change approach before the stop threshold.";
    if ([value.skip_prompt, value.continue_prompt, value.change_prompt].some(p => !p.trim() || new TextEncoder().encode(p).length > 16384 || p.includes("<octoai-attachments>"))) return "Enter three non-empty prompts of up to 16 KB each.";
    if (value.until && Date.parse(value.until) <= Date.now()) return "Choose a future stop time.";
    return "";
  }
  async function commit(action: () => Promise<void>, validate = true) {
    const problem = validate && verify();
    if (problem) { setError(problem); return; }
    setBusy(true);
    setError("");
    try { await action(); }
    catch (e) { setError(String(e)); }
    finally { setBusy(false); }
  }
  function changeProfile(remove: boolean) {
    const profile = remove ? value.profile : name.trim();
    if (!profile || builtins.some(p => p.profile === profile)) return setError("Enter a new profile name.");
    const next = profiles.filter(p => p.profile !== profile);
    if (!remove) next.push({ ...value, profile, enabled: false });
    void commit(async () => {
      await request({ type: "saveAutopilotProfiles", profiles: next });
      patch({ profile: remove ? "" : profile });
      setName("");
    }, !remove);
  }
  const prompt = (field: "skip_prompt" | "continue_prompt" | "change_prompt", title: string) =>
    <details className="pilot-prompt">
      <summary>{title}</summary>
      <textarea aria-label={title} rows={5} value={value[field]} onChange={e => patch({ [field]: e.target.value })} />
      <button type="button" className="pilot-link" onClick={() => patch({ [field]: defaults[field] })}>Restore default</button>
    </details>;
  const number = (field: "max_runs" | "delay_secs" | "change_after" | "stop_after", label: string) =>
    <input type="number" aria-label={label} min={field === "delay_secs" ? 0 : 1} max={field === "delay_secs" ? 86400 : 4294967295}
      required value={Number.isFinite(value[field]) ? value[field] as number : ""} onChange={e => patch({ [field]: e.target.valueAsNumber })} />;
  return createPortal(<dialog className="pilot-editor" aria-label="Autopilot settings" ref={dialog} onCancel={close}>
    <form onSubmit={e => {
      e.preventDefault();
      const enable = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "enable";
      void commit(() => save({ ...value, enabled: enable || config.enabled }));
    }}>
      <header><Icon name="bolt" /><strong>Autopilot</strong><span>This chat</span>
        <button type="button" className="pilot-close" aria-label="Close settings" onClick={close}><Icon name="close" /></button>
      </header>
      <div className="pilot-body">
        {scheduled && <div className="pilot-line">{status}<button type="button" className="pilot-link" onClick={stop}>Stop</button></div>}
        <label className="pilot-line">Profile
          <select aria-label="Profile" value={choices.some(p => p.profile === value.profile) ? value.profile : ""}
            onChange={e => {
              const next = choices.find(p => p.profile === e.target.value);
              if (next) setValue(prepare(next, config.enabled));
              setError("");
            }}>
            <option value="" disabled>Custom</option>
            {choices.map(p => <option key={p.profile}>{p.profile}</option>)}
          </select>
        </label>
        <details className="pilot-profiles"><summary>Save a workspace profile</summary>
          <div className="pilot-line"><input placeholder="Profile name" aria-label="Profile name" maxLength={60} value={name} onChange={e => setName(e.target.value)} />
            <button type="button" className="pilot-link" disabled={busy || !name.trim()} onClick={() => changeProfile(false)}>{profiles.some(p => p.profile === name.trim()) ? "Update" : "Save profile"}</button>
          </div>
          {custom && <button type="button" className="pilot-link" disabled={busy} onClick={() => changeProfile(true)}>Delete “{value.profile}”</button>}
        </details>
        <section>
          <label><input type="checkbox" checked={value.skip_questions} onChange={e => patch({ skip_questions: e.target.checked })} />Skip questions</label>
          <p>Handle regular and background questions. Permissions still require approval.</p>
          {prompt("skip_prompt", "Question prompt")}
        </section>
        <section>
          <label><input type="checkbox" checked={value.follow_up} onChange={e => patch({ follow_up: e.target.checked })} />Continue after replies</label>
          {value.follow_up && <>
            <label className="pilot-line">When
              <select aria-label="Continuation strategy" value={value.strategy} onChange={e => patch({ strategy: e.target.value as Config["strategy"] })}>
                <option value="smart">Smart</option><option value="until_done">Until done</option><option value="always">After every reply</option>
              </select>
            </label>
            <p>{value.strategy === "always" ? "Continues even after completion. Each run uses provider quota."
              : value.strategy === "smart" ? "Continue only when the agent or plan indicates unfinished work."
              : "Continue until the agent reports completion or a blocker."}</p>
            <label className="pilot-line">Delay in seconds{number("delay_secs", "Delay in seconds")}</label>
          </>}
          {prompt("continue_prompt", "Continuation prompt")}
        </section>
        <section>
          <label><input type="checkbox" checked={value.guard} onChange={e => patch({ guard: e.target.checked })} />Detect repeated attempts</label>
          {value.guard && <>
            <p>Count consecutive automatic runs without signs of progress.</p>
            <label className="pilot-line">Change approach after{number("change_after", "Change approach after")}</label>
            <label className="pilot-line">Stop after{number("stop_after", "Stop after")}</label>
          </>}
          {prompt("change_prompt", "Change of approach prompt")}
        </section>
        <section>
          <div className="pilot-line"><label><input type="checkbox" checked={value.max_runs === null} onChange={e => patch({ max_runs: e.target.checked ? null : 12 })} />Unlimited runs</label>
            {value.max_runs !== null && number("max_runs", "Maximum automatic runs")}</div>
          <div className="pilot-line"><label><input type="checkbox" checked={!value.until} onChange={e => patch({ until: e.target.checked ? null : deadline("08:00") })} />No time limit</label>
            {value.until && <input type="time" aria-label="Stop at local time" required value={localTime(value.until)} onChange={e => { if (e.target.value) patch({ until: deadline(e.target.value) }); }} />}</div>
          {value.until && <p>No new runs after {new Date(value.until).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" })}.</p>}
          {awake && <label><input type="checkbox" checked={value.keep_awake} onChange={e => patch({ keep_awake: e.target.checked })} />Prevent Windows idle sleep while active</label>}
        </section>
      </div>
      {error && <div role="alert">{error}</div>}
      <footer>
        <button type="button" className="pilot-link" onClick={close}>Cancel</button>
        <button type="submit" className={config.enabled ? "primary-btn" : "secondary-btn"} disabled={busy}>Save</button>
        {!config.enabled && <button type="submit" value="enable" className="primary-btn" disabled={busy}>Save &amp; enable</button>}
      </footer>
    </form>
  </dialog>, document.body);
}
