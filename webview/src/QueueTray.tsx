import { t } from "../../src/i18n";
import { useEffect, useState } from "react";
import type { ChatQueue, QueueControl } from "../../src/node/types";
import { Icon } from "./icons";
import { request } from "./bridge";
import "./queue.css";

type QueueContext = {
  threadId: string | null;
  queue?: ChatQueue;
  disabled: boolean;
  onNotice(message: string): void;
};

export function useQueueCommand({threadId, queue, onNotice}: QueueContext) {
  const [saving, setSaving] = useState(false);
  async function change(action: QueueControl, onRejected?: () => void) {
    if (!threadId || !queue || saving) return false;
    setSaving(true);
    try {
      await request({type: "chatQueue", threadId, revision: queue.revision, action});
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes("Live input unavailable")) onRejected?.();
      onNotice(message);
      return false;
    } finally { setSaving(false); }
  }
  return {change, saving};
}

type Common = QueueContext & ReturnType<typeof useQueueCommand>;

export function QueueSwitch(props: Common & {draft: boolean; setDraft(value: boolean): void; available: boolean}) {
  const {change, saving} = props;
  const on = props.threadId ? !!props.queue?.enabled : props.draft;
  function toggle() {
    if (!props.available) return props.onNotice(t("Restart all VS Code windows to load Queue."));
    if (!props.threadId) props.setDraft(!on);
    else void change({type: "mode", enabled: !on});
  }
  return <button type="button" className="pilot-toggle queue-toggle" role="switch" aria-label={t("Queue")} aria-checked={on}
    disabled={saving || props.disabled || !!props.threadId && props.available && !props.queue}
    title={on ? t("Queue new messages until the task finishes · Alt+Enter to send now") : t("Queue new messages while the agent is busy · Alt+Enter queues once")}
    onClick={toggle}><span className="pilot-track" /><Icon name="queue" /><span>{t("Queue")}</span></button>;
}

type TrayProps = Common & {
  running: boolean;
  waiting: boolean;
  turn: string | null;
  blocked: boolean;
  canSteer: boolean;
};

export function QueueTray(props: TrayProps) {
  const {queue, running, waiting, turn, blocked, canSteer, change, saving} = props;
  const [collapsed, setCollapsed] = useState(false);
  const [undo, setUndo] = useState<string>();
  const [edit, setEdit] = useState<{id: string; body: string}>();
  const [interrupt, setInterrupt] = useState<string>();
  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(undefined), 10000);
    return () => clearTimeout(timer);
  }, [undo]);
  useEffect(() => setInterrupt(undefined), [turn]);
  if (!queue) return null;
  const {items, editing, paused} = queue;
  const busy = props.disabled || saving;
  const idle = !running && !waiting && !blocked;
  const uncertain = items.some(item => item.state === "uncertain");
  const hint = uncertain ? t("Delivery unconfirmed · Check the chat before retrying")
    : editing ? edit?.id === editing ? t("Sending held for editing") : t("Paused for an unfinished edit")
    : paused ? t(queue.reason || "Paused")
    : blocked ? t("Waiting for your input") : waiting ? t("Waiting for the current task")
    : running ? t("One at a time after the current task") : queue.ready ? t("Starting next task") : t("Waiting for completion");

  async function finish(save: boolean) {
    if (edit && await change({type: "finish_edit", id: edit.id, body: save ? edit.body : null})) setEdit(undefined);
  }
  async function send(id: string, stop = false) {
    if (running && !canSteer && !stop) return setInterrupt(id);
    setInterrupt(undefined);
    await change({type:"send", id, turn, interrupt: stop}, () => setInterrupt(id));
  }
  return <>
    {!!items.length && <section className="queue-tray" aria-label={t("Message queue")}>
      <div className="queue-head">
        <button type="button" className="queue-fold" aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}>
          <Icon name={collapsed ? "up" : "down"} />{t("Queue ·")} {items.length}
        </button>
        <span className="queue-hint" role="status" title={hint}>{hint}</span>
        {idle && paused && !editing && !uncertain && queue.reason && queue.reason !== "Recovered messages" &&
          <button type="button" disabled={busy} onClick={() => void change({type:"continue"})}>{t("Continue task")}</button>}
        {!editing && !uncertain && <button type="button" disabled={busy} onClick={() => void change({type:"pause",paused: !paused})}>
          {paused ? idle ? t("Start next") : t("Resume") : t("Pause")}
        </button>}
      </div>
      {!collapsed && <div className="queue-list">
        {items.map(({id, body, files, state}, index) => {
          const preview = [body, files].filter(Boolean).join("  ");
          const active = state === "sending";
          const locked = busy || active || !!editing;
          const retry = state === "uncertain";
          return <div key={id} className="queue-entry">
            <span className="queue-number">{index + 1}</span>
            {editing === id && edit?.id === id ? <div className="queue-editor">
              <textarea aria-label={t("Edit queued message")} value={edit.body} rows={3} autoFocus disabled={busy}
                onChange={event => setEdit({id, body:event.target.value})}
                onKeyDown={event => {
                  if (event.nativeEvent.isComposing || event.shiftKey) return;
                  if (event.key === "Escape" || event.key === "Enter") {
                    event.preventDefault();
                    if (event.key === "Escape" || edit.body.trim() || files) void finish(event.key === "Enter");
                  }
                }} />
              <div className="queue-actions">
                {files && <span className="queue-hint queue-files" title={files}><Icon name="paperclip" />{files}</span>}
                <button type="button" disabled={busy} onClick={() => void finish(false)}>{t("Cancel")}</button>
                <button type="button" disabled={busy || (!edit.body.trim() && !files)} onClick={() => void finish(true)}>{t("Save")}</button>
              </div>
            </div> : <>
              <div className="queue-body" title={preview}>{active && t("Sending… ")}{retry && t("Check delivery · ")}{body}
                {files && <span className="queue-files"><Icon name="paperclip" />{files}</span>}
              </div>
              <div className="queue-actions">
                {editing === id ? <>
                  <button type="button" disabled={busy} onClick={() => setEdit({id,body})}>{t("Reopen edit")}</button>
                  <button type="button" disabled={busy} onClick={() => void change({type:"finish_edit", id, body:null})}>{t("Cancel edit")}</button>
                </> : <>
                  {items.length > 1 && <>
                    <button type="button" title={t("Move up")} aria-label={t("Move up")} disabled={locked || !index} onClick={() => void change({type:"move",id,up:true})}><Icon name="up" /></button>
                    <button type="button" title={t("Move down")} aria-label={t("Move down")} disabled={locked || index === items.length-1} onClick={() => void change({type:"move",id,up:false})}><Icon name="down" /></button>
                  </>}
                  <button type="button" title={t("Edit message")} aria-label={t("Edit queued message")} disabled={locked || retry}
                    onClick={async () => {if (await change({type:"edit",id})) setEdit({id,body});}}><Icon name="edit" /></button>
                  <button type="button" title={t("Send now")} aria-label={t("Send now")} disabled={locked || retry || blocked || waiting || running && !turn}
                    onClick={() => void send(id)}><Icon name="sendNow" /></button>
                </>}
                <button type="button" title={t("Delete")} aria-label={t("Delete queued message")} disabled={busy || active}
                  onClick={async () => {if (await change({type:"delete",id})) setUndo(id);}}><Icon name="trash" /></button>
              </div>
            </>}
            {interrupt === id && running && !retry && <div className="queue-choice">
              {t("Live input unavailable")}
              <button type="button" disabled={locked} onClick={() => void send(id,true)}>{t("Stop and send")}</button>
              <button type="button" onClick={() => setInterrupt(undefined)}>{t("Cancel")}</button>
            </div>}
          </div>;
        })}
      </div>}
    </section>}
    {undo && <div className="queue-choice" role="status">{t("Message removed")}
      <button type="button" disabled={busy} onClick={async () => {if (await change({type:"undo",id:undo})) setUndo(undefined);}}>{t("Undo")}</button>
      <button type="button" title={t("Dismiss")} aria-label={t("Dismiss")} onClick={() => setUndo(undefined)}><Icon name="close"/></button>
    </div>}
  </>;
}
