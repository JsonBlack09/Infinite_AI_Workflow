import { Fragment, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { DialogAnswer, DialogRequest } from "../../src/dialogs";
import { t } from "../../src/i18n";
import { Icon } from "./icons";

export function TransferDialog({ request, finish }: { request: DialogRequest; finish(answer?: DialogAnswer): void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const items = request.kind === "export" ? request.items : [];
  const [picked, setPicked] = useState(() => new Set(items.map((_, i) => i)));
  const [encrypt, setEncrypt] = useState(true);
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [all, setAll] = useState(true);
  const unlock = request.kind === "unlock";
  const selecting = request.kind === "export";
  const invalid = unlock ? !password : selecting && (!picked.size || (encrypt && (password.trim().length < 10 || password !== repeat)));
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    node.querySelector<HTMLElement>("[data-focus]")?.focus();
    return () => node.close();
  }, []);
  const submit = () => {
    if (invalid) return;
    if (unlock) finish({ kind: "unlock", password });
    else if (selecting) finish({ kind: "export", selected: [...picked], format: encrypt ? "encrypted" : "json", ...(encrypt && { password }) });
    else finish({ kind: "parts", all });
  };
  return createPortal(<dialog className="transfer-dialog" ref={dialog} aria-labelledby="transfer-title"
    onCancel={event => { event.preventDefault(); finish(); }}>
    <form onSubmit={event => { event.preventDefault(); submit(); }}>
      <header><strong id="transfer-title">{t(selecting ? "Export accounts and settings" : unlock ? "Open encrypted file" : "Export chat")}</strong>
        <button type="button" className="quiet-icon" title={t("Close")} aria-label={t("Close")} onClick={() => finish()}><Icon name="close" /></button></header>
      <div className="transfer-body">
        {selecting && <>
          <div className="transfer-summary">
            <label><input data-focus type="checkbox" checked={picked.size === items.length}
              ref={node => { if (node) node.indeterminate = !!picked.size && picked.size < items.length; }}
              onChange={event => setPicked(new Set(event.target.checked ? items.map((_, i) => i) : []))} />{t("Select all")}</label>
            <span>{picked.size} / {items.length}</span>
          </div>
          <div className="transfer-items">
            {items.map((item, index) => <Fragment key={index}>
              {items[index - 1]?.section !== item.section && <h3>{t(item.section)}</h3>}
              <label><input type="checkbox" checked={picked.has(index)} onChange={event => {
                const next = new Set(picked);
                if (event.target.checked) next.add(index); else next.delete(index);
                setPicked(next);
              }} /><span>{item.custom ? item.label : t(item.label)}
                {item.description && <small>{item.custom ? item.description : t(item.description)}</small>}</span></label>
            </Fragment>)}
          </div>
          <p>{t("Chats, access tokens and API keys are not exported. Autopilot profiles include saved prompts.")}</p>
          <div className="format-options">
            <label><input type="radio" name="format" checked={encrypt} onChange={() => setEncrypt(true)} />{t("Encrypted file")} (.octoai)</label>
            <label><input type="radio" name="format" checked={!encrypt} onChange={() => setEncrypt(false)} />{t("Readable JSON")}</label>
          </div>
        </>}
        {(unlock || (selecting && encrypt)) && <div className="transfer-passwords">
          <label>{t("Password")}<input type="password" data-focus={unlock || undefined} autoComplete="off" value={password}
            onChange={e => setPassword(e.target.value)} placeholder={unlock ? "" : t("At least 10 characters")} /></label>
          {!unlock && <label>{t("Confirm password")}<input type="password" autoComplete="off" value={repeat} onChange={e => setRepeat(e.target.value)} /></label>}
          {!unlock && repeat && repeat !== password && <small role="alert">{t("Passwords do not match.")}</small>}
        </div>}
        {request.kind === "parts" && <>
          <label><input data-focus type="radio" name="scope" checked={all} onChange={() => setAll(true)} />{t("Entire chat")} ({request.count})</label>
          <label><input type="radio" name="scope" checked={!all} onChange={() => setAll(false)} /><span>{t("Only this part")}<small>{request.title}</small></span></label>
        </>}
      </div>
      <footer><button type="button" className="secondary-btn" onClick={() => finish()}>{t("Cancel")}</button>
        <button type="submit" className="primary-btn" disabled={invalid}>{t(unlock ? "Open" : "Export…")}</button></footer>
    </form>
  </dialog>, document.body);
}
