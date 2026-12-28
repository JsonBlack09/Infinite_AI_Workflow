import assert from "node:assert/strict";
import { mkdtempSync, linkSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { rm } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { setTimeout as sleep } from "node:timers/promises";
import test from "node:test";
import { AcpClient, automaticPermission } from "../node/acpClient";
import { CodingChat, nextStep, type StoredChat } from "../node/codingChat";
import { taskSignals } from "../chatMessage";
import { bundle } from "./support";

const options = [
  {kind:"allow_always",name:"Always",optionId:"always"},
  {kind:"allow_once",name:"Allow",optionId:"ok"},
  {kind:"reject_once",name:"Deny",optionId:"no"},
] as const;

test("selective approval requires a verified file and a one-time option", t => {
  const dir = mkdtempSync(path.join(tmpdir(),"octoai-acp-"));
  t.after(() => rmSync(dir,{recursive:true,force:true}));
  const file = path.join(dir,"a.txt");
  writeFileSync(file,"example");
  const toolCall = {kind:"read" as const,toolCallId:"tool",rawInput:{path:file}};
  const req = {sessionId:"session",toolCall,options:[...options]};
  assert.equal(automaticPermission(req,dir,"read"),"ok");
  assert.equal(automaticPermission(req,dir,"edit"),undefined);
  assert.equal(automaticPermission(req,dir,"ask"),undefined);
  assert.equal(automaticPermission(req,dir,"deny"),"no");
  assert.equal(automaticPermission({...req,options:[options[0]]},dir,"read"),undefined);
  assert.equal(automaticPermission({...req,toolCall:{...toolCall,kind:"edit"}},dir,"read_edit"),"ok");
  assert.equal(automaticPermission({...req,toolCall:{...toolCall,kind:"execute"}},dir,"read_edit"),undefined);
  const hidden = path.join(dir,".env");
  writeFileSync(hidden,"example");
  for (const rawInput of [{path:hidden},{path:file,command:"run"},{path:file,content:"write"},{path:file,filePath:hidden},
    {path:path.join(dir,"missing")},{path:__filename},{path:dir},{path:"a.txt"}]) {
    assert.equal(automaticPermission({...req,toolCall:{...toolCall,rawInput}},dir,"read_edit"),undefined);
  }
  linkSync(file,path.join(dir,"alias"));
  assert.equal(automaticPermission(req,dir,"read_edit"),undefined);
});

test("ACP uses explicit task signals, honors the plan and keeps waiting for help", async () => {
  const {defaults} = await bundle("webview/src/autopilot.ts");
  const state = {config:{...defaults,enabled:true,strategy:"smart"},runs:0,phase:"ready",stalls:0,due_at:null};
  const step = (body:string, unfinished=false) => nextStep(state,body,false,false,unfinished);
  assert.equal(step("I need help."),"review");
  assert.equal(step("example\n~~~\n"+taskSignals.blocked),"review");
  assert.equal(step("plan",true),"continue");
  assert.equal(step(taskSignals.continue),"continue");
  assert.equal(step(taskSignals.done,true),"completed");
  assert.equal(step(taskSignals.blocked),"help");
  state.config.on_blocked = "wait";
  assert.equal(step(taskSignals.blocked),"help_wait");
  state.config.on_blocked = "continue";
  state.stalls = 2;
  assert.equal(nextStep(state,taskSignals.blocked,true,false,false),"help_wait");
  assert.equal(state.config.enabled,true);
});

// Real child process and SDK transport, with no external accounts or model calls.
const agent = `
const {createInterface} = require("node:readline");
const send = data => console.log(JSON.stringify({jsonrpc:"2.0",...data}));
const sessionId = "test-session";
const options = ${JSON.stringify(options)};
let turn, runs = 0;
const update = update => send({method:"session/update",params:{sessionId,update}});
function finish(text) {
  update({sessionUpdate:"agent_message_chunk",content:{type:"text",text}});
  send({id:turn,result:{stopReason:"end_turn"}});
}
createInterface({input:process.stdin}).on("line",line=>{
  const {method,id,result,params} = JSON.parse(line);
  if (method==="initialize") return send({id,result:{protocolVersion:1,agentCapabilities:{loadSession:true}}});
  if (method==="session/new") return send({id,result:{sessionId}});
  if (method==="session/load") return send({id,result:{}});
  if (method==="session/cancel") return send({id:turn,result:{stopReason:"cancelled"}});
  if (method==="session/prompt") {
    turn=id;
    if (++runs===2) return finish("second\\n[[OCTOAI:BLOCKED]]");
    if (runs>2) return;
    return send({method:"session/request_permission",id:201,params:{sessionId,options,
      toolCall:{toolCallId:"read",title:"Read",kind:"read",rawInput:{path:__filename}}}});
  }
  if(id===201 && result?.outcome?.optionId==="ok") return send({method:"session/request_permission",id:202,params:{
    sessionId,options,toolCall:{toolCallId:"cmd",title:"Run",kind:"execute",rawInput:{command:"echo"}}}});
  if(id===202 && result?.outcome?.optionId==="no") return send({method:"elicitation/create",id:203,params:{
    sessionId,mode:"form",message:"Question",requestedSchema:{type:"object",properties:{name:{type:"string"}},required:["name"]}}});
  if(id===203 && result?.content?.name==="example") return finish("first\\n[[OCTOAI:CONTINUE]]");
  finish("unexpected response");
});`;

test("ACP rechecks pending permissions immediately, displays forms, continues and stops", { timeout: 15000 }, async t => {
  const {defaults} = await bundle("webview/src/autopilot.ts");
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(),"octoai-test-")));
  const file = path.join(dir,"agent.cjs");
  writeFileSync(file,agent);
  const client = new AcpClient("kimi",dir,()=>({bin:process.execPath,args:[file]}));
  const chat = {thread:{id:"model:1",modelChat:{coding:"kimi",cwd:dir},status:"draft"},events:[]} as unknown as StoredChat;
  const session = new CodingChat(chat,async()=>{},()=>{},()=>true,client);
  t.after(async()=>{session.dispose();await rm(dir,{recursive:true,force:true,maxRetries:5});});
  const config = {...defaults,enabled:true,skip_questions:false,delay_secs:0,on_blocked:"wait"};
  const setup = {type:"setAutopilot" as const,threadId:chat.thread.id,config};
  await session.configure(setup);
  const until = async (condition:()=>boolean) => {
    for(let i=0;i<500;i++) {
      if(condition()) return;
      if(chat.thread.modelChat?.error) break;
      await sleep(10);
    }
    assert.fail(JSON.stringify(chat));
  };
  const sent = session.send("start");
  await until(()=>session.prompts[0]?.title==="Read");
  await session.answer("stale");
  assert.equal(session.prompts[0]?.title,"Read");
  await session.configure({...setup,config:{...config,approval_mode:"read_edit"}});
  await until(()=>session.prompts[0]?.title==="Run");
  session.answer(session.prompts[0].id,"no");
  await until(()=>!!session.prompts[0]?.fields);
  session.answer(session.prompts[0].id,undefined,{name:"example"});
  await sent;
  await until(()=>chat.pilot?.phase==="help_wait");
  assert.equal(chat.pilot?.config.enabled,true);
  assert.equal(chat.pilot?.runs,1);
  assert.equal(chat.pilot?.due_at,null);
  assert.deepEqual(chat.events.map(e=>e.kind),["user_message","autopilot","assistant_text","autopilot","assistant_text"]);
  assert.deepEqual(chat.events.filter(e=>e.role==="assistant").map(e=>e.text),["first","second"]);
  const running = session.send("stop this");
  await sleep(50);
  await session.stop();
  await running;
  assert.equal(chat.thread.status,"paused");
  assert.equal(chat.pilot?.config.enabled,false);
});

test("closing a live ACP request stops the process and autopilot", {timeout:15000}, async t => {
  const dir = mkdtempSync(path.join(tmpdir(),"octoai-stop-"));
  const file = path.join(dir,"agent.cjs");
  writeFileSync(file,agent);
  const client = new AcpClient("kimi",dir,()=>({bin:process.execPath,args:[file]}));
  const chat = {thread:{id:"model:2",modelChat:{coding:"kimi",cwd:dir},status:"draft"},events:[]} as unknown as StoredChat;
  const session = new CodingChat(chat,async()=>{},()=>{},()=>true,client);
  t.after(async()=>{session.dispose();await rm(dir,{recursive:true,force:true,maxRetries:5});});
  const {defaults} = await bundle("webview/src/autopilot.ts");
  await session.configure({type:"setAutopilot",threadId:chat.thread.id,config:{...defaults,enabled:true,approval_mode:"ask"}});
  const sent = session.send("wait for approval");
  for(let i=0;i<500 && !session.prompts.length;i++) await sleep(10);
  const prompt = session.prompts[0];
  assert.equal(prompt?.title,"Read");
  await session.answer(prompt.id);
  await sent;
  assert.equal(chat.thread.status,"paused");
  assert.equal(chat.pilot?.config.enabled,false);
  assert.equal(session.prompts.length,0);
});
