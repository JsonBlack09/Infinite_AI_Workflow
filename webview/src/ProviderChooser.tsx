import { useEffect, useState } from "react";
import { isJetBrains, t } from "../../src/i18n";
import { codingProviders, type CodingProvider, type ApiSettings, type BrowserProvider } from "../../src/modelChat";
import type { WorkbenchSnapshot } from "./types";
import { post, request } from "./bridge";
import { Icon } from "./icons";

export const browserNames = { openrouter: "OpenRouter", huggingface: "Hugging Face" };
type Props = {
  snapshot: WorkbenchSnapshot;
  accounts(): void;
  close(): void;
  run(fn: () => Promise<void>): Promise<void>;
  login(provider: BrowserProvider, clientId?: string): void;
  start(id: string): Promise<void>;
};
type Discovered = { id: string; name: string; model: string; label: string };
type Local = { name: string; endpoint: string; models: string[] };

export function AccountProviders({ snapshot, accounts, run, start, close, login }: Props) {
  const [installed, setInstalled] = useState<CodingProvider[]>();
  const [models, setModels] = useState<Discovered[]>();
  const [clientId, setClientId] = useState("");
  const [signingIn, setSigningIn] = useState<CodingProvider>();
  const [error, setError] = useState("");
  useEffect(() => {
    if (!snapshot.trusted) return;
    let active = true;
    request<CodingProvider[]>({ type: "codingStatus" }).then(
      ids => { if (active) setInstalled(ids); },
      e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [snapshot.trusted]);
  return <>
    <div className="provider-section"><strong>{t("Project agents")}</strong>
      <div className="model-buttons">
        <button type="button" className="secondary-btn" onClick={accounts}>{t("Accounts")}</button>
        <button className="quiet-icon" type="button" title={t("Check connections")} aria-label={t("Check connections")}
          onClick={() => void run(async () => {
            setInstalled(await request<CodingProvider[]>({ type: "codingStatus" })); post({ type: "refreshReadiness" });
          })}><Icon name="refresh" /></button>
      </div>
    </div>
    <p>{t("Agents can read files, edit code and run commands according to their own permissions.")}</p>
    <div className="provider-rows">
      {(["codex", "claude_code"] as const).map(agent => {
        const status = snapshot.agents.find(a => a.kind === agent);
        const signedIn = status?.authenticated || snapshot.providerAccounts.some(a => a.agent === agent && a.authenticated && a.enabled);
        return <div key={agent} className="provider-row">
          <strong>{agent === "codex" ? "ChatGPT · Codex" : "Claude Code"}</strong>
          {status && !status.installed
            ? <button className="secondary-btn" type="button" onClick={() => post({ type:"openExternal",
              url: agent === "codex" ? "https://developers.openai.com/codex/cli" : "https://code.claude.com/docs/en/setup" })}>{t("Install CLI")}</button>
            : signedIn ? <button className="secondary-btn" type="button" onClick={() => { post({ type:"newSession", agent }); close(); }}>{t("New chat")}</button>
            : <button className="secondary-btn" type="button" onClick={() => post({ type:"signInAgent", agent })}>{t("Sign in")}</button>}
        </div>;
      })}
      {(Object.keys(codingProviders) as CodingProvider[]).map(provider => {
        const { name, install } = codingProviders[provider];
        return <div className="provider-row" key={provider}>
          <strong>{name}{provider === "google" && <small>Gemini</small>}</strong>
          {!installed ? <small>{t("Checking…")}</small> : installed.includes(provider)
            ? <div className="model-buttons">
              <button type="button" className="secondary-btn" onClick={() => void run(async () => {
                await request({ type: "codingLogin", provider }); setSigningIn(provider);
              })}>{t("Sign in")}</button>
              <button type="button" className="secondary-btn" onClick={() => void run(async () => {
                if (await request<boolean>({ type: "codingChat", provider })) close();
              })}>{t("New chat")}</button>
            </div>
            : <button type="button" className="secondary-btn" onClick={() => post({ type: "openExternal", url: install })}>{t("Install CLI")}</button>}
        </div>;
      })}
    </div>
    {error && <p className="inline-error">{error}</p>}
    {signingIn && <p role="status">{t("Finish signing in to {0} in the VS Code terminal, then select New chat.", codingProviders[signingIn].name)}</p>}
    <div className="provider-section"><strong>{t("Text chats")}</strong>
    </div>
    <p>{t("Text chat only. No project files or commands.")} {t("Your provider may charge for usage.")}</p>
    <div className="provider-rows">
      {snapshot.providerAccounts.some(a => a.agent === "model_api" && a.enabled && a.authenticated && !a.problem) &&
        <div className="provider-row">
          <strong>Model API<small>{t("Accounts")}</small></strong>
          <button className="secondary-btn" type="button" onClick={() => { post({ type: "newSession", agent: "model_api" }); close(); }}>{t("New chat")}</button>
        </div>}
      {!isJetBrains && <div className="provider-row"><strong>GitHub Copilot<small>VS Code</small></strong>
        <button type="button" className="secondary-btn" onClick={() => void run(async () => {
          const all = await request<Discovered[]>({ type: "vscodeModels" });
          setModels(all.sort((a,b) => Number(b.name === "copilot") - Number(a.name === "copilot")));
        })}>{t("Find VS Code models")}</button>
      </div>}
      {models && (models.length ? <div className="model-options">{models.map(m =>
        <button key={m.id} type="button" onClick={() => void run(() => start(m.id))}>{m.name} · {m.label}<Icon name="plus" /></button>)}</div>
        : <p>{t("VS Code reported no available models.")}</p>)}
      {(Object.keys(browserNames) as BrowserProvider[]).map(provider => <div key={provider} className="provider-row">
        <strong>{browserNames[provider]}</strong>
        <button type="button" className="secondary-btn" onClick={() => login(provider, provider === "huggingface" ? clientId : undefined)}>{t("Sign in")}</button>
      </div>)}
    </div>
    <details className="provider-advanced">
      <summary>{t("Hugging Face · Advanced")}</summary>
      <p>{t("If automatic registration fails, use a public OAuth app with the redirect URL http://127.0.0.1/callback and inference-api access.")}</p>
      <label>{t("Public client ID")}<input type="text" autoComplete="off" maxLength={256} value={clientId} onChange={e => setClientId(e.target.value)} /></label>
    </details>
  </>;
}

export function LocalProviders({ trusted, choose }: { trusted: boolean; choose(settings: ApiSettings): void }) {
  const [servers, setServers] = useState<Local[]>();
  const [revision, rescan] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!trusted) return;
    let active = true;
    setError(""); setServers(undefined);
    request<Local[]>({ type:"detectTextModels" }).then(
      value => { if (active) setServers(value); }, e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [revision, trusted]);
  return <>
    <div className="provider-section">
      <strong>{t("Local models")}</strong>
      <button type="button" className="secondary-btn" disabled={!servers && !error} onClick={() => rescan(revision+1)}>{t("Scan again")}</button>
    </div>
    <p>{t("Start Ollama or LM Studio and choose a model. These chats cannot run commands or read project files.")}</p>
    {error ? <p className="inline-error">{error}</p> : !servers && <p role="status">{t("Loading")}…</p>}
    {servers?.map(({name,endpoint,models}) => <div key={name} className="provider-server">
      <div className="provider-section"><strong>{name}</strong><small>{new URL(endpoint).host}</small></div>
      {models.length ? <div className="model-options">{models.map(model =>
        <button key={model} type="button" onClick={() => choose({ name, endpoint, model, key:"", protocol:"openai" })}>{model}<Icon name="plus" /></button>)}</div>
        : <p>{t("No models found. Check the server, port and access settings.")}</p>}
    </div>)}
    <button className="secondary-btn" type="button" onClick={() => choose({name:t("Local server"),endpoint:"http://127.0.0.1:8080/v1",protocol:"openai",model:"",key:""})}>{t("Other local server")}</button>
  </>;
}
