import { t } from "../../src/i18n";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Repo } from "./types";
import { post, request } from "./bridge";
import { Icon } from "./icons";
import { ActionMenu, MenuItem } from "./controls";
import { ResourceState } from "./loading";
import { useSheetAccessibility } from "./dialogs";

export function RepositoryPicker(props: {
  repos: Repo[];
  selected: string[];
  hidden: string[];
  pinned: string[];
  state: "ready" | "loading" | "error";
  locked: boolean;
  shared: boolean;
  onSelect(ids: string[]): void;
  onClose(): void;
}) {
  const [query, setQuery] = useState("");
  const [browsing, setBrowsing] = useState(false);
  const [error, setError] = useState("");
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useSheetAccessibility(true, "repositories");
  const folders = props.repos.filter(repo => !!repo.local_path);
  const current = folders.filter(repo => props.selected.includes(repo.id));
  const term = query.trim().toLowerCase();
  const matches = folders.filter(repo => {
    if (props.locked && props.selected.includes(repo.id)) return false;
    if (!term && props.hidden.includes(repo.id) && !props.selected.includes(repo.id)) return false;
    return (repo.name + " " + repo.local_path).toLowerCase().includes(term);
  }).sort((a, b) => Number(props.pinned.includes(b.id)) - Number(props.pinned.includes(a.id))
    || Number(props.selected.includes(b.id)) - Number(props.selected.includes(a.id))
    || b.updated_at.localeCompare(a.updated_at));

  function pick(repo: Repo) {
    props.onSelect([repo.id]);
    props.onClose();
  }
  function pinButton(repo: Repo) {
    const pinned = props.pinned.includes(repo.id);
    const label = pinned ? t("Unpin folder") : t("Pin folder");
    return <button className="quiet-icon repository-pin" title={label} aria-label={label} aria-pressed={pinned}
      disabled={browsing} onClick={() => post({ type: "pinFolder", repoId: repo.id, pinned: !pinned })}>
      <Icon name="pin" />
    </button>;
  }
  async function browse() {
    setBrowsing(true);
    setError("");
    try {
      const repo = await request<Repo | undefined>({ type: "browseChatFolder" });
      if (!mounted.current || !repo) return;
      pick(repo);
    } catch (e) {
      if (mounted.current) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (mounted.current) setBrowsing(false);
    }
  }

  const fixed = props.locked || props.shared;
  return createPortal(<div className="sheet-backdrop" onMouseDown={browsing ? undefined : props.onClose}>
    <section className="sheet repository-picker" role="dialog" aria-modal="true" aria-label={current.length > 1 ? t("Working folders") : t("Working folder")}
      aria-busy={browsing} onMouseDown={event => event.stopPropagation()}>
      <header>
        <strong>{current.length > 1 ? t("Working folders") : t("Working folder")}</strong>
        <button className="quiet-icon" title={t("Close")} aria-label={t("Close")} disabled={browsing} onClick={props.onClose}><Icon name="close" /></button>
      </header>
      {fixed && <div className="repository-current">
        {current.map(repo => <div className="repository-choice" key={repo.id}><button className="repository-select" title={t("Open {0}", repo.local_path)}
          onClick={() => post({ type: "openPath", path: repo.local_path })}>
          <FolderIdentity repo={repo} /><span className="repository-current-label">{t("This chat")}</span>
        </button>{!props.shared && pinButton(repo)}</div>)}
        <p>{props.shared ? t("The host manages folders in this shared workspace.")
          : t("Choosing another folder opens a new chat. This chat stays here.")}</p>
      </div>}
      {!props.shared && <>
        <div className="repository-search">
          <Icon name="search" />
          <input data-initial-focus="true" aria-label={t("Search folders")} placeholder={t("Search by name or path")}
            value={query} onChange={event => setQuery(event.target.value)} onKeyDown={event => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing && term && matches.length === 1 && !browsing) {
                event.preventDefault();
                pick(matches[0]);
              }
            }} />
        </div>
        <div className="repository-list">
          {props.state !== "ready" ? <ResourceState state={props.state} label={t("folders")} /> : matches.map(repo => {
            const checked = props.selected.includes(repo.id);
            return <div key={repo.id} className="repository-choice">
              <button className="repository-select" disabled={browsing} aria-label={repo.name}
                aria-current={checked ? "true" : undefined}
                title={props.locked ? t("Start a new chat in {0}", repo.local_path) : repo.local_path!}
                onClick={() => pick(repo)}>
                <FolderIdentity repo={repo} />
                {checked ? <Icon name="check" /> : props.locked && <span className="repository-new"><Icon name="plus" />{t("New chat")}</span>}
              </button>
              {pinButton(repo)}
              {!checked && !props.hidden.includes(repo.id) && <ActionMenu label={t("Options for {0}", repo.name)}
                trigger={<button className="quiet-icon" aria-label={t("Options for {0}", repo.name)}><Icon name="more" /></button>}>
                <MenuItem onSelect={() => post({ type: "openPath", path: repo.local_path })}><Icon name="folder" />{t("Open folder")}</MenuItem>
                <MenuItem onSelect={() => post({ type: "hideFolder", repoId: repo.id })}>{t("Hide from list")}</MenuItem>
              </ActionMenu>}
            </div>;
          })}
          {props.state === "ready" && !matches.length && <div className="repository-empty">
            {term ? t("No matching folders") : t("Browse for a folder on this device")}
          </div>}
        </div>
        {error && <p className="repository-hint danger-text" role="alert">{error}</p>}
        <footer>
          <button className="secondary-btn" disabled={browsing} onClick={() => void browse()}><Icon name="folder" />{t("Browse…")}</button>
        </footer>
      </>}
    </section>
  </div>, document.body);
}

function FolderIdentity({ repo }: { repo: Repo }) {
  return <>
    <span className="repository-symbol"><Icon name={repo.default_branch ? "repo" : "folder"} /></span>
    <span className="repository-identity"><strong>{repo.name}</strong><small title={repo.local_path ?? undefined}>{repo.local_path}</small></span>
  </>;
}
