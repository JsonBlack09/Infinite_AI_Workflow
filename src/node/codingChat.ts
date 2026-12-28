import { randomUUID } from "node:crypto";
import { t } from "../i18n";
import { assistantMessageText, taskSignals } from "../chatMessage";
import type { AgentPrompt } from "../modelChat";
import type { AgentThread, AgentThreadEvent, AutopilotConfig, AutopilotState } from "./types";
import { AcpClient } from "./acpClient";

export type StoredChat = { thread: AgentThread; events: AgentThreadEvent[]; sessionId?: string; pilot?: AutopilotState };
export type PilotChange = { type:"setAutopilot"; threadId:string; config:AutopilotConfig; resume?:boolean }
  | { type:"editAutopilot"; threadId:string; editing:boolean };

function active(state?: AutopilotState) {
  return state?.config.enabled && (!state.config.until || Date.parse(state.config.until)>Date.now()) ? state.config : undefined;
}

export function nextStep(state: AutopilotState, body: string, automatic: boolean, progress: boolean, unfinished: boolean) {
  const cfg=active(state);
  if (!cfg) return state.config.enabled ? "expired" : "off";
  if (!cfg.follow_up) return "ready";
  const clean=assistantMessageText({text:body,data:{}});
  const signal=clean===body ? "" : body.trimEnd().split("\n").at(-1)?.trim();
  if (signal===taskSignals.done && cfg.strategy!=="always") return "completed";
  const blocked=signal===taskSignals.blocked;
  state.stalls=automatic && !progress ? state.stalls+1 : 0;
  if (blocked && cfg.on_blocked==="wait") return "help_wait";
  if (cfg.guard && state.stalls>=cfg.stop_after) return blocked ? "help_wait" : "stalled";
  if (cfg.guard && state.stalls===cfg.change_after) return blocked ? "help_change" : "change";
  if (blocked) return "help";
  if (cfg.strategy==="smart" && signal!==taskSignals.continue && !unfinished) return "review";
  return "continue";
}

export class CodingChat {
  private timer?: NodeJS.Timeout;
  private editingUntil=0;
  private control?: AbortController;
  private client: AcpClient;
  private pending:AgentPrompt[]=[];
  private activity?:string;
  private streaming?:AgentThreadEvent;
  constructor(private chat: StoredChat, private persist:()=>Promise<void>, private changed:()=>void,
    private trusted:()=>boolean, client?: AcpClient) {
    const info=chat.thread.modelChat!;
    this.client=client ?? new AcpClient(info.coding!,info.cwd!);
  }
  get busy() {return !!this.control;}
  get live() {return this.streaming;}
  get prompts() { return this.pending; }
  get tool() { return this.activity; }
  answer(id:string,option?:string,answers?:Record<string,string>) {
    if (option === undefined && answers === undefined) {
      if (!this.pending.some(prompt => prompt.id === id)) return;
      return this.stop();
    }
    this.client.answer(id,{option,answers});
  }
  dispose() {
    clearTimeout(this.timer);
    this.control?.abort();
    this.client.close();
  }
  private halt(reason:string) {
    clearTimeout(this.timer);
    const p=this.chat.pilot;
    if (p) {p.config.enabled=false;p.phase=reason;p.due_at=null;}
  }
  async stop() {
    this.halt("stopped");
    this.control?.abort();
    if (!this.busy) await this.persist();
    this.changed();
  }
  async configure(change:PilotChange) {
    const old=this.chat.pilot;
    if (change.type==="editAutopilot") {
      this.editingUntil=change.editing ? Date.now()+35000 : 0;
      if (old?.due_at) this.arm();
      return;
    }
    const cfg={...change.config,keep_awake:false};
    if (![cfg.enabled, cfg.follow_up, cfg.skip_questions, cfg.guard].every(flag=>typeof flag==="boolean") ||
      !["smart","always","until_done"].includes(cfg.strategy) ||
      !["continue","wait"].includes(cfg.on_blocked??"continue") ||
      !["ask","read","edit","read_edit","deny"].includes(cfg.approval_mode??"ask") ||
      (cfg.enabled && !cfg.skip_questions && !cfg.follow_up && (cfg.approval_mode??"ask")==="ask") ||
      [cfg.skip_prompt,cfg.continue_prompt,cfg.change_prompt,cfg.help_prompt??cfg.continue_prompt].some(
        text=>typeof text!=="string" || !text.trim() || Buffer.byteLength(text)>16384 || text.includes("\0") || text.includes("<octoai-attachments>")) ||
      !Number.isInteger(cfg.delay_secs) || cfg.delay_secs<0 || cfg.delay_secs>86400 ||
      !Number.isSafeInteger(cfg.change_after) || !Number.isSafeInteger(cfg.stop_after) ||
      (cfg.max_runs!==null && (!Number.isInteger(cfg.max_runs)||cfg.max_runs<1)) ||
      (cfg.guard && !(cfg.change_after>0 && cfg.stop_after>cfg.change_after)) ||
      (cfg.enabled && cfg.until && !(Date.parse(cfg.until)>Date.now()))) throw new Error(t("Check the Autopilot settings."));
    if (change.resume && (this.busy || !cfg.enabled || !cfg.follow_up)) throw new Error(t("Wait for this turn to finish before resuming."));
    const p:AutopilotState=old?.config.enabled ? {...old,config:cfg}
      : {config:cfg,phase:this.busy?"working":"ready",runs:0,stalls:0,due_at:null};
    clearTimeout(this.timer);
    this.chat.pilot=p;
    this.editingUntil=0;
    if (!cfg.enabled) this.halt("off");
    else if (change.resume) {
      p.stalls=0;
      this.schedule("continue",0);
    } else if (p.due_at || p.phase==="help_wait") {
      if (!cfg.follow_up) {p.phase="ready";p.due_at=null;}
      else if (p.phase.startsWith("help")) {
        const waiting=cfg.on_blocked==="wait" || cfg.guard && p.stalls>=cfg.stop_after;
        this.schedule(waiting?"help_wait":cfg.guard && p.stalls===cfg.change_after?"help_change":"help");
      } else this.schedule(p.phase);
    }
    try { await this.persist(); }
    catch (error) {
      this.chat.pilot=old;
      this.arm();
      throw error;
    }
    this.client.refresh();
    this.arm();
  }

  private schedule(reason:string, delay?:number) {
    const p=this.chat.pilot!;
    p.phase=reason;p.due_at=null;
    if (["ready","off","help_wait"].includes(reason)) return;
    if (!["help","help_change","change","continue"].includes(reason)) return this.halt(reason);
    if (p.config.max_runs!==null && p.runs>=p.config.max_runs) return this.halt("limit");
    p.due_at=new Date(Date.now()+(delay??p.config.delay_secs)*1000).toISOString();
  }
  private arm() {
    clearTimeout(this.timer);
    const p=this.chat.pilot;
    if (!p?.due_at || this.busy) return;
    const expires=p.config.until ? Date.parse(p.config.until) : Infinity;
    const due=Math.min(expires,Math.max(Date.parse(p.due_at),this.editingUntil));
    this.timer=setTimeout(()=>{
      if (this.busy || !p.due_at || p!==this.chat.pilot) return;
      if (!active(p) || !this.trusted()) {
        this.halt("expired");
        void this.persist().catch(()=>this.changed());
        return;
      }
      const c=p.config;
      const text=p.phase==="help" ? c.help_prompt : p.phase.includes("change") ? c.change_prompt : c.continue_prompt;
      void this.send(text||c.continue_prompt,true).catch(()=>{this.halt("failed");this.changed();});
    },Math.max(0,due-Date.now()));
    this.timer.unref();
  }

  async send(text:string, automatic=false) {
    if (this.busy || !text.trim() || !this.trusted()) throw new Error(t("Open this chat to send a message."));
    clearTimeout(this.timer);
    const {events,thread}=this.chat;
    const info=thread.modelChat!;
    const p=this.chat.pilot;
    const turn=randomUUID();
    const make=(role:string,kind:string,text:string,data={})=>({
      id:randomUUID(),thread_id:thread.id,turn_id:turn,kind,role,text,data,ts:new Date().toISOString(),
    });
    const log=(reason:string,message:string)=>{ events.push(make("app","autopilot",message,{reason}));this.changed(); };
    const previous=events.filter(e=>e.role==="user"||e.role==="assistant").slice(-16);
    const history=previous.length ? "Earlier chat messages for context only:\n"+JSON.stringify(previous.map(e=>[e.role,e.text])).slice(-24000)+"\n\nCurrent request:\n" : "";
    const control=this.control=new AbortController();
    info.error=undefined;
    thread.status="running";
    thread.updated_at=new Date().toISOString();
    if (automatic && p) {p.runs++;log(p.phase,text);}
    else {
      if (p) p.stalls=0;
      if (!events.length) {thread.title=text.replace(/\s+/g," ").slice(0,76);thread.objective=text.slice(0,2048);}
      events.push(make("user","user_message",text));
    }
    if (p) {p.due_at=null;if (p.config.enabled) p.phase="working";}
    try {
      await this.persist();
      const cfg=active(this.chat.pilot);
      const instructions=[
        cfg?.follow_up && "End your final reply with exactly one standalone status line. [[OCTOAI:CONTINUE]] if work remains, [[OCTOAI:DONE]] if complete, or [[OCTOAI:BLOCKED]] if you cannot proceed without user input.",
        cfg?.skip_questions && "For routine questions, follow these instructions without asking for input: "+cfg.skip_prompt,
        cfg?.approval_mode==="deny" && "Permission requests will be declined. Try a different approach within existing access.",
      ].filter(Boolean);
      let lastPaint=0;
      const reply=await this.client.send([text,...instructions].join("\n\n"),this.chat.sessionId,history,{
        config:()=>this.trusted() ? active(this.chat.pilot) : undefined,log,
        publish:(prompts,activity)=>{this.pending=prompts;this.activity=activity;this.changed();},
        stream:body=>{
          this.streaming??=make("assistant","assistant_text","",{streaming:true});
          this.streaming.text=body;
          if (Date.now()-lastPaint>80) {lastPaint=Date.now();this.changed();}
        },
      },control.signal);
      control.signal.throwIfAborted();
      this.chat.sessionId=reply.sessionId;
      const clean=assistantMessageText({text:reply.body,data:{}});
      this.streaming=undefined;
      if (clean.trim()) events.push(make("assistant","assistant_text",clean));
      thread.status="review";
      const current=this.chat.pilot;
      if (current?.config.enabled) {
        const novel=!!clean.trim() && !previous.some(e=>e.role==="assistant" && e.text?.trim()===clean.trim());
        const progress=reply.progress || (novel && !reply.body.trimEnd().endsWith(taskSignals.blocked));
        this.schedule(nextStep(current,reply.body,automatic,progress,reply.unfinished));
      }
    } catch (e) {
      if (this.streaming?.text) events.push({...this.streaming,data:{incomplete:true}});
      thread.status=control.signal.aborted?"paused":"failed";
      info.error=control.signal.aborted?t("Stopped"):(e as Error).message;
      this.halt(control.signal.aborted?"stopped":"failed");
    } finally {
      this.streaming=this.activity=undefined;
      this.pending=[];
      thread.updated_at=new Date().toISOString();
      try { await this.persist(); }
      catch {
        info.error=t("Could not save this reply.");
        this.halt("failed");
        this.changed();
      } finally { this.control=undefined; }
      this.arm();
    }
  }
}
