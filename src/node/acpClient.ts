import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { Writable, Readable } from "node:stream";
import { accessSync, constants, lstatSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { ClientConnection, RequestPermissionRequest, CreateElicitationRequest, CreateElicitationResponse } from "@agentclientprotocol/sdk" with { "resolution-mode": "import" };
import { codingProviders, type AgentPrompt, type CodingProvider } from "../modelChat";
import type { AutopilotConfig } from "./types";
import { t } from "../i18n";

// Never accept executable names, shell fragments or CLI arguments from the webview.
export function codingProgram(id: CodingProvider, login = false) {
  if (!Object.hasOwn(codingProviders, id)) throw new Error(t("Connection unavailable."));
  const cmd = login && id === "mistral" ? "vibe" : codingProviders[id].command;
  const args = login ? id === "google" ? ["acp","--login"] : id === "kimi" ? ["login"] : []
    : id === "mistral" ? [] : ["acp"];
  const dirs = [...(process.env.PATH ?? "").split(path.delimiter), path.join(homedir(),".local","bin"),
    path.join(homedir(),".kimi","bin"), path.join(homedir(),".antigravity","bin")];
  for (const dir of dirs) {
    if (!path.isAbsolute(dir)) continue;
    const bin = path.join(dir, cmd + (process.platform === "win32" ? ".exe" : ""));
    try {
      accessSync(bin, constants.X_OK);
      if (lstatSync(realpathSync(bin)).isFile()) return { bin, args };
    } catch { /* Continue with the next PATH entry. */ }
  }
}

function inside(cwd: string, file: string) {
  if (!path.isAbsolute(file) || file.split(/[\\/]/).some(part => part === ".." || part === ".")) return false;
  const rel = path.relative(cwd,file);
  if (!rel || path.isAbsolute(rel)) return false;
  try {
    let at = cwd;
    for (const part of rel.split(path.sep)) {
      if (part.startsWith(".") || /:|[. ]$/.test(part)) return false;
      at = path.join(at,part);
      if (lstatSync(at).isSymbolicLink()) return false;
    }
    const real = path.relative(realpathSync(cwd), realpathSync(file));
    const stat = lstatSync(file);
    return !!real && !real.startsWith("..") && !path.isAbsolute(real) && stat.isFile() && stat.nlink === 1;
  } catch { return false; }
}

export function automaticPermission(req: RequestPermissionRequest, cwd: string, mode: AutopilotConfig["approval_mode"]) {
  const {toolCall: tool, options} = req;
  if (mode === "deny") return options.find(o => o.kind === "reject_once")?.optionId ?? null;
  if (!mode || mode === "ask" || (tool.kind !== "read" && tool.kind !== "edit") ||
      (mode !== "read_edit" && mode !== tool.kind)) return;
  const input = tool.rawInput as Record<string, unknown> | undefined;
  const file = input?.file_path ?? input?.path ?? input?.filePath;
  const allowed = ["path", "file_path", "filePath", ...(tool.kind === "read" ? ["offset","limit"] : ["content","old_string","new_string","replace_all"])];
  if (!input || typeof file !== "string" || !inside(cwd,file) ||
      Object.entries(input).some(([k,v]) => !allowed.includes(k) || !["string","boolean","number"].includes(typeof v))
      || [input.path,input.file_path,input.filePath].some(p=>p !== undefined && p !== file)
      || tool.locations?.some(loc=>loc.path !== file)) return;
  return options.find(o=>o.kind==="allow_once")?.optionId;
}

type Answer = { option?: string; answers?: Record<string,string> };
type Hooks = {
  config(): AutopilotConfig | undefined;
  publish(prompts: AgentPrompt[], activity?: string): void;
  log(reason: string, message: string): void;
  stream(text: string): void;
};

export class AcpClient {
  private idle?: NodeJS.Timeout;
  private connection?: ClientConnection;
  private proc?: ChildProcessWithoutNullStreams;
  private session?: string;
  private hooks?: Hooks;
  private pending = new Map<string,{ prompt: AgentPrompt; resolve: (value: Answer)=>void; refresh: ()=>void }>();
  constructor(readonly provider: CodingProvider, readonly cwd: string, private readonly resolveProgram = codingProgram) {}

  close() {
    clearTimeout(this.idle);
    this.cancelPending();
    this.connection?.close();
    this.proc?.kill();
    this.connection = this.proc = this.session = undefined;
  }

  private cancelPending() { for (const question of [...this.pending.values()]) question.resolve({}); }
  answer(id: string, data: Answer) {
    const item = this.pending.get(id);
    if (!item) throw new Error(t("This request is no longer active."));
    item.resolve(data);
  }
  refresh() { for (const item of [...this.pending.values()]) item.refresh(); }
  private publish(activity?: string) {
    this.hooks?.publish([...this.pending.values()].map(q=>q.prompt),activity);
  }
  private ask(prompt: AgentPrompt, signal: AbortSignal, automatic: () => Answer | undefined) {
    return new Promise<Answer>(resolve => {
      const stop = () => finish({});
      const finish = (answer: Answer) => {
        if (!this.pending.delete(prompt.id)) return;
        signal.removeEventListener("abort",stop);
        this.publish();
        resolve(answer);
      };
      const refresh = () => { const auto = automatic(); if (auto) finish(auto); };
      this.pending.set(prompt.id, {prompt,resolve:finish,refresh});
      if (signal.aborted) return stop();
      signal.addEventListener("abort",stop,{once:true});
      refresh();
      if (this.pending.has(prompt.id)) this.publish();
    });
  }

  private async permission(params: RequestPermissionRequest, signal: AbortSignal) {
    const cancelled = { outcome: { outcome:"cancelled" as const } };
    if (!this.hooks || params.sessionId !== this.session) return cancelled;
    const {toolCall,options} = params;
    const title = toolCall.title || toolCall.name || t("Permission request");
    const details = JSON.stringify(toolCall.rawInput ?? toolCall.locations ?? "",null,2).slice(0,8000);
    const {option} = await this.ask({id:randomUUID(),title,details,options},signal,()=>{
      const value = automaticPermission(params, this.cwd, this.hooks?.config()?.approval_mode);
      if (value === undefined) return;
      this.hooks?.log(value === null || this.hooks.config()?.approval_mode === "deny" ? "denied" : "approved",title);
      return {option:value ?? undefined};
    });
    return option && options.some(o=>o.optionId === option)
      ? {outcome:{outcome:"selected" as const,optionId:option}} : cancelled;
  }

  private async form(params: CreateElicitationRequest, signal: AbortSignal): Promise<CreateElicitationResponse> {
    if (!this.hooks || params.mode !== "form" || !("sessionId" in params) || params.sessionId !== this.session)
      return {action:"cancel"};
    const schema = params.requestedSchema as { properties?: Record<string,{type:string;title?:string;enum?:string[];format?:string}>; required?:string[] };
    const fields = Object.entries(schema?.properties ?? {}).map(([id,f])=>({
      id, label:f.title || id, type:f.type, required:!!schema.required?.includes(id),
      choices:f.type==="boolean" ? ["true","false"] : f.enum,
    }));
    if (!fields.length || fields.some(f=>!["string","boolean","number","integer"].includes(f.type) ||
        /secret|password|token|key|парол|секрет/i.test(f.id+" "+f.label))) return {action:"decline"};
    const {answers} = await this.ask({id:randomUUID(),title:params.message,fields},signal,()=>{
      const cfg=this.hooks?.config();
      if (!cfg?.skip_questions) return;
      if (fields.length !== 1 || fields[0].type !== "string" || fields[0].choices) return;
      this.hooks?.log("skip",cfg.skip_prompt);
      return {answers:{[fields[0].id]:cfg.skip_prompt}};
    });
    if (!answers) return {action:"decline"};
    const content: Record<string,string|boolean|number> = Object.create(null);
    for (const f of fields) {
      const v = answers[f.id];
      if (!v && !f.required) continue;
      if (!v || typeof v!=="string" || (f.choices && !f.choices.includes(v))) return {action:"decline"};
      if (f.type==="integer" && !Number.isSafeInteger(Number(v)) ||
        f.type==="number" && !Number.isFinite(Number(v))) return {action:"decline"};
      content[f.id] = f.type==="string" ? v : f.type==="boolean" ? v==="true" : Number(v);
    }
    return {action:"accept",content};
  }

  async send(text: string, previous: string | undefined, history: string, hooks: Hooks, signal: AbortSignal) {
    clearTimeout(this.idle);
    let body="", progress=false, unfinished=false;
    const stop = () => {
      if (this.session) void this.connection?.agent.notify("session/cancel",{sessionId:this.session}).catch(()=>{});
      this.cancelPending();
      const proc = this.proc;
      if (proc) setTimeout(()=> { if (proc===this.proc) this.close(); },800).unref();
    };
    signal.throwIfAborted();
    signal.addEventListener("abort",stop,{once:true});
    try {
      let context = "";
      if (!this.connection || this.connection.signal.aborted) {
        this.close();
        const program = this.resolveProgram(this.provider);
        if (!program) throw new Error(t("Install {0} first.",codingProviders[this.provider].name));
        const sdk = await import("@agentclientprotocol/sdk");
        signal.throwIfAborted();
        const proc = this.proc = spawn(program.bin,program.args,{cwd:this.cwd,windowsHide:true,stdio:"pipe"});
        proc.stderr.resume();
        proc.on("error",()=>{ if (this.proc===proc) this.close(); });
        proc.stdin.on("error",()=>{});
        const app = new sdk.ClientApp()
          .onRequest("session/request_permission",ctx=>this.permission(ctx.params,ctx.signal))
          .onRequest("elicitation/create",ctx=>this.form(ctx.params,ctx.signal))
          .onNotification("session/update",({params})=>{
            if (this.session === params.sessionId && this.proc === proc) this.update?.(params.update);
          });
        const cx = this.connection = app.connect(sdk.ndJsonStream(Writable.toWeb(proc.stdin),Readable.toWeb(proc.stdout) as any));
        const agent = cx.agent;
        const timer = setTimeout(()=>cx.close(),45000);
        try {
          const info = await agent.request("initialize",{protocolVersion:sdk.PROTOCOL_VERSION,
            clientCapabilities:{elicitation:{form:{}}},clientInfo:{name:"octoai-infinite",version:"0.9.11"}});
          if (previous && info.agentCapabilities?.loadSession) {
            try {
              await agent.request("session/load",{cwd:this.cwd,sessionId:previous,mcpServers:[]});
              this.session = previous;
            } catch (error) {
              // Only recover from a missing session. Never replay a failed prompt.
              if (!(error instanceof sdk.RequestError) || error.code !== -32002 ||
                (error.data as {sessionId?:string} | undefined)?.sessionId !== previous) throw error;
            }
          }
          if (!this.session) {
            const result = await agent.request("session/new",{cwd:this.cwd,mcpServers:[]});
            this.session = result.sessionId;
            context = history;
          }
        } finally { clearTimeout(timer); }
      }
      signal.throwIfAborted();
      this.hooks = hooks;
      this.update = u=>{
        if (u.sessionUpdate === "agent_message_chunk" && u.content.type === "text") {
          body+=u.content.text;
          hooks.stream(body);
        } else if (u.sessionUpdate === "tool_call" || u.sessionUpdate === "tool_call_update") {
          if (u.status==="completed") progress=true;
          if (u.title) this.publish(u.title);
        } else if (u.sessionUpdate==="plan") {
          unfinished=u.entries.some(e=>e.status!=="completed");
        }
      };
      const sessionId=this.session!;
      const result = await this.connection.agent.request("session/prompt",{
        sessionId,prompt:[{type:"text",text:context+text}],
      });
      signal.throwIfAborted();
      if (result.stopReason !== "end_turn") throw new Error(t("Agent stopped before completing the reply."));
      return {body,progress,unfinished,sessionId};
    } catch (e) {
      this.close();
      if (signal.aborted) throw signal.reason;
      if (!this.resolveProgram(this.provider)) throw e;
      throw new Error(t("Could not complete the ACP request. Check the program, sign-in and model access."));
    } finally {
      signal.removeEventListener("abort",stop);
      this.cancelPending();
      this.hooks=undefined;
      this.update=undefined;
      if (this.connection) {
        this.idle=setTimeout(()=>this.close(), 15*60_000);
        this.idle.unref();
      }
    }
  }
  private update?: (u: import("@agentclientprotocol/sdk", {with:{"resolution-mode":"import"}}).SessionUpdate)=>void;
}
