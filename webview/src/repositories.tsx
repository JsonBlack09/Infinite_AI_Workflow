import { t } from "../../src/i18n";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Repo } from "./types";
import { post, request } from "./bridge";
import { Icon } from "./icons";
import { ActionMenu, MenuItem } from "./controls";
import { ResourceState } from "./loading";
import { useSheetAccessibility } from "./dialogs";

// Only Git checkouts with a base commit support multi-repository worktrees.
// Selecting a regular folder makes it the chat's working directory.
function hasPlainFolder(selected: string[], repos: Repo[]): boolean {
  return repos.some(repo => selected.includes(repo.id) && repo.default_branch === "");
}

export function includeFolder(selected: string[], repos: Repo[], folder: Repo): string[] {
  if (folder.default_branch === "" || hasPlainFolder(selected, repos)) {
    return [folder.id];
  }
  return selected.includes(folder.id) ? selected : [...selected, folder.id];
}

export function RepositoryPicker(props: {
  repos: Repo[];
  selected: string[];
  hidden: string[];
  state: "ready" | "loading" | "error";
  locked: boolean;
  shared: boolean;
  onSelect(ids: string[]): void;
  onClose(): void;
}) {
  const [query, setQuery] = useState("");
  const [multi, setMulti] = useState(false);
  const [draft, setDraft] = useState<string[]>([]);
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
    if (multi && !repo.default_branch) return false;
    if (!multi && props.locked && props.selected.includes(repo.id)) return false;
    if (!term && props.hidden.includes(repo.id) && !props.selected.includes(repo.id) && !draft.includes(repo.id)) return false;
    return (repo.name + " " + repo.local_path).toLowerCase().includes(term);
  }).sort((a, b) => Number(props.selected.includes(b.id)) - Number(props.selected.includes(a.id))
    || b.updated_at.localeCompare(a.updated_at));
  const selected = multi ? draft : props.selected;
  const valid = draft.length > 0 && draft.every(id => folders.some(repo => repo.id === id && !!repo.default_branch));

  function choose(ids: string[]) {
    props.onSelect(ids);
    props.onClose();
  }
  function changeMode() {
    setError("");
    setQuery("");
    setDraft(multi || props.locked ? [] : current.filter(r => r.default_branch).map(r => r.id));
    setMulti(!multi);
  }
  function pick(repo: Repo) {
    if (!multi) return choose([repo.id]);
    setError("");
    setDraft(ids => ids.includes(repo.id) ? ids.filter(id => id !== repo.id) : includeFolder(ids, folders, repo));
  }
  async function browse() {
    setBrowsing(true);
    setError("");
    try {
      const repo = await request<Repo | undefined>({ type: "browseChatFolder" });
      if (!mounted.current || !repo) return;
      if (!multi) return choose([repo.id]);
      if (!repo.default_branch) {
        setError(t("This folder has no Git commits. Switch to one folder to use it."));
        return;
      }
      setQuery("");
      setDraft(ids => includeFolder(ids, folders, repo));
    } catch (e) {
      if (mounted.current) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (mounted.current) setBrowsing(false);
    }
  }

  const fixed = props.locked || props.shared;
  return createPortal(<div className="sheet-backdrop" onMouseDown={browsing ? undefined : props.onClose}>
    <section className="sheet repository-picker" role="dialog" aria-modal="true" aria-label={t("Working folders")}
      aria-busy={browsing} onMouseDown={event => event.stopPropagation()}>
      <header>
        <strong>{multi ? t("Select Git folders") : current.length > 1 ? t("Working folders") : t("Working folder")}</strong>
        <button className="quiet-icon" title={t("Close")} aria-label={t("Close")} disabled={browsing} onClick={props.onClose}><Icon name="close" /></button>
      </header>
      {fixed && !multi && <div className="repository-current">
        {current.map(repo => <button key={repo.id} className="repository-select" title={t("Open {0}", repo.local_path)}
          onClick={() => post({ type: "openPath", path: repo.local_path })}>
          <FolderIdentity repo={repo} /><span className="repository-current-label">{t("This chat")}</span>
        </button>)}
        <p>{props.shared ? t("The host manages folders in this shared workspace.")
          : t("Choosing another folder opens a new chat. This chat stays here.")}</p>
      </div>}
      {!props.shared && <>
        {multi && <p className="repository-hint">{props.locked && t("Opens a new chat. ")}{t("Multiple folders use separate Git worktrees. Each needs a commit.")}</p>}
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
            const checked = selected.includes(repo.id);
            return <div key={repo.id} className="repository-choice">
              <button className="repository-select" disabled={browsing} aria-label={repo.name}
                role={multi ? "checkbox" : undefined} aria-checked={multi ? checked : undefined}
                aria-current={!multi && checked ? "true" : undefined}
                title={props.locked && !multi ? t("Start a new chat in {0}", repo.local_path) : repo.local_path!}
                onClick={() => pick(repo)}>
                <FolderIdentity repo={repo} />
                {multi ? <span className={`repository-check${checked ? " checked" : ""}`}>{checked && <Icon name="check" />}</span>
                  : checked ? <Icon name="check" /> : props.locked && <span className="repository-new"><Icon name="plus" />{t("New chat")}</span>}
              </button>
              {!multi && !checked && !props.hidden.includes(repo.id) && <ActionMenu label={t("Options for {0}", repo.name)}
                trigger={<button className="quiet-icon" aria-label={t("Options for {0}", repo.name)}><Icon name="more" /></button>}>
                <MenuItem onSelect={() => post({ type: "openPath", path: repo.local_path })}><Icon name="folder" />{t("Open folder")}</MenuItem>
                <MenuItem onSelect={() => post({ type: "hideFolder", repoId: repo.id })}>{t("Hide from list")}</MenuItem>
              </ActionMenu>}
            </div>;
          })}
          {props.state === "ready" && !matches.length && <div className="repository-empty">
            {term ? t("No matching folders") : multi ? t("Browse for a Git repository") : t("Browse for a folder on this device")}
          </div>}
        </div>
        {error && <p className="repository-hint danger-text" role="alert">{error}</p>}
        <footer>
          <button className="secondary-btn" disabled={browsing} onClick={() => void browse()}><Icon name="folder" />{t("Browse…")}</button>
          <button className="text-btn" disabled={browsing} onClick={changeMode}>{multi ? t("Single folder") : t("Select multiple")}</button>
          {multi && <button className="primary-btn" disabled={!valid || browsing} onClick={() => choose(draft)}>
            {props.locked ? t("New chat") : t("Use folders")} ({draft.length})
          </button>}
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
