import assert from "node:assert/strict";
import { once } from "node:events";
import { EventEmitter } from "node:events";
import { PassThrough, Writable } from "node:stream";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createServer } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";
import test from "node:test";
import { apiConnection, complete, listModels, validateEndpoint } from "../node/modelApi";
import { providerCatalog } from "../providerCatalog";
import { bundle } from "./support";

const settings = { name: "Test", model: "model-id", protocol: "openai" as const, key: "dummy", endpoint: "" };
const stub = 'module.exports = {workspace: {isTrusted:true}, extensions: {getExtension:()=>undefined}}';

function memory() {
  const values = new Map<string, any>();
  const update = async (k: string, value: any) => { if (value === undefined) values.delete(k); else values.set(k, structuredClone(value)); };
  return { values, keys: () => [...values.keys()], get: (k: string) => structuredClone(values.get(k)), update, store: update, delete: (k: string) => update(k, undefined) };
}

async function start() {
  const calls: { url: string; headers: any; body: any }[] = [];
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    calls.push({ url: req.url!, headers: req.headers, body: body && JSON.parse(body) });
    res.setHeader("Content-Type","application/json");
    if (req.url === "/v1/models") res.end(JSON.stringify({data: [{id:"model-id"}, {id:"model-id"}, { id: null }]}));
    else if (req.url === "/v1/messages") res.end(JSON.stringify({content:[{type:"thinking",text:"private"}, {type:"text",text:"Anthropic"}]}));
    else if (req.url === "/v1/responses") res.end(JSON.stringify({output:[{type:"message",content:[{type:"output_text",text:"Responses"}]}]}));
    else if (req.url?.startsWith("/slow")) return;
    else if (req.url?.startsWith("/denied")) { res.statusCode = 403; res.end("dummy is invalid"); }
    else if (req.url?.startsWith("/redirect")) { res.writeHead(307,{Location:"/v1/chat/completions"}).end(); }
    else res.end(JSON.stringify({choices:[{message:{content:"Chat Completions"}}]}));
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  return { calls, origin: "http://127.0.0.1:" + address.port, close() { server.closeAllConnections(); server.close(); } };
}

test("all built-in API endpoints are distinct and use HTTPS or loopback", () => {
  const urls = new Set(providerCatalog.map(item => validateEndpoint(item.endpoint).endpoint));
  assert.equal(urls.size, providerCatalog.length);
  assert.ok(urls.size > 300);
  for (const raw of ["http://example.test","https://user:test@example.test","https://example.test/?key=x","file:///tmp/x","http://localhost.example.test"]) {
    assert.throws(() => validateEndpoint(raw));
  }
  assert.equal(validateEndpoint("http://[::1]:11434/v1/").location, "local");
  assert.equal(validateEndpoint("https://example.test/v1").location, "cloud");
});

test("model discovery and each API format use the expected route, headers and conversation", async () => {
  const svc = await start();
  try {
    const config = { ...settings, endpoint:svc.origin + "/v1" };
    assert.deepEqual(await listModels(config), ["model-id"]);
    const conversation = [{role:"user" as const,content:"Test"}];
    for (const [protocol, expected] of [["openai","Chat Completions"], ["anthropic","Anthropic"], ["responses","Responses"]] as const) {
      const connection = apiConnection({ ...config, protocol }, "id");
      assert.ok(!JSON.stringify(connection).includes("dummy"));
      assert.equal(await complete(connection, config.key, conversation, AbortSignal.timeout(2000)), expected);
      const { headers, body } = svc.calls.at(-1)!;
      assert.equal(headers.authorization, protocol === "anthropic" ? undefined : "Bearer dummy");
      assert.equal(headers["x-api-key"], protocol === "anthropic" ? "dummy" : undefined);
      assert.deepEqual(body.messages ?? body.input, conversation);
      assert.equal(body.model, "model-id");
    }
    assert.deepEqual(svc.calls.map(c=>c.url), ["/v1/models","/v1/chat/completions","/v1/messages","/v1/responses"]);
  } finally { svc.close(); }
});

test("API errors redact the response body and do not forward keys to redirects", async () => {
  const svc = await start();
  try {
    for (const path of ["/denied","/redirect"]) {
      await assert.rejects(listModels({ ...settings, endpoint: svc.origin + path }), e => e instanceof Error && !e.message.includes("dummy"));
    }
    assert.equal(svc.calls.length, 2);
  } finally { svc.close(); }
});

test("model chats persist locally, keep credentials separate and stop without losing the question", async () => {
  const { ModelChats } = await bundle("src/node/modelChats.ts", stub);
  const context = { workspaceState:memory(), globalState:memory(), secrets:memory() };
  const host = new ModelChats(context, () => {});
  const svc = await start();
  const snapshot = {trusted:true,threads:[]};
  const connect = async (path:string) => {
    const id = await host.handle({type:"addModelConnection",settings:{...settings,endpoint:svc.origin + path}});
    let threadId:string = "";
    await host.handle({type:"newModelChat",id},null,(value:string)=>{threadId=value;});
    return {id,threadId};
  };
  try {
    const {id,threadId} = await connect("/v1");
    assert.equal(context.secrets.values.size,1);
    assert.ok(!JSON.stringify([...context.globalState.values]).includes("dummy"));
    assert.ok(!JSON.stringify(host.decorate(snapshot)).includes("dummy"));
    assert.equal(host.decorate({trusted:false,threads:[]}).threads.length,0);
    const send = {type:"sendModelChat", threadId, text:"one"};
    await assert.rejects(host.handle(send,"other"),/Open this chat/);
    const wait = async (id:string,status:string) => {
      for (let i=0;i<100;i++) {
        if (host.decorate(snapshot).threads.find((r:any)=>r.id===id).status === status) return;
        await sleep(10);
      }
      assert.fail("Timed out waiting for "+status);
    };
    await host.handle(send,threadId);
    await wait(threadId,"review");
    await host.handle({...send,text:"two"},threadId);
    await wait(threadId,"review");
    assert.deepEqual(svc.calls.at(-1)!.body.messages.map((m:any)=>m.content),["one","Chat Completions","two"]);
    const restored = new ModelChats(context, () => {});
    assert.equal(restored.decorate(snapshot).threads[0].modelChat.location,"local");
    assert.equal(restored.details(threadId).events.length,4);
    await restored.handle({type:"removeModelConnection",id});
    assert.equal(context.secrets.values.size,0);
    await assert.rejects(restored.handle(send,threadId),/unavailable/);
    assert.equal(restored.details(threadId).events.length,4);
    restored.dispose();
    const slow = await connect("/slow");
    await host.handle({...send,threadId:slow.threadId},slow.threadId);
    await host.handle({type:"stopThread",threadId:slow.threadId});
    await wait(slow.threadId,"paused");
    assert.equal(host.details(slow.threadId).events[0].text,"one");
    await host.handle({type:"deleteThread",threadId:slow.threadId});
    assert.equal(host.details(slow.threadId),null);
  } finally { host.dispose(); svc.close(); }
});

test("Claude cloud rows and transcripts exclude archived sessions, tool payloads and private reasoning", async () => {
  const { summaries,cloudMessages } = await bundle("src/node/claudeSessions.ts",stub);
  const list = summaries([{id:"session_test",title:"Cloud",status:"running"}, {id:"cse_1",status:"archived"}, {id:"local"}]);
  assert.equal(list.length,1);
  assert.equal(list[0].active,true);
  const rows = cloudMessages([
    {uuid:"2",timestamp:"2026-01-02",type:"assistant",message:{content:[{type:"thinking",text:"omit"},{type:"text", text:"Hi"}]}},
    {uuid:"1",timestamp:"2026-01-01",type:"user",message:{content:"Hello"}},
    {uuid:"3",type:"user",message:{content:[{type:"tool_result",content:"omit"}]}},
    {uuid:"4",type:"user",isMeta:true,message:{content:"omit"}},
  ],"session_test");
  assert.deepEqual(rows.map((e:any)=>e.text),["Hello","Hi"]);
  assert.ok(rows.every((e:any)=>e.thread_id==="claude-cloud:session_test"));
});

test("location filter separates remote API and Claude sessions from local work", async () => {
  const {chatLocation, filterSessions} = await bundle("webview/src/sessions.tsx");
  const threads = [{status:"review"},{status:"running_in_cloud"},{status:"done",modelChat:{location:"cloud"}},{status:"running",modelChat:{location:"local"}},{status:"review",handoff_state:"cloud_active"}];
  assert.deepEqual(threads.map(chatLocation),["local","cloud","cloud","local","cloud"]);
  assert.deepEqual(filterSessions(threads,"Active",new Set()),[threads[1],threads[3]]);
});

test("Claude cloud reads initialize the CLI, follow cursors and render text without a local chat copy", async (ctx) => {
  const root = mkdtempSync(path.join(tmpdir(), "octoai-fake-claude-"));
  const native = path.join(root, "resources", "native-binary");
  mkdirSync(native, {recursive:true});
  writeFileSync(path.join(native, process.platform === "win32" ? "claude.exe" : "claude"), "");
  const { ModelChats } = await bundle("src/node/modelChats.ts",
    'module.exports = {workspace: {isTrusted:true}, extensions: {getExtension:()=>({extensionPath:'+JSON.stringify(root)+'})}}');
  const requests: string[] = [];
  let blocked = false;
  ctx.mock.method(require("node:child_process"), "spawn", (file: string, args: string[]) => {
    assert.ok(file.startsWith(native));
    assert.ok(args.includes("--no-session-persistence"));
    const stdout = new PassThrough();
    const stdin = new Writable({ write(chunk, _, done) {
      const {type,request_id,request} = JSON.parse(String(chunk));
      assert.equal(type,"control_request");
      requests.push(request.subtype);
      let payload: any = {status:"ok"};
      if (request.subtype === "list_cloud_sessions") {
        assert.equal(request.user_initiated,true);
        if (blocked) payload = {status:"unavailable",reason:"policy_unverified"};
        else payload.sessions = [{id:"session_example",title:"Remote",status:"idle"}];
      } else if (request.subtype === "get_cloud_session_transcript") {
        assert.equal(request.session_id,"session_example");
        if (!request.cursor) payload.next_cursor = "second";
        const role = request.cursor ? "assistant" : "user";
        payload.entries = [{type:role,uuid:role,message:{content:role}}];
      } else assert.equal(request.subtype,"initialize");
      stdout.write(JSON.stringify({type:"control_response",response:{subtype:"success",request_id,response:payload}})+"\n");
      done();
    } });
    return Object.assign(new EventEmitter(), {stdin,stdout,kill:()=>stdout.end()});
  });
  const context = { workspaceState:memory(), globalState:memory(), secrets:memory() };
  const host = new ModelChats(context, () => {});
  try {
    await host.handle({type:"listClaudeCloud"});
    const { threads } = host.decorate({trusted:true,threads:[]});
    assert.equal(threads[0].modelChat.cloudSession,true);
    await host.loadCloudChat(threads[0].id);
    assert.deepEqual(requests,["initialize","list_cloud_sessions","initialize","get_cloud_session_transcript","get_cloud_session_transcript"]);
    assert.deepEqual(host.details(threads[0].id).events.map((e:any)=>e.text),["user","assistant"]);
    await assert.rejects(host.handle({type:"deleteThread",threadId:threads[0].id}),/read-only/);
    assert.equal(context.workspaceState.values.size,0);
    blocked = true;
    await assert.rejects(host.handle({type:"listClaudeCloud"}),/policy/);
  } finally { host.dispose(); rmSync(root,{recursive:true,force:true}); }
});

test("VS Code models require discovery and only the selected vendor receives text", async () => {
  const { ModelChats, vscodeCalls } = await bundle("src/node/modelChats.ts", `
    const calls = [];
    const model = { vendor: "Example", id: "my-model", name: "Example Model",
      async sendRequest(messages) { calls.push(messages); return {text:["Hello", " there"]}; } };
    module.exports = {calls, workspace:{isTrusted:true}, lm:{selectChatModels:async selector=>{calls.push(selector); return [model];}},
      CancellationTokenSource:class{dispose(){}},LanguageModelChatMessage:{User:t=>({user:t}),Assistant:t=>({assistant:t})}};
  `);
  const host = new ModelChats({workspaceState:memory(),globalState:memory(),secrets:memory()}, () => {});
  try {
    host.decorate({trusted:true,threads:[]});
    assert.equal(vscodeCalls.length,0);
    const [model] = await host.handle({type:"vscodeModels"});
    let id = "";
    await host.handle({type:"newModelChat",id:model.id},null,(value:string)=>{id=value;});
    await host.handle({type:"sendModelChat",threadId:id,text:"hello"},id);
    for (let i=0;i<50 && host.details(id).events.length<2;i++) await sleep(5);
    assert.equal(host.details(id).events[1].text,"Hello there");
    assert.deepEqual(vscodeCalls,[undefined,{vendor:"Example",id:"my-model"},[{user:"hello"}]]);
  } finally {host.dispose();}
});

test("browser sign-in validates the callback and saves only the chosen profile outside SecretStorage", async t => {
  const { ModelChats, vscodeCalls } = await bundle("src/node/modelChats.ts", `
    const calls = {};
    module.exports = {calls, workspace:{isTrusted:true}, extensions:{getExtension:()=>undefined},
      Uri:{parse:x=>x}, env:{openExternal:url=>calls.open(url)}};
  `);
  const context = { workspaceState:memory(), globalState:memory(), secrets:memory() };
  const host = new ModelChats(context, () => {});
  t.after(()=>host.dispose());
  const localFetch = globalThis.fetch;
  const {createHash} = await import("node:crypto");
  let authorization: URL;
  let invalidStatus: number | undefined;
  let checkCallback: Promise<void> | undefined;
  vscodeCalls.open = async (url:string) => {
    authorization = new URL(url);
    const q = authorization.searchParams;
    const redirect = q.get("callback_url") ?? q.get("redirect_uri");
    checkCallback = (async()=>{
      invalidStatus = (await localFetch(redirect+"?code=test&state=wrong")).status;
      const response = await localFetch(redirect+"?code=test&state="+q.get("state"));
      assert.equal(response.status,200);
    })();
    await checkCallback;
    return true;
  };
  let refreshes = 0;
  let modelCalls = 0;
  t.mock.method(globalThis,"fetch",async (url:string, init:RequestInit)=>{
    assert.equal(init.redirect,"error");
    if (url==="https://huggingface.co/oauth/register") {
      assert.equal(JSON.parse(String(init.body)).token_endpoint_auth_method,"none");
      return Response.json({client_id:"test-app"});
    }
    if (url.endsWith("/models")) {
      assert.match(url,/^https:\/\/(openrouter\.ai\/api|router\.huggingface\.co)\/v1\/models$/);
      assert.equal((init.headers as any).Authorization,"Bearer test-secret");
      modelCalls++;
      return Response.json({data:[{id:"a-model"}]});
    }
    if (url.endsWith("/chat/completions")) {
      assert.equal((init.headers as any).Authorization,"Bearer refreshed-secret");
      return Response.json({choices:[{message:{content:"ok"}}]});
    }
    const hf = url==="https://huggingface.co/oauth/token";
    assert.ok(hf || url==="https://openrouter.ai/api/v1/auth/keys");
    const data = hf ? Object.fromEntries(new URLSearchParams(String(init.body))) : JSON.parse(String(init.body));
    if (data.grant_type==="refresh_token") {
      assert.equal(data.refresh_token,"refresh-secret");
      refreshes++;
      return Response.json({access_token:"refreshed-secret",expires_in:3600});
    }
    assert.equal(data.code,"test");
    assert.equal(authorization.searchParams.get("code_challenge_method"),"S256");
    assert.equal(createHash("sha256").update(data.code_verifier).digest("base64url"),authorization.searchParams.get("code_challenge"));
    return Response.json(hf ? {access_token:"test-secret",refresh_token:"refresh-secret",expires_in:1,scope:"inference-api"} : {key:"test-secret"});
  });
  for (const provider of ["openrouter","huggingface"]) {
    const login = await host.handle({type:"browserSignIn",provider,attempt:provider});
    await checkCallback;
    assert.equal(invalidStatus,400);
    assert.deepEqual(login.models,["a-model"]);
    assert.equal(context.secrets.values.size,0);
    await assert.rejects(host.handle({type:"saveBrowserModel",loginId:"wrong", model:"test"}));
    await host.handle({type:"cancelSignIn",attempt:"other-window"});
    const id = await host.handle({type:"saveBrowserModel",loginId:login.id,model:"a-model"});
    assert.equal(context.secrets.values.size,1);
    assert.equal(host.decorate({trusted:true,threads:[]}).modelConnections[0].oauth,provider);
    await assert.rejects(host.handle({type:"replaceModelKey",id,key:"manual"}));
    if (provider==="huggingface") {
      let threadId="";
      await host.handle({type:"newModelChat",id},null,(value:string)=>{threadId=value;});
      await host.handle({type:"sendModelChat",threadId,text:"hello"},threadId);
      for (let i=0;i<100 && host.details(threadId).events.length<2;i++) await sleep(10);
      assert.equal(host.details(threadId).events.at(-1).text,"ok");
    }
    assert.doesNotMatch(JSON.stringify([login,[...context.globalState.values],[...context.workspaceState.values],host.decorate({trusted:true,threads:[]})]),/-secret/);
    await host.handle({type:"removeModelConnection",id});
    assert.equal(context.secrets.values.size,0);
  }
  assert.equal(modelCalls,2);
  assert.equal(refreshes,1);
  vscodeCalls.open = async ()=>false;
  await assert.rejects(host.handle({type:"browserSignIn",provider:"openrouter",attempt:"cancel"}),/cancelled/);
  assert.equal(context.secrets.values.size,0);
});

test("local discovery contacts only the two loopback model endpoints without credentials", async t => {
  const { ModelChats } = await bundle("src/node/modelChats.ts",stub);
  const host = new ModelChats({workspaceState:memory(),globalState:memory(),secrets:memory()},()=>{});
  t.after(()=>host.dispose());
  const urls: string[] = [];
  t.mock.method(globalThis,"fetch",async (url:string, init:RequestInit)=>{
    urls.push(url);
    assert.equal((init.headers as any).Authorization,undefined);
    assert.equal(init.redirect,"error");
    if (url.includes(":1234")) throw new Error("offline");
    return Response.json({data:[{id:"llama"},{id:"llama"}]});
  });
  const result = await host.handle({type:"detectTextModels"});
  assert.deepEqual(urls,["http://127.0.0.1:11434/v1/models","http://127.0.0.1:1234/v1/models"]);
  assert.deepEqual(result.map((s:any)=>s.models),[["llama"],[]]);
});
