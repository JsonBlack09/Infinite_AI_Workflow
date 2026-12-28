import { useRef, useEffect, useState, useSyncExternalStore } from "react";
import { t } from "../../src/i18n";
import { linkedAccountId } from "../../src/modelChat";
import type { ApiSettings, ModelApi, BrowserProvider, AgentPrompt, ModelConnection } from "../../src/modelChat";
import { providerCatalog } from "../../src/providerCatalog";
import type { AgentThread, WorkbenchSnapshot } from "./types";
import type { ComposerDrafts } from "./composerDrafts";
import { recallPrompt } from "./promptHistory";
import { request, post } from "./bridge";
import { Icon } from "./icons";
import { ExtensionMenu } from "./ExtensionMenu";
import { LanguageSwitch } from "./language";

import { AccountProviders, LocalProviders, browserNames } from "./ProviderChooser";
import { ConnectionAccess, needsAgent, textOnly } from "./ConnectionAccess";
import { AutopilotBar } from "./AutopilotBar";
import { PromptHeader } from "./PromptHeader";

type Login = { provider: BrowserProvider; id: string; models: string[]; model: string };
const custom: ApiSettings = { name: "", model: "", endpoint: "", protocol: "openai", key: "" };
const featured = ["OpenAI", "Anthropic", "Google Gemini", "DeepSeek", "OpenRouter", "Mistral AI",
  "Alibaba", "xAI (Grok)", "Groq", "Moonshot AI", "Ollama", "LM Studio"];
const rank = (name: string) => featured.includes(name) ? featured.indexOf(name) : featured.length;
const catalog = [...providerCatalog].sort((a,b) => rank(a.name) - rank(b.name));
const aliases: Record<string, string> = { Alibaba: "Qwen", "Moonshot AI": "Kimi", Anthropic: "Claude", "Z.AI": "GLM", OpenAI: "GPT" };

export type ConnectionMethod = "account" | "local" | "cloud" | "api";
export function ModelConnections({ snapshot, close, accounts, tab, done, reconnect, replaceApi }: {
  snapshot: WorkbenchSnapshot; close(): void; accounts(): void; tab: ConnectionMethod;
  done(): void; reconnect?: ModelConnection; replaceApi?: import("./types").ProviderAccountStatus;
}) {
  const [access, setAccess] = useState(replaceApi?.api_access ?? textOnly);
  const [login, setLogin] = useState<Login>();
  const [signingIn, setSigningIn] = useState<BrowserProvider>();
  const attempt = useRef<string>();
  const cancel = () => {
    if (attempt.current) post({type:"cancelSignIn", attempt:attempt.current});
    attempt.current = undefined;
  };
  useEffect(() => cancel, []);
  const [query, setQuery] = useState("");
  const [settings, setSettings] = useState<ApiSettings | undefined>(tab === "api" ? { ...custom, name: replaceApi?.label ?? "" } : undefined);
  const [preset, setPreset] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const matches = catalog.filter(p => [p.name, p.endpoint, aliases[p.name]].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true); setError("");
    try { await fn(); } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  const reset = () => { cancel(); setLogin(undefined); setSettings(undefined); setAccess(textOnly); setError(""); setSuggestions([]); setQuery(""); };
  const start = async (id: string) => { await request({ type: "newModelChat", id }); close(); };
  const signIn = (provider: BrowserProvider, clientId?: string, replace?: string) => void run(async () => {
    const owner = attempt.current = crypto.randomUUID();
    setSigningIn(provider);
    try {
      const result = await request<{id:string;models:string[]}>({type:"browserSignIn", provider, clientId, attempt:owner});
      if (attempt.current !== owner) return;
      if (replace) {
        await request({type:"saveBrowserModel", loginId:result.id, model:"", replace});
        attempt.current = undefined;
        done();
      } else setLogin({...result,provider,model:""});
    } catch (e) {
      if (attempt.current === owner) { cancel(); throw e; }
    } finally { setSigningIn(undefined); }
  });
  const save = (startNow: boolean) => void run(async () => {
    if (settings && (replaceApi || needsAgent(access))) {
      const accountId = replaceApi?.id ?? "api-" + crypto.randomUUID();
      await request({ type: "saveApiProfile", settings, accountId, access, replace: !!replaceApi });
      done();
      if (startNow) { post({ type: "newSession", agent: "model_api", accountId }); close(); }
      return;
    }
    const id = await request<string>(login ? {type:"saveBrowserModel", loginId:login.id, model:login.model}
      : { type: "addModelConnection", settings });
    reset();
    if (startNow) await start(id); else done();
  });
  const patch = (change: Partial<ApiSettings>) => { setError(""); setSettings({ ...settings!, ...change }); };
  const agentProfile = !!replaceApi || needsAgent(access);
  const size = settings?.contextWindow;
  const validWindow = !agentProfile || size === undefined || (Number.isInteger(size) && size >= 1024 && size <= 10000000);
  const valid = login ? login.model.trim() : validWindow && settings?.name.trim() && settings.endpoint.trim() && settings.model.trim();
  const choosing = !settings && !login;
  return <>
    {signingIn && <div className="model-buttons login-progress" role="status">
      <span>{t("Finish signing in to {0} in your browser.", browserNames[signingIn])}</span>
      <button type="button" className="secondary-btn" onClick={cancel}>{t("Cancel")}</button>
    </div>}
    <fieldset className="model-connections" disabled={busy || !snapshot.trusted}>
    {!snapshot.trusted && <p>{t("Trust this workspace to edit chat settings.")}</p>}
    {error && <p className="inline-error" role="alert">{error}</p>}
    {reconnect?.oauth && <button className="primary-btn" type="button"
      onClick={() => signIn(reconnect.oauth!, undefined, reconnect.id)}>{t("Sign in again")} · {reconnect.name}</button>}
    {choosing && !reconnect && <>
      {(tab === "account" || tab === "cloud") &&
        <AccountProviders {...{ snapshot, accounts, run, start, close }} cloud={tab === "cloud"} login={signIn} />}
      {tab === "local" && <LocalProviders trusted={snapshot.trusted} choose={value => {
        setSettings(value); setPreset(false); setError("");
      }} />}
      {tab === "cloud" && <>
      <label>{t("API providers ({0})", providerCatalog.length)}
        <input type="search" value={query} placeholder={t("Search by provider or domain")} onChange={e => setQuery(e.target.value)} />
      </label>
      <div className="model-options">
        {matches.map(p => <button key={p.endpoint} type="button" title={p.endpoint} onClick={() => {
          setError(""); setPreset(true); setSettings({ ...custom, name: p.name, protocol: p.protocol, endpoint: p.endpoint }); setSuggestions(p.models);
        }}><span>{p.name}{aliases[p.name] && " · " + aliases[p.name]}</span><small>{new URL(p.endpoint).host}</small></button>)}
        {!matches.length && <p>{t("No matches")}</p>}
      </div>
      </>}
    </>}
    {login && <>
      <strong>{browserNames[login.provider]}</strong>
      <label>{t("Model ID")}<input type="text" value={login.model} maxLength={300} autoComplete="off"
        onChange={e => setLogin({...login,model:e.target.value})} /></label>
      {login.models.length ? <div className="model-options">{login.models.filter(m => m.toLowerCase().includes(login.model.trim().toLowerCase())).map(model =>
        <button key={model} type="button" onClick={() => setLogin({...login, model})}>{model}</button>)}</div>
        : <p>{t("No models listed. Enter the model ID manually.")}</p>}
    </>}
    {settings && <>
      <label>{t("Connection name")}<input type="text" maxLength={80} readOnly={!!replaceApi} value={settings.name} onChange={e => patch({ name: e.target.value })} /></label>
      <label>{t("API base URL")}<input type="url" readOnly={preset} value={settings.endpoint} placeholder="https://example.com/v1"
        onChange={e => { patch({ endpoint: e.target.value, key: "" }); setSuggestions([]); }} /></label>
      <label>{t("API format")}<select value={settings.protocol} onChange={e => patch({ protocol: e.target.value as ModelApi })}>
        <option value="openai">OpenAI Chat Completions</option><option value="responses">OpenAI Responses</option><option value="anthropic">Anthropic Messages</option>
      </select></label>
      {tab !== "local" ? <><label>{t("API key")}<input type="password" value={settings.key} autoComplete="off" onChange={e => patch({ key: e.target.value })} /></label>
      <p>{(replaceApi || needsAgent(access)) ? t("Check the domain before entering a key.") : t("Check the domain before entering a key. Only use a key issued for this service. VS Code stores it in SecretStorage. Leave blank for servers without authentication.")}</p></> : <details className="provider-advanced">
        <summary>{t("API key")}</summary><input type="password" aria-label={t("API key")} value={settings.key}
          autoComplete="off" onChange={e => patch({key:e.target.value})} />
      </details>}
      <label>{t("Model ID")}<input type="text" value={settings.model} autoComplete="off" maxLength={300} onChange={e => patch({ model: e.target.value })} /></label>
      <div className="model-buttons">
        <button type="button" className="secondary-btn" disabled={!settings.endpoint.trim() || !settings.name.trim()} onClick={() => void run(async () => {
          setSuggestions(await request<string[]>({ type: "providerModels", settings }));
        })}>{t("Load models from provider")}</button>
        {suggestions.length > 0 && <select aria-label={t("Model suggestions")} value="" onChange={e => patch({ model: e.target.value })}>
          <option value="" disabled>{t("Model suggestions")}</option>
          {suggestions.map(model => <option key={model} value={model}>{model}</option>)}
        </select>}
      </div>
      {snapshot.limitPolicy && <ConnectionAccess value={access} onChange={setAccess} />}
      {agentProfile && <label>{t("Context window in tokens (optional)")}
        <input type="number" min={1024} max={10000000} step={1} placeholder="1024 – 10000000"
          value={size ?? ""} aria-invalid={!validWindow}
          onChange={e => patch({ contextWindow: e.target.value === "" ? undefined : e.target.valueAsNumber })} />
      </label>}
      <p>{(replaceApi || needsAgent(access)) ? t("Agent credentials are stored in the system vault.") : t("Text chat only. No project files or commands.")} {t("Your provider may charge for usage.")}</p>
    </>}
    {!choosing && <>
      <div className="model-buttons">
        <button type="button" className="secondary-btn" onClick={tab === "api" ? done : reset}>{t("Cancel")}</button>
        <button type="button" className="secondary-btn" disabled={!valid} onClick={() => save(false)}>{t("Save connection")}</button>
        <button type="button" className="primary-btn" disabled={!valid} onClick={() => save(true)}>{t("Save and start chat")}</button>
      </div>
    </>}
    {busy && !signingIn && <p role="status">{t("Loading")}…</p>}
  </fieldset></>;
}

function AgentRequest({ prompt, threadId }: { prompt: AgentPrompt; threadId: string }) {
  const [values, setValues] = useState<Record<string,string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function answer(option?: string, answers?: Record<string,string>) {
    if (busy) return;
    setBusy(true);
    try { await request({ type:"agentAnswer", threadId, promptId:prompt.id, option, answers }); }
    catch (e) { setError((e as Error).message); setBusy(false); }
  }
  return <form className="approval-card acp-request" onSubmit={e => { e.preventDefault(); if (prompt.fields) void answer(undefined, values); }}
    onKeyDown={e => {
      if (e.key !== "Escape" || e.nativeEvent.isComposing) return;
      e.preventDefault();
      e.stopPropagation();
      void answer();
    }}>
    <PromptHeader summary={prompt.title} approval={!!prompt.options} disabled={busy} onStop={() => void answer()}>
      <small>{prompt.options ? t("Permission request") : t("Question form")}</small>
    </PromptHeader>
    <strong>{prompt.title}</strong>
    {prompt.details && <pre className="approval-cmd">{prompt.details}</pre>}
    {prompt.fields?.map(f => <label key={f.id}>{f.label}
      {f.choices ? <select required={f.required} value={values[f.id] ?? ""} onChange={e => setValues({...values,[f.id]:e.target.value})}>
        <option value="">{t("Select an option")}</option>
        {f.choices.map(c => <option key={c} value={c}>{f.type==="boolean" ? c==="true" ? t("Yes") : t("No") : c}</option>)}
      </select> : <input type={f.type==="string" ? "text" : "number"} step={f.type==="integer" ? 1 : "any"}
        required={f.required} value={values[f.id] ?? ""} onChange={e => setValues({...values,[f.id]:e.target.value})} />}
    </label>)}
    {error && <p className="inline-error" role="alert">{error}</p>}
    <div className="approval-actions">
      <button type="button" disabled={busy} className="approval-btn" onClick={() => void answer()}>{t("Stop run")}</button>
      {prompt.options?.map(opt => <button key={opt.optionId} type="button" disabled={busy}
        className={"approval-btn " + (opt.kind.startsWith("reject") ? "deny" : "allow")}
        onClick={() => void answer(opt.optionId)}>{t(opt.name)}</button>)}
      {prompt.fields && <button type="submit" className="approval-btn allow" disabled={busy}>{t("Send")}</button>}
    </div>
  </form>;
}

export function ModelComposer({ thread, drafts, open, snapshot }: { snapshot: WorkbenchSnapshot; thread: AgentThread; drafts: ComposerDrafts; open(): void }) {
  const info = thread.modelChat!;
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const text = useSyncExternalStore(drafts.subscribe, () => drafts.get(thread.id).text);
  const running = thread.status === "running";
  const paused = snapshot.providerAccounts.some(a => a.id === linkedAccountId(info.connection) && !a.enabled);
  async function send() {
    if (busy || running || paused || !text.trim()) return;
    setBusy(true); setError("");
    try {
      await request({ type: "sendModelChat", threadId: thread.id, text });
      if (drafts.get(thread.id).text === text) drafts.setText(thread.id, "", null);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  const stop = () => post({ type:"stopThread", threadId:thread.id });
  return <footer className="model-composer">
    {!!info.prompts?.length && <div className="acp-requests">{info.prompts.map(prompt =>
      <AgentRequest key={prompt.id} prompt={prompt} threadId={thread.id} />)}</div>}
    {info.activity && <div className="agent-activity" role="status">{info.activity}</div>}
    {(error || info.error) && <p className="inline-error" role="alert">{error || info.error}</p>}
    {info.disconnected || (paused && !running) ? <div className="model-buttons">
      <p>{paused ? t("Paused") : t("Connection removed. This chat is read-only.")}</p>
      <button type="button" className="secondary-btn" onClick={open}>{t("Choose connection")}</button>
    </div> : info.cloudSession ? <div className="model-buttons">
      <span>{info.loading ? t("Loading cloud chat…") : t("Cloud history is read-only.")}</span>
      <button className="secondary-btn" disabled={info.loading} onClick={() => void request({ type: "readClaudeCloud", threadId: thread.id })
        .catch(e => setError(e.message))}>{t("Refresh chat")}</button>
    </div> : <>
      <div className="model-compose-input">
        <textarea rows={3} value={text} placeholder={t("Message {0}", info.name)} aria-label={t("Message {0}", info.name)}
          onChange={e => drafts.setText(thread.id, e.target.value)} onKeyDown={e => {
            recallPrompt(e, drafts, thread.id, snapshot);
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); }
          }} />
        {running ? <button className="primary-btn" aria-label={t("Stop")} onClick={stop}><Icon name="stop" /></button>
          : <button className="primary-btn" disabled={busy || !text.trim()} aria-label={t("Send")} onClick={() => void send()}><Icon name="send" /></button>}
      </div>
      {!info.coding && <small>{t("Text chat only. No project files or commands.")}</small>}
    </>}
    {info.coding ? <>
      <button type="button" className="agent-folder" title={t("Connections")} onClick={open}>{info.name} · {info.cwd}</button>
      <AutopilotBar thread={thread} busy={busy} snapshot={{...snapshot, autopilotAvailable:true, canKeepAwake:false}}
        onStop={stop} onNotice={setError} onDraft={() => {}} />
    </> : <div className="model-composer-controls">
      <ExtensionMenu trusted />
      <button type="button" title={t("Connections")} onClick={open}>{info.name} · {info.cloudSession ? t("Cloud") : thread.model}</button>
      <LanguageSwitch />
    </div>}
  </footer>;
}
