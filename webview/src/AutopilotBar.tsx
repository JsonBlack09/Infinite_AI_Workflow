import { getLanguage, t } from "../../src/i18n";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as Popover from "@radix-ui/react-popover";
import type { AutopilotConfig as Config } from "../../src/node/types";
import type { AgentThread, WorkbenchSnapshot } from "./types";
import { post, request } from "./bridge";
import { Icon } from "./icons";
import { ExtensionMenu } from "./ExtensionMenu";
import { LanguageSwitch } from "./language";
import { approvalDescription, attemptUnit, deadline, defaults, localTime, pilotStatus, prepare, presets, profileDescription, signalGuide, strategyDescription, strategyExample } from "./autopilot";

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

function autopilotDescription() {
  return t("Autopilot automatically sends messages to the AI model you selected, following built-in rules and your settings. It uses no additional AI models.");
}

function AutopilotGuide({ guide }: { guide: ReturnType<typeof signalGuide> }) {
  return <div className="pilot-signals">
    <h3>{guide.signalHeading}</h3>
    <p>{guide.signalIntro}</p>
    <dl>{guide.signals.map(({ code, label, action }) => <div key={code}>
      <dt><code>{code}</code><strong>{label}</strong></dt>
      {action && <dd>{action}</dd>}
    </div>)}</dl>
    <p>{guide.note}</p>
    <h3>{guide.requestHeading}</h3>
    <p>{guide.requestIntro}</p>
    <dl>{guide.requests.map(({ label, action }) => <div key={label}>
      <dt><strong>{label}</strong></dt>
      <dd>{action}</dd>
    </div>)}</dl>
  </div>;
}

function PilotSwitch({ config, disabled, toggle, acp }: { config: Config; disabled: boolean; acp: boolean; toggle(): void }) {
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const content = useRef<HTMLDivElement>(null);
  const id = useId();
  const guide = signalGuide(config, acp);
  const description = [autopilotDescription(), guide.signalHeading, guide.signalIntro,
    ...guide.signals.map(s => [s.code, s.label, s.action].filter(Boolean).join(" ")), guide.note,
    guide.requestHeading, guide.requestIntro, ...guide.requests.map(r => r.label + ". " + r.action)].join("\n\n");
  function show(next: boolean, delay = 0) {
    window.clearTimeout(timer.current);
    if (delay) timer.current = window.setTimeout(() => setOpen(next), delay);
    else setOpen(next);
  }
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return <Popover.Root open={open} onOpenChange={next => show(next)}>
    <Popover.Anchor asChild>
      <button className="pilot-toggle" role="switch" aria-label={t("Autopilot")} aria-checked={config.enabled} disabled={disabled}
        title={open ? undefined : description} aria-describedby={open ? id : undefined}
        onPointerEnter={e => { if (e.pointerType === "mouse") show(true, 350); }}
        onPointerLeave={() => show(false, 130)}
        onFocus={e => { if (e.target.matches(":focus-visible")) show(true); }}
        onKeyDown={e => {
          const el = content.current;
          if (!el || el.scrollHeight <= el.clientHeight || (e.key !== "PageDown" && e.key !== "PageUp")) return;
          e.preventDefault();
          el.scrollBy(0, (e.key === "PageDown" ? 1 : -1) * el.clientHeight * 0.85);
        }}
        onBlur={() => show(false)}
        onClick={() => { show(false); toggle(); }}>
        <span className="pilot-track" /><Icon name="bolt" /><span>{t("Autopilot")}</span>
      </button>
    </Popover.Anchor>
    <Popover.Portal>
      <Popover.Content id={id} role="tooltip" className="pilot-tip pilot-overview" side="top" align="start" collisionPadding={10}
        onPointerEnter={() => show(true)} onPointerLeave={() => show(false, 130)}
        onOpenAutoFocus={e => e.preventDefault()} onCloseAutoFocus={e => e.preventDefault()}>
        <div className="pilot-tip-text" ref={content} tabIndex={-1}>
          <p>{autopilotDescription()}</p>
          <AutopilotGuide guide={guide} />
        </div>
        <Popover.Arrow width={12} height={6} />
      </Popover.Content>
    </Popover.Portal>
  </Popover.Root>;
}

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
  const status = !thread && config.enabled ? t("Ready") : pilotStatus(thread, state, now);
  const disabled = busy || saving || !snapshot.trusted;
  async function save(next: Config, resume = false) {
    if (thread) await request({ type: "setAutopilot", threadId: thread.id, config: next, resume });
    else onDraft(next);
    setEditing(false);
  }
  async function apply(enabled: boolean, resume = false) {
    if (snapshot.autopilotAvailable === false) return onNotice(t("Restart all VS Code windows to load the Autopilot service."));
    setSaving(true);
    try { await save(prepare(config, enabled), resume); }
    catch (error) { onNotice(String(error)); }
    finally { setSaving(false); }
  }
  return <div className="pilot-bar">
    <ExtensionMenu trusted={snapshot.trusted} />
    <div className="pilot-group" role="group" aria-label={t("Autopilot controls")}>
      <div className="pilot-controls">
        <PilotSwitch config={config} acp={!!thread?.modelChat?.coding} disabled={disabled} toggle={() => void apply(!config.enabled)} />
        <button className="pilot-settings" title={t("Choose how Autopilot handles questions, continues work and stops.")} aria-label={t("Autopilot settings")} disabled={disabled}
          onClick={() => snapshot.autopilotAvailable === false ? onNotice(t("Restart all VS Code windows to load the Autopilot service.")) : setEditing(true)}>
          <Icon name="settings" />
        </button>
      </div>
      {status && <div className="pilot-activity">
        <div className="pilot-readout">
          <span className="pilot-status" role={state?.due_at ? "timer" : "status"}>{status}</span>
          {config.enabled && <div className="pilot-limits-summary">
            <span className="pilot-count" title={t("Automatic runs since you turned on Autopilot, followed by the limit. ∞ means unlimited.")}>
              <span>{t("Runs")}</span> {state?.runs ?? 0} / {config.max_runs ?? "∞"}
            </span>
            {config.until && <time dateTime={config.until} title={t("Stop at local time")}>{t("until {0}", localTime(config.until))}</time>}
          </div>}
        </div>
        {config.enabled && canResume && <button className="pilot-action" title={t("Ask your AI model to continue the task right now.")} aria-label={t("Continue now")}
          disabled={disabled} onClick={() => void apply(true, true)}>
          <Icon name="play" /><span>{t("Continue now")}</span>
        </button>}
        {config.enabled && canStop && <button className="pilot-action pilot-stop" title={t("Stop the task or countdown and turn off Autopilot. To let your model finish its reply, use the Autopilot switch.")}
          aria-label={t("Stop Autopilot")} onClick={onStop}>
          <Icon name="stop" /><span>{t("Stop")}</span>
        </button>}
      </div>}
    </div>
    {queueSwitch}
    <LanguageSwitch />
    {editing && <PilotEditor config={config} acp={!!thread?.modelChat?.coding} profiles={snapshot.autopilotProfiles ?? []} awake={!!snapshot.canKeepAwake}
      save={save} close={() => setEditing(false)} status={timerId ? t("Countdown paused while editing") : status} scheduled={!!state?.due_at} stop={onStop} />}
  </div>;
}

type EditorProps = {
  acp: boolean;
  config: Config;
  profiles: Config[];
  awake: boolean;
  status: string;
  scheduled: boolean;
  save(next: Config): Promise<void>;
  close(): void;
  stop(): void;
};

// Keep help inside the native dialog so it stays above the backdrop and
// doesn't take keyboard focus away from the setting being explained.
function usePilotHelp() {
  const prefix = useId();
  const [active, setActive] = useState<{ key: string; pinned: boolean }>();
  const help = (key: string, label: string, text: string) => {
    const id = prefix + key;
    const open = active?.key === key;
    const close = () => setActive(current => current?.key === key ? undefined : current);
    return <Popover.Root open={open} onOpenChange={next => { if (!next) close(); }}>
      <span className="pilot-help" onMouseLeave={() => { if (open && !active.pinned) close(); }}>
        <Popover.Anchor asChild>
          <button type="button" className="pilot-help-button" aria-label={t("Help for {0}", label)}
            aria-describedby={open ? id : undefined} aria-expanded={open}
            onPointerEnter={e => { if (e.pointerType === "mouse" && !active?.pinned) setActive({ key, pinned: false }); }}
            onFocus={e => { if (e.target.matches(":focus-visible")) setActive({ key, pinned: false }); }}
            onBlur={close}
            onClick={() => open && active.pinned ? close() : setActive({ key, pinned: true })}>?</button>
        </Popover.Anchor>
        <Popover.Content id={id} role="tooltip" className="pilot-tip" side="top" collisionPadding={10} hideWhenDetached
          onOpenAutoFocus={e => e.preventDefault()} onCloseAutoFocus={e => e.preventDefault()}
          onInteractOutside={e => { if (e.target instanceof Element && e.target.closest(".pilot-help-button")) e.preventDefault(); }}>
          <span className="pilot-tip-text">{text}</span>
          <Popover.Arrow width={12} height={6} />
        </Popover.Content>
      </span>
    </Popover.Root>;
  };
  return help;
}

function PilotEditor({ config, profiles, awake, save, close, status, scheduled, stop, acp }: EditorProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const help = usePilotHelp();
  const [value, setValue] = useState(() => prepare(config, config.enabled));
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const builtins = presets(awake);
  const choices = [...builtins, ...profiles];
  const custom = profiles.some(p => p.profile === value.profile);
  const patch = (change: Partial<Config>) => {
    setError("");
    setValue(prev => ({ ...prev, profile: "", ...change }));
  };
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const selective = value.approval_mode !== "ask" && value.approval_mode !== "deny";
  const valid = value.skip_questions || value.follow_up || value.approval_mode !== "ask";
  const usesHelpPrompt = value.follow_up && value.on_blocked === "continue";
  function validPrompt(text: string) {
    return text.trim().length > 0 && new TextEncoder().encode(text).length <= 16384
      && !text.includes("\0") && !text.includes("<octoai-attachments>");
  }
  // Keep a valid custom message when switching to "Wait", even though its field is hidden.
  const saved = !usesHelpPrompt && !validPrompt(value.help_prompt) ? { ...value, help_prompt: defaults.help_prompt } : value;
  function verify() {
    if (!valid) return t("Enable automatic answers, continuation or a permission rule.");
    if (![value.delay_secs, value.change_after, value.stop_after, value.max_runs ?? 1].every(Number.isInteger)) return t("Enter whole numbers for the limits.");
    if (value.guard && value.change_after >= value.stop_after) return t("The second number must be larger. Try changing approach after 2 attempts and stopping after 3.");
    for (const field of ["skip_prompt", "continue_prompt", "help_prompt", "change_prompt"] as const) {
      if (!validPrompt(saved[field])) {
        return t("Check “{0}”. Enter up to 16 KB of plain text or restore the default.", prompts[field].title);
      }
    }
    if (value.until && Date.parse(value.until) <= Date.now()) return t("Choose a future stop time.");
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
    if (!profile || builtins.some(p => p.profile === profile)) return setError(t("Enter a new profile name."));
    const next = profiles.filter(p => p.profile !== profile);
    if (!remove) next.push({ ...saved, profile, enabled: false });
    void commit(async () => {
      await request({ type: "saveAutopilotProfiles", profiles: next });
      patch({ profile: remove ? "" : profile });
      setName("");
    }, !remove);
  }
  const prompts = {
    skip_prompt: {
      title: t("What to send instead of my answer"),
      note: t("Tell your model how to decide. For example, ask it to use the project defaults and leave uncertain choices to you."),
    },
    continue_prompt: {
      title: t("What to send to continue the task"),
      note: t("Autopilot sends this message before the next step. For example, ask your model to check what is already done."),
    },
    help_prompt: {
      title: t("What to send when your model asks for help"),
      note: t("For example, if a file is missing, ask your model to check the other files and list what it could not verify."),
    },
    change_prompt: {
      title: t("What to send when progress stalls"),
      note: t("This message replaces the usual request to continue. For example, ask your model to review failed attempts and try a different method."),
    },
  };
  const prompt = (field: keyof typeof prompts) => {
    const { title, note } = prompts[field];
    return <details className="pilot-prompt">
      <summary>{title}</summary>
      <p id={field + "-note"}>{note}</p>
      <textarea aria-label={title} aria-describedby={field + "-note"} rows={5} value={value[field]} onChange={e => patch({ [field]: e.target.value })} />
      <button type="button" className="pilot-link" onClick={() => patch({ [field]: defaults[field] })}>{t("Restore default text")}</button>
    </details>;
  };
  const toggle = (key: string, title: string, tip: string, checked: boolean, update: (next: boolean) => void) =>
    <div className="pilot-caption">
      <label><input type="checkbox" checked={checked} onChange={e => update(e.target.checked)} />{title}</label>
      {help(key, title, tip)}
    </div>;
  const number = (field: "max_runs" | "delay_secs" | "change_after" | "stop_after", label: string) =>
    <input type="number" id={"pilot-" + field} aria-label={label} min={field === "delay_secs" ? 0 : 1} max={field === "delay_secs" ? 86400 : 4294967295}
      required value={Number.isFinite(value[field]) ? value[field] as number : ""} onChange={e => patch({ [field]: e.target.valueAsNumber })} />;
  return createPortal(<dialog className="pilot-editor" aria-label={t("Autopilot settings")} aria-describedby="pilot-intro" ref={dialog} onCancel={close}>
    <form onSubmit={e => {
      e.preventDefault();
      const enable = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "enable";
      void commit(() => save({ ...saved, enabled: enable || config.enabled }));
    }}>
      <header><Icon name="bolt" /><strong>{t("Autopilot")}</strong><span>{t("This chat")}</span>
        <button type="button" className="pilot-close" aria-label={t("Close settings")} onClick={close}><Icon name="close" /></button>
      </header>
      <div className="pilot-body">
        <div id="pilot-intro">
          <p>{autopilotDescription()}</p>
          <p>{t("Automatic requests count toward your selected model’s quota.")}</p>
          <details>
            <summary>{t("How does Autopilot handle signals and requests?")}</summary>
            <AutopilotGuide guide={signalGuide(value, acp)} />
          </details>
        </div>
        {scheduled && <div className="pilot-line">{status}<button type="button" className="pilot-link" onClick={stop}>{t("Stop Autopilot")}</button></div>}
        <div className="pilot-line">
          <div className="pilot-caption"><label htmlFor="pilot-profile">{t("Profile")}</label>
            {help("profile", t("Profile"), t("A profile fills in all the settings below, including your messages. Choose one before editing. Save applies it to this chat."))}
          </div>
          <select id="pilot-profile" aria-describedby="pilot-profile-note" value={choices.some(p => p.profile === value.profile) ? value.profile : ""}
            onChange={e => {
              const next = choices.find(p => p.profile === e.target.value);
              if (next) setValue(prepare(next, config.enabled));
              setError("");
            }}>
            <option value="" disabled>{t("Custom")}</option>
            {choices.map(p => <option key={p.profile} value={p.profile}>{builtins.includes(p) ? t(p.profile) : p.profile}</option>)}
          </select>
        </div>
        <p id="pilot-profile-note">{profileDescription(value.profile, awake)}</p>
        <details className="pilot-profiles"><summary>{t("Save these settings as a profile")}</summary>
          <p>{t("You can use this profile in other chats in this workspace. Saving it does not send a message to your model.")}</p>
          <div className="pilot-line"><input placeholder={t("Profile name")} aria-label={t("Profile name")} maxLength={60} value={name} onChange={e => setName(e.target.value)} />
            <button type="button" className="pilot-link" disabled={busy || !name.trim()} onClick={() => changeProfile(false)}>{profiles.some(p => p.profile === name.trim()) ? t("Update") : t("Save profile")}</button>
          </div>
          {custom && <button type="button" className="pilot-link" disabled={busy} onClick={() => changeProfile(true)}>{t("Delete profile “{0}”", value.profile)}</button>}
        </details>
        <section>
          {toggle("questions", t("Answer questions automatically"),
            t("This applies to question forms, including ones already open. A question written in chat does not trigger an automatic answer."),
            value.skip_questions, skip_questions => patch({ skip_questions }))}
          <div className="pilot-indent">
            <p>{value.skip_questions
              ? acp ? t("Autopilot can send your instructions in a single text field. You answer forms with multiple fields or fixed choices.")
                : t("Your model receives your instructions right away. Permission requests have their own setting.")
              : t("Your model will wait for you to answer question forms.")}</p>
            {prompt("skip_prompt")}
          </div>
        </section>
        <section>
          <div className="pilot-line">
            <div className="pilot-caption"><label htmlFor="pilot-approvals">{t("Permission requests")}</label>
              {help("approvals", t("Permission requests"), t("These rules apply to pending and new requests. They never change the chat’s access level. Actions that already have permission can still run."))}
            </div>
            <select id="pilot-approvals" value={selective ? "selected" : value.approval_mode} aria-describedby="pilot-approval-note"
              onChange={e => patch({approval_mode: e.target.value === "selected" ? "read" : e.target.value === "deny" ? "deny" : "ask"})}>
              <option value="ask">{t("Ask me")}</option>
              <option value="selected">{t("Allow selected actions")}</option>
              <option value="deny">{t("Decline automatically")}</option>
            </select>
          </div>
          {selective && <div className="pilot-line">
            <label htmlFor="pilot-files">{t("Project files")}</label>
            <select id="pilot-files" value={value.approval_mode} onChange={e => patch({approval_mode: e.target.value as Config["approval_mode"]})}>
              <option value="read">{t("Reading only")}</option>
              <option value="edit">{t("Editing only")}</option>
              <option value="read_edit">{t("Reading and editing")}</option>
            </select>
          </div>}
          <p id="pilot-approval-note">{approvalDescription(value.approval_mode)}</p>
          {selective && <p>{t("Commands, hidden files and requests without verifiable file paths still need your approval.")}</p>}
        </section>
        <section>
          {toggle("follow", t("Continue the task automatically"),
            t("Use “When to continue” to choose which replies trigger another step. You can choose a separate action for requests for help below."),
            value.follow_up, follow_up => patch({ follow_up }))}
          <div className="pilot-indent">
            {value.follow_up ? <>
              <div className="pilot-line">
                <div className="pilot-caption"><label htmlFor="pilot-strategy">{t("When to continue")}</label>
                  {help("strategy", t("When to continue"), strategyExample(value.strategy))}
                </div>
                <select id="pilot-strategy" aria-describedby="pilot-strategy-note" value={value.strategy} onChange={e => patch({ strategy: e.target.value as Config["strategy"] })}>
                  <option value="smart">{t("Only if work remains")}</option>
                  <option value="until_done">{t("Until the task is done")}</option>
                  <option value="always">{t("After every reply")}</option>
                </select>
              </div>
              <p id="pilot-strategy-note" className={value.strategy === "always" ? "pilot-warning" : ""}>{strategyDescription(value.strategy)}</p>
              <div className="pilot-line">
                <div className="pilot-caption"><label htmlFor="pilot-delay_secs">{t("Pause before continuing")}</label>
                  {help("delay", t("Pause before continuing"), t("Use this time to stop Autopilot or send your own message. Set 0 to continue immediately. Automatic answers to questions do not wait."))}
                </div>
                <span className="pilot-quantity">{number("delay_secs", t("Pause in seconds"))}{t("sec")}</span>
              </div>
            </> : <p>{t("After a normal reply, your model waits for your next message.")}</p>}
            {prompt("continue_prompt")}
          </div>
        </section>
        {value.follow_up && <section>
          <div className="pilot-line">
            <div className="pilot-caption"><label htmlFor="pilot-on-blocked">{t("If your model asks for help")}</label>
              {help("blocked", t("If your model asks for help"), t("This setting applies when your model ends a reply with the BLOCKED signal. It does not apply to question forms or permission requests."))}
            </div>
            <select id="pilot-on-blocked" aria-describedby="pilot-help-note" value={value.on_blocked}
              onChange={e => patch({ on_blocked: e.target.value as Config["on_blocked"] })}>
              <option value="continue">{t("Continue without me")}</option>
              <option value="wait">{t("Wait for my reply")}</option>
            </select>
          </div>
          <p id="pilot-help-note">{value.on_blocked === "wait"
            ? t("Autopilot stays on. Reply in the chat or select “Continue now”.")
            : value.help_prompt === defaults.help_prompt
              ? t("Autopilot asks your model to try another approach and finish what it can without you.")
              : t("After the pause, Autopilot sends your custom message to your model.")}</p>
          {usesHelpPrompt && prompt("help_prompt")}
        </section>}
        <section>
          {toggle("guard", t("Stop if there’s no progress"),
            t("New tool results, file changes or completed steps reset the count. With no such results, Autopilot compares ordinary replies and counts repeated help signals as attempts without progress."),
            value.guard, guard => patch({ guard }))}
          <div className="pilot-indent">
            {value.guard ? <>
              <p>{t("Only consecutive automatic attempts without progress count.")}</p>
              {value.follow_up && value.on_blocked === "continue" && <p>{t("If your model still needs help at the limit, Autopilot stays on and waits for your reply.")}</p>}
              <div className="pilot-line">
                <div className="pilot-caption"><label htmlFor="pilot-change_after">{t("Try another approach after")}</label>
                  {help("change", t("Try another approach after"), t("On the next attempt, Autopilot asks your model to try a different method instead of sending the usual request to continue."))}
                </div>
                <span className="pilot-quantity">{number("change_after", t("Attempts before changing approach"))}{attemptUnit(value.change_after)}</span>
              </div>
              <div className="pilot-line">
                <div className="pilot-caption"><label htmlFor="pilot-stop_after">{t("Stop Autopilot after")}</label>
                  {help("stop", t("Stop Autopilot after"), value.change_after < value.stop_after
                    ? t("After attempt {0}, Autopilot asks your model to change approach. If there is still no progress after attempt {1}, Autopilot stops. The count does not start over.", value.change_after, value.stop_after)
                    : t("The second number must be larger. Try changing approach after 2 attempts and stopping after 3."))}
                </div>
                <span className="pilot-quantity">{number("stop_after", t("Attempts before stopping"))}{attemptUnit(value.stop_after)}</span>
              </div>
            </> : <p>{t("Repeated attempts alone will not stop Autopilot.")}</p>}
            {prompt("change_prompt")}
          </div>
        </section>
        <section className="pilot-limits">
          <h3>{t("Run limits")}</h3>
          <div className="pilot-line">
            {toggle("runs", t("Limit total automatic runs"),
              t("Every automatic run counts, even when it makes progress. Your messages and time spent waiting for quota or a connection do not count."),
              value.max_runs !== null, limited => patch({ max_runs: limited ? 12 : null }))}
            {value.max_runs === null ? <span className="pilot-unlimited">{t("Unlimited")}</span> : number("max_runs", t("Maximum automatic runs"))}
          </div>
          <div className="pilot-line">
            {toggle("until", t("Set a stop time"),
              t("Use local time. If the time has passed today, it applies tomorrow. A reply already in progress can finish."),
              !!value.until, limited => patch({ until: limited ? deadline("08:00") : null }))}
            {value.until
              ? <input type="time" aria-label={t("Stop at local time")} required value={localTime(value.until)} onChange={e => { if (e.target.value) patch({ until: deadline(e.target.value) }); }} />
              : <span className="pilot-unlimited">{t("No deadline")}</span>}
          </div>
          {value.until && <p className="pilot-indent">{t("No new runs after {0}. The current reply can finish.", new Date(value.until).toLocaleString(getLanguage(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}</p>}
          {awake && toggle("awake", t("Keep Windows awake"),
            t("Prevents idle sleep while Autopilot works or waits for a new run, quota or a connection. You can still put the computer to sleep yourself."),
            value.keep_awake, keep_awake => patch({ keep_awake }))}
        </section>
      </div>
      {error && <div role="alert">{error}</div>}
      <footer>
        <button type="button" className="pilot-link" onClick={close}>{t("Cancel")}</button>
        <button type="submit" className={config.enabled ? "primary-btn" : "secondary-btn"} disabled={busy}
          title={config.enabled ? t("Apply changes and keep Autopilot on.") : t("Save these settings for this chat and leave Autopilot off.")}>{t("Save")}</button>
        {!config.enabled && <button type="submit" value="enable" className="primary-btn" disabled={busy}
          title={t("Save these settings and turn on Autopilot for this chat.")}>{t("Save & enable")}</button>}
      </footer>
    </form>
  </dialog>, document.body);
}
