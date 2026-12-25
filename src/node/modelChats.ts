import * as vscode from "vscode";
import { randomUUID } from "node:crypto";
import { t } from "../i18n";
import { codingProviders, type ModelAction, type ModelConnection, type BrowserProvider } from "../modelChat";
import { browserHosts, browserLogin, registerHuggingFace, refreshLogin, type Credential } from "./providerLogin";
import { codingProgram } from "./acpClient";
import { CodingChat, type StoredChat as Chat, type PilotChange } from "./codingChat";
import type { AgentThread, AgentThreadEvent, ThreadDetails, WorkbenchSnapshot } from "./types";
import { apiConnection, CONNECTION, SECRET, complete, listModels, type ChatLine } from "./modelApi";
import { claudeBinary, readClaude } from "./claudeSessions";
import { exportChat } from "./chatExport";
import { textStatistics, type TokenUsage, type ChatStatistics } from "../chatStatistics";

const CHAT = "octoai.chat.";
export const isModelChat = (id?: string | null) => typeof id === "string" && /^(?:model:|claude-cloud:)/.test(id);

type Frame = ModelAction | PilotChange | { type: "renameThread" | "deleteThread" | "stopThread" | "exportChat"; threadId: string; title?: string };
function makeThread(id: string, title: string, connection: ModelConnection, now: string): AgentThread {
  return {
    id, title, created_at: now, updated_at: now, status: "draft", model: connection.model,
    modelChat: { name: connection.name, connection: connection.id, location: connection.location },
    project_id: null, active_agent: null, preferred_agent: null, permission: "read_only", execution_backend: "host",
    reasoning: null, local_provider: null, local_base_url: null, original_agent: null, fallback_agent: null,
    limit_reset_at: null, switch_back: false, handoff_state: "", objective: "", decisions: "", progress: "",
    open_questions: "", next_actions: "", task_budget: { mode: "unlimited" },
  };
}

function event(threadId: string, turnId: string, role: ChatLine["role"], text: string): AgentThreadEvent {
  return { id: randomUUID(), thread_id: threadId, turn_id: turnId, role,
    kind: role === "user" ? "user_message" : "assistant_text", text, data: {}, ts: new Date().toISOString() };
}

export class ModelChats {
  private readonly counts = new WeakMap<AgentThreadEvent[], { length: number; statistics: ChatStatistics }>();
  private readonly coding = new Map<string,CodingChat>();
  private signingIn?: AbortController;
  private attempt?: string;
  private loginExpiry?: NodeJS.Timeout;
  private login?: { provider:BrowserProvider; id:string; credential:Credential; expires:number; };
  private readonly refreshing = new Map<string,Promise<string>>();
  private readonly chats = new Map<string, Chat>();
  private readonly working = new Map<string, AbortController>();
  private readonly discovered = new Map<string, vscode.LanguageModelChat>();
  private readonly closed = new AbortController();
  private cloudRead?: Promise<{ truncated: boolean }>;
  private initialized = false;

  constructor(private readonly context: vscode.ExtensionContext, private readonly changed: () => void) {}

  cancelSignIn(attempt: string) {
    if (this.attempt !== attempt) return;
    clearTimeout(this.loginExpiry);
    this.signingIn?.abort();
    this.login = undefined;
    this.attempt = undefined;
  }

  dispose() {
    clearTimeout(this.loginExpiry);
    this.login=undefined;
    this.signingIn?.abort();
    for (const agent of this.coding.values()) agent.dispose();
    this.closed.abort();
    for (const control of this.working.values()) control.abort();
  }

  private init() {
    if (this.initialized) return;
    this.initialized = true;
    const state = this.context.workspaceState;
    for (const key of state.keys?.() ?? []) {
      if (!key.startsWith(CHAT + "model:")) continue;
      const chat = state.get<Chat>(key);
      if (chat?.thread?.id && key === CHAT + chat.thread.id && Array.isArray(chat.events)) {
        if (chat.thread.status === "running") chat.thread.status = "paused";
        if (chat.pilot) {
          chat.pilot.config.enabled=false;
          chat.pilot.phase="off";
          chat.pilot.due_at=null;
        }
        this.chats.set(chat.thread.id, chat);
      }
    }
  }

  private connections() {
    const store = this.context.globalState;
    return (store?.keys?.() ?? []).filter(k => k.startsWith(CONNECTION)).flatMap(key => {
      const connection = store.get<ModelConnection>(key);
      return connection && key === CONNECTION + connection.id ? [connection] : [];
    });
  }

  decorate(snapshot: WorkbenchSnapshot): WorkbenchSnapshot {
    if (!snapshot.trusted) return snapshot;
    this.init();
    const connections = this.connections();
    const ids = new Set(connections.map(c => c.id));
    const extra = Array.from(this.chats.values(), ({ thread, pilot, events }) => {
      let cached = this.counts.get(events);
      if (!cached || cached.length !== events.length) {
        cached = { length: events.length, statistics: textStatistics(thread.id, events, !!thread.modelChat?.cloudSession) };
        this.counts.set(events, cached);
      }
      const info = { ...thread.modelChat!, statistics: cached.statistics };
      if (info.coding) {
        const runtime=this.coding.get(thread.id);
        const prompts=runtime?.prompts ?? [];
        return {...thread,autopilot_due:!!pilot?.due_at,autopilot_waiting:pilot?.phase==="help_wait",
          needs_approval:prompts.some(p=>!!p.options),needs_answer:prompts.some(p=>!!p.fields),
          modelChat:{...info,prompts,activity:runtime?.tool}};
      }
      const disconnected = !info.cloudSession && !info.connection.startsWith("vscode:") && !ids.has(info.connection);
      return { ...thread, modelChat: { ...info, disconnected } };
    }).sort((a,b) => b.updated_at.localeCompare(a.updated_at));
    const claudeCloudAvailable = !!claudeBinary();
    if (!extra.length && !connections.length && !claudeCloudAvailable) return snapshot;
    return { ...snapshot, threads: [...extra, ...snapshot.threads], modelConnections: connections, claudeCloudAvailable };
  }

  details(id: string): ThreadDetails | null {
    const chat = this.chats.get(id);
    const live=this.coding.get(id)?.live;
    return chat ? { events: live ? [...chat.events,live] : [...chat.events], autopilot:chat.pilot, activities: [], repos: [], turns: [], queued: [], cloudRuns: [], diff: null, applyResult: null, approvals: [] } : null;
  }

  private async save(chat: Chat) {
    await this.context.workspaceState.update(CHAT + chat.thread.id, chat);
    this.chats.set(chat.thread.id, chat);
    this.changed();
  }

  private async credential(profile: ModelConnection, signal: AbortSignal) {
    const name=SECRET+profile.id;
    const saved=await this.context.secrets.get(name);
    if (!profile.oauth) return saved ?? "";
    if (!saved || profile.endpoint!==browserHosts[profile.oauth].endpoint || profile.protocol!=="openai") throw new Error(t("Sign in again"));
    const pending=this.refreshing.get(name);
    if (pending) return pending;
    const work=(async()=>{
      const current=JSON.parse(saved) as Credential;
      const next=await refreshLogin(current,signal);
      if (next!==current && await this.context.secrets.get(name)===saved) await this.context.secrets.store(name,JSON.stringify(next));
      return next.key;
    })();
    this.refreshing.set(name,work);
    try {return await work;} finally {this.refreshing.delete(name);}
  }

  private async listCloud() {
    const { sessions, truncated } = await readClaude(undefined, this.closed.signal);
    if (!sessions) throw new Error(t("Could not load cloud chats."));
    const seen = new Set<string>();
    for (const row of sessions) {
      const id = "claude-cloud:" + row.id;
      seen.add(id);
      const thread = makeThread(id, row.title, { name: "Claude Code", model: "Cloud", id: row.id,
        protocol: "anthropic", endpoint: "", location: "cloud" }, row.updated);
      thread.status = row.active ? "running_in_cloud" : "review";
      thread.modelChat!.cloudSession = true;
      const previous = this.chats.get(id);
      if (previous) Object.assign(thread.modelChat!, previous.thread.modelChat);
      this.chats.set(id, { thread, events: previous?.events ?? [] });
    }
    if (!truncated) for (const id of this.chats.keys()) {
      if (id.startsWith("claude-cloud:") && !seen.has(id)) this.chats.delete(id);
    }
    this.changed();
    return { truncated: !!truncated };
  }

  async loadCloudChat(id: string) {
    if (!vscode.workspace.isTrusted || !id.startsWith("claude-cloud:")) return;
    const chat = this.chats.get(id);
    if (!chat || chat.thread.modelChat?.loading) return;
    const info = chat.thread.modelChat!;
    info.loading = true;
    info.error = undefined;
    this.changed();
    try {
      const result = await readClaude(info.connection, this.closed.signal);
      const current = this.chats.get(id);
      if (current && result.events) current.events = result.events;
    } catch (error) { info.error = (error as Error).message; }
    finally {
      const current = this.chats.get(id);
      if (current) { current.thread.modelChat!.loading = false; current.thread.modelChat!.error = info.error; }
      this.changed();
    }
  }

  async handle(action: Frame, editorId: string | null | undefined, open: (id: string) => void) {
    if (!vscode.workspace.isTrusted) throw new Error(t("Trust this workspace to edit chat settings."));
    this.init();
    const store = this.context.globalState;
    const secret = this.context.secrets;
    switch (action.type) {
      case "cancelSignIn": return this.cancelSignIn(action.attempt);
      case "browserSignIn": {
        const provider=action.provider;
        if (!Object.hasOwn(browserHosts,provider) || !action.attempt) throw new Error(t("Connection unavailable."));
        if (this.signingIn || this.login) throw new Error(t("Finish or cancel the sign-in in the other window first."));
        if (vscode.env.remoteName) throw new Error(t("Open a local VS Code window to sign in through your browser."));
        this.attempt = action.attempt;
        const control=this.signingIn=new AbortController();
        this.login=undefined;
        try {
          let clientId="";
          if (provider==="huggingface") {
            clientId=action.clientId?.trim() || store.get<string>("octoai.hfClientId") || await registerHuggingFace(control.signal);
            if (!/^[\w.-]{3,256}$/.test(clientId)) throw new Error(t("Invalid client ID."));
          }
          const credential=await browserLogin(provider,clientId,url=>vscode.env.openExternal(vscode.Uri.parse(url)),control.signal);
          if (clientId) await store.update("octoai.hfClientId",clientId);
          const models=await listModels({...browserHosts[provider],protocol:"openai",key:credential.key,model:"list"}, 20000, control.signal).catch(()=>[]);
          control.signal.throwIfAborted();
          const id=randomUUID();
          this.login={id,provider,credential,expires:Date.now()+600000};
          this.loginExpiry = setTimeout(() => { this.login = undefined; }, 600000);
          this.loginExpiry.unref();
          return {id,models};
        } finally {this.signingIn=undefined;}
      }
      case "saveBrowserModel": {
        const auth=this.login;
        if (!auth || auth.id!==action.loginId || auth.expires<Date.now()) throw new Error(t("Sign in again"));
        const host=browserHosts[auth.provider];
        const old=action.replace ? this.connections().find(c=>c.id===action.replace && c.oauth===auth.provider) : undefined;
        if (action.replace && !old) throw new Error(t("Connection unavailable."));
        const id=old?.id??randomUUID();
        const profile=apiConnection({...host,key:"",protocol:"openai",model:old?.model??action.model},id);
        await secret.store(SECRET+id,JSON.stringify(auth.credential));
        if (!old) {
          try {await store.update(CONNECTION+id,{...profile,oauth:auth.provider});}
          catch(e){await secret.delete(SECRET+id);throw e;}
        }
        clearTimeout(this.loginExpiry);
        this.login=undefined;
        this.changed();
        return id;
      }
      case "detectTextModels":
        return Promise.all([["Ollama",11434],["LM Studio",1234]].map(async ([name,port])=>{
          const endpoint="http://127.0.0.1:"+port+"/v1";
          const models=await listModels({name:String(name),endpoint,protocol:"openai",key:"",model:"list"},2500).catch(()=>[]);
          return {name,endpoint,models};
        }));
      case "codingStatus":
        return Object.keys(codingProviders).filter(k=>codingProgram(k as keyof typeof codingProviders));
      case "codingLogin":
      case "codingChat": {
        const provider=action.provider;
        const program=codingProgram(provider,action.type==="codingLogin");
        const {name}=codingProviders[provider];
        if (!program) throw new Error(t("Install {0} first.",name));
        if (action.type==="codingLogin") {
          const term=vscode.window.createTerminal({name:t("{0} Sign In",name),shellPath:program.bin,shellArgs:program.args});
          term.show(true);return;
        }
        const folders=vscode.workspace.workspaceFolders?.filter(f=>f.uri.scheme==="file")??[];
        if (!folders.length) throw new Error(t("Open a trusted local project folder first."));
        const folder=folders.length===1 ? folders[0] : await vscode.window.showWorkspaceFolderPick();
        if (!folder || folder.uri.scheme!=="file") return;
        const id="model:"+randomUUID();
        const thread=makeThread(id,name,{name,model:"ACP",id:"acp:"+provider,endpoint:"",protocol:"vscode",location:"local"},new Date().toISOString());
        Object.assign(thread.modelChat!,{coding:provider,cwd:folder.uri.fsPath});
        thread.permission="workspace_write";
        await this.save({thread,events:[]});
        open(id);return true;
      }
      case "providerModels": return listModels(action.settings);
      case "vscodeModels": {
        const models = await vscode.lm.selectChatModels();
        this.discovered.clear();
        return models.map(model => {
          const id = "vscode:" + JSON.stringify([model.vendor, model.id]);
          this.discovered.set(id, model);
          return { id, name: model.vendor, model: model.id, label: model.name };
        });
      }
      case "addModelConnection": {
        const id = randomUUID();
        const connection = apiConnection(action.settings, id);
        const key = action.settings.key.trim();
        if (key) await secret.store(SECRET + id, key);
        try { await store.update(CONNECTION + id, connection); }
        catch (err) { if (key) await secret.delete(SECRET + id); throw err; }
        this.changed();
        return id;
      }
      case "replaceModelKey":
      case "removeModelConnection": {
        const profile = this.connections().find(c => c.id === action.id);
        if (!profile || profile.protocol === "vscode") throw new Error(t("Connection unavailable."));
        if (action.type === "removeModelConnection") {
          await secret.delete(SECRET + profile.id);
          await store.update(CONNECTION + profile.id, undefined);
        } else {
          if (profile.oauth || !action.key.trim()) throw new Error(t("Enter an API key."));
          await secret.store(SECRET + profile.id, action.key.trim());
        }
        this.changed();
        return;
      }
      case "listClaudeCloud":
        return this.cloudRead ??= this.listCloud().finally(() => { this.cloudRead = undefined; });
      case "newModelChat": {
        const lm = this.discovered.get(action.id);
        const connection: ModelConnection | undefined = lm
          ? { id: action.id, name: lm.vendor, endpoint: "", model: lm.id, protocol: "vscode", location: "cloud" }
          : this.connections().find(c => c.id === action.id);
        if (!connection) throw new Error(t("Connection unavailable."));
        const id = "model:" + randomUUID();
        const thread = makeThread(id, connection.name + " · " + connection.model, connection, new Date().toISOString());
        await this.save({ thread, events: [] });
        open(id);
        return;
      }
    }
    const id = action.threadId;
    const chat = this.chats.get(id);
    if (!chat) throw new Error(t("This chat is no longer available."));
    if (action.type === "readClaudeCloud" && editorId === id) return this.loadCloudChat(id);
    if (action.type === "exportChat") {
      const events = [...chat.events];
      return exportChat({
        listAgentThreads: async () => [chat.thread],
        listThreadEvents: async (_, page) => {
          const end = page?.before ? events.findIndex(e => e.id === page.before) : events.length;
          return events.slice(Math.max(0, end - (page?.limit ?? events.length)), end);
        },
      }, id, async () => undefined);
    }
    if (chat.thread.modelChat?.cloudSession) throw new Error(t("Cloud history is read-only."));
    if (chat.thread.modelChat?.coding) {
      const trusted=()=>vscode.workspace.isTrusted && !!vscode.workspace.workspaceFolders?.some(
        folder=>folder.uri.scheme==="file" && folder.uri.fsPath===chat.thread.modelChat?.cwd);
      let agent=this.coding.get(id);
      if (action.type==="deleteThread" || action.type==="renameThread") {
        if (agent?.busy || chat.pilot?.due_at) throw new Error(t("Stop the task before editing a message."));
        agent?.dispose();this.coding.delete(id);
      } else {
        if (action.type==="stopThread") return agent?.stop();
        if (id!==editorId || !trusted()) throw new Error(t("Open a trusted local project folder first."));
        if (!agent) {
          agent=new CodingChat(chat,()=>this.save(chat),this.changed,trusted);
          this.coding.set(id,agent);
        }
        if (action.type==="agentAnswer") return agent.answer(action.promptId,action.option,action.answers);
        if (action.type==="setAutopilot" || action.type==="editAutopilot") return agent.configure(action);
        if (action.type==="sendModelChat") {
          if (agent.busy || !action.text.trim()) throw new Error(t("Wait for this turn to finish before resuming."));
          void agent.send(action.text.trim()).catch(()=>this.changed());
          return;
        }
        throw new Error(t("Connection unavailable."));
      }
    }
    if (action.type === "stopThread") { this.working.get(id)?.abort(); return; }
    if (this.working.has(id)) throw new Error(t("Stop the task before editing a message."));
    if (action.type === "deleteThread") {
      await this.context.workspaceState.update(CHAT + id, undefined);
      this.chats.delete(id);
      this.changed();
      return;
    }
    if (action.type === "renameThread") {
      const title = action.title?.trim();
      if (!title || title.length > 200) throw new Error(t("Use a session name between 1 and 200 characters."));
      await this.save({ ...chat, thread: { ...chat.thread, title } });
      return;
    }
    if (action.type !== "sendModelChat" || id !== editorId || !action.text.trim()) throw new Error(t("Open this chat to send a message."));
    const control = new AbortController();
    this.working.set(id, control);
    try {
      const info = chat.thread.modelChat!;
      const connection = this.connections().find(c => c.id === info.connection);
      if (!connection && !info.connection.startsWith("vscode:")) throw new Error(t("Connection unavailable."));
      const user = event(id, randomUUID(), "user", action.text.trim());
      const thread = { ...chat.thread, updated_at: user.ts, modelChat: { ...info, error: undefined } };
      if (!chat.events.length) {
        thread.title = user.text!.replace(/\s+/g," ").slice(0, 76);
        thread.objective = user.text!.slice(0, 2048);
      }
      thread.status = "running";
      const next = { thread, events: [...chat.events, user] };
      await this.save(next);
      // Keep the published status "running" until the final state has been persisted.
      void this.run({ thread: {...thread, modelChat: {...thread.modelChat}}, events: [...next.events] }, connection, control);
    } catch (error) { this.working.delete(id); throw error; }
  }

  private async run(chat: Chat, connection: ModelConnection | undefined, control: AbortController) {
    const { thread, events } = chat;
    const info = thread.modelChat!;
    const timeout = setTimeout(() => control.abort("timeout"), 180000);
    const signal = control.signal;
    const rows = events.filter((e,i) => e.role === "assistant" || i === events.length - 1 || events[i+1]?.role === "assistant");
    const lines: ChatLine[] = rows.map(e => ({ role: e.role === "user" ? "user" : "assistant", content: e.text! }));
    try {
      let text = "";
      let usage: TokenUsage | undefined;
      if (connection) {
        const key = await this.credential(connection,signal);
        signal.throwIfAborted();
        text = await complete(connection, key ?? "", lines, signal, counts => { usage = counts; });
      } else {
        const token = new vscode.CancellationTokenSource();
        signal.addEventListener("abort", () => token.cancel(), { once: true });
        try {
          const models = await vscode.lm.selectChatModels({ vendor: info.name, id: thread.model! });
          const model = models.find(m => m.id === thread.model && m.vendor === info.name);
          if (!model) throw new Error();
          signal.throwIfAborted();
          const response = await model.sendRequest(lines.map(m => m.role === "user"
            ? vscode.LanguageModelChatMessage.User(m.content) : vscode.LanguageModelChatMessage.Assistant(m.content)), {}, token.token);
          for await (const chunk of response.text) text += chunk;
        } catch { throw new Error(t("VS Code could not use this model. Check access and quota.")); }
        finally { token.dispose(); }
      }
      signal.throwIfAborted();
      if (!text.trim()) throw new Error(t("The provider returned no text. Check the model and protocol."));
      const reply = event(thread.id, events.at(-1)!.turn_id, "assistant", text);
      if (usage) reply.data = { usage };
      events.push(reply);
      thread.status = "review";
    } catch (error) {
      thread.status = signal.aborted && signal.reason !== "timeout" ? "paused" : "failed";
      info.error = signal.aborted ? (signal.reason === "timeout" ? t("Request timed out.") : t("Stopped")) : (error as Error).message;
    } finally {
      clearTimeout(timeout);
      thread.updated_at = new Date().toISOString();
      try { await this.context.workspaceState.update(CHAT + thread.id, chat); }
      catch { info.error = t("Could not save this reply."); }
      this.working.delete(thread.id);
      this.chats.set(thread.id, chat);
      this.changed();
    }
  }
}
