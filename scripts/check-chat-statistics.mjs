import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(new URL("../landing/package.json",import.meta.url))("playwright");
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
const account = {id:"sample1", agent:"codex", label:"Резерв", installed:true,authenticated:true, enabled:true, active:true, availability:"available",usage:{weekly:{used_percent:12}}};
const iso=n=>new Date(Date.now()-n*60000).toISOString();
const titles=["Экспорт заказов в CSV","Исправление экспорта","Тестирование CSV"];
const rows=[
 [titles[2],2,33420], [titles[1],14,41760], [titles[0],28,53280],
 ["Импорт остатков",9,null]
];
const threads=rows.map(([t,n],idx)=>({id:"row"+idx,title:t,status:"done",created_at:iso(n+3),updated_at:iso(n),preferred_agent:'codex',active_agent:'codex',model:'gpt-test',permission:'workspace_write',execution_backend:'host',objective:"",provider_account_id:account.id,
...idx<2?{continued_from:"row"+(idx+1),workspace_thread_id:'row2'}:{},...idx===1||idx===2?{handoff_state:"continued"}:{}}));
const data={defaults:{agent:"codex",permission:"workspace_write",execution_backend:"host"},
  selectedThreadId:"row2",threads,repos:[],trusted:true,loadState:"ready",detectionState:"ready",
  agents:[{kind:"codex",installed:true,authenticated:true,availability:"available"}],
  modelCatalog:[],runDefaults:[],cloudAvailability:[],details:null,localModels:[],providerAccounts:[account],
  limitPolicy:{auto_switch:true,resume_with_earliest:true,agent_priority:["codex"],agent_profiles:[],unknown_reset_retry_secs:600,switch_back:false,accounts:[]},
  collaboration:{connected:false,assignments:[],devices:[],members:[]}};
const page=await browser.newPage({viewport:{width:350,height:645},deviceScaleFactor:1,locale:'ru-RU',colorScheme:'dark'});
page.setDefaultTimeout(4000);
const errors=[];
page.on("pageerror", e => errors.push(e.message));
const css=`
  :root{--vscode-editor-background:#1f1f1f;--vscode-sideBar-background:#181818;--vscode-foreground:#dedede;--vscode-sideBar-foreground:#d5d5d5;--vscode-menu-background:#242424;--vscode-descriptionForeground:#aaa;--vscode-font-family:"Segoe UI",sans-serif;--vscode-panel-border:#383838;--vscode-focusBorder:#0078d4;--vscode-input-background:#313131;--vscode-input-foreground:#ccc;--vscode-list-inactiveSelectionBackground:#37373d;--vscode-textLink-foreground:#80c8ff;--am-muted:#aaa;--am-surface-2:#252525;--am-hover:#303030;--am-border-soft:#323232;--am-border:#404040;}
`;
try {
await page.setContent('<script type="application/json" id="octoai-locale">{"language":"ru","auto":false}</script><div id="root" data-view="sidebar"></div>');
  data.providerAccounts = ["Резерв", "Личный", "Рабочий"].map((label,i)=>({...account, id:"acc"+i, label}));
  threads.forEach((chat,i)=>chat.provider_account_id="acc"+(i%3));
  await page.evaluate(rows => {
    let state = { foldedChats: [] };
    window.forks = [];
    window.acquireVsCodeApi = () => ({ getState:()=>state, setState:v=>state=v, postMessage:v=>{
      if (v.type==="newSessionWithContext") window.forks.push(v.threadId);
      if (!v.requestId) return;
      let value;
      if (v.type==="chatStatistics") {
        value = v.ids.map(id => {
          const n=rows[Number(id.slice(3))][2];
          return {id,input:n===null?null:n-7160,output:n===null?null:7160,active_ms:269000,
            estimated_time:false,messages:6,tools:19,files:4,model:"GPT-5",partial:false};
        });
      }
      window.postMessage({type:"operationResult",requestId:v.requestId,value},"*");
    }});
  },rows);
  await page.addStyleTag({path:"dist/webview/assets/index.css"});
  await page.addStyleTag({content:css});
  await page.addScriptTag({path:"dist/webview/assets/index.js"});
  await page.locator(".sidebar-heading").last().waitFor();
  const refresh = () => page.evaluate(snapshot=>window.postMessage({type:"snapshot",snapshot},"*"), data);
  const shot = async name => {
    await page.mouse.move(1,1);
    await page.waitForTimeout(200);
    if(process.env.CHAT_STATS_SCREENSHOTS) await page.screenshot({path:process.env.CHAT_STATS_SCREENSHOTS+"/"+name+".png"});
    assert.equal(await page.locator(".stat-content, .stat-sheet, .stat-picker").evaluateAll(items =>
      items.every(node=>node.scrollWidth<=node.clientWidth+1)),true);
  };
  await refresh();
  await page.locator(".chat-head").waitFor();
  const fold=page.locator(".chat-fold");
  if(await fold.getAttribute("aria-expanded")==="false") await fold.click();
  const chatRow=name=>page.locator(".session-row").filter({has:page.locator(".session-copy",{hasText:name})}).last();
  for (const contextMenu of [false, true]) {
    const row=chatRow(contextMenu ? titles[0] : titles[2]);
    await row.hover();
    if (contextMenu) await row.locator(".session-select").click({button:"right"});
    else await row.locator(".session-remove").click();
    const rename=page.getByRole("menuitem",{name:"Переименовать",exact:true});
    await rename.waitFor();
    assert.deepEqual({
      renameIcon:await rename.locator("svg").isVisible(),
      regenerateItems:await page.getByText("Обновить название",{exact:true}).count()
    },{renameIcon:true,regenerateItems:0});
    const fork=page.getByRole("menuitem",{name:"Новый чат с контекстом",exact:true});
    assert.ok(await fork.locator("svg").isVisible());
    await fork.click();
    await row.hover();
    await row.locator(".session-remove").click();
    await rename.click();
    await page.locator(".session-edit input").waitFor();
    await page.locator(".session-edit .secondary-btn").click();
  }
  assert.deepEqual(await page.evaluate(()=>window.forks),["row0","row2"]);
  const open = async name => {
    const row=chatRow(name);
    await row.hover();
    await row.locator(".session-remove").click();
    await page.getByText("Статистика",{exact:true}).click();
    await page.locator(".stat-total").waitFor();
  };
  const total=async()=>Number((await page.locator(".stat-total strong").innerText()).replace(/[^0-9]/g,""));
  const close=async()=>{ await page.keyboard.press("Escape"); await page.locator(".stat-sheet").waitFor({state:"hidden"}); };
  assert.equal(await page.locator(".chat-token-count").count(),0);
  await open(titles[0]);
  assert.equal(await total(),53280);
  await shot("stats");
  await page.locator(".stat-trigger").click();
  await shot("picker");
  assert.deepEqual(await page.locator(".stat-picker .stat-title strong").allTextContents(),["Вся цепочка чатов", ...titles.slice().reverse()]);
  await page.getByText("Вся цепочка чатов",{exact:true}).click();
  await shot("chain");
  assert.equal(await total(),128460);
  assert.equal(await page.locator(".stat-metric b").last().innerText(),"2");
  await page.locator(".stat-usage").nth(1).click();
  assert.equal(await total(),41760);
  assert.equal(await page.locator(".stat-sheet [role=switch]").count(), 0);
  await close();
  await page.evaluate(() => window.postMessage({type:"detectionUpdate",patch:{showChatTokens:true}},"*"));
  await page.locator(".chat-token-count").first().waitFor();
  await shot("sidebar");
  const count=chatRow(titles[2]).locator(".chat-token-count");
  assert.match(await count.getAttribute("title"),/33.420/);
  await fold.click();
  assert.match(await count.getAttribute("title"),/128.460/);
  await open(rows[3][0]);
  assert.equal(await page.locator(".stat-trigger").count(),0);
  assert.equal(await page.locator(".stat-total strong").innerText(),"—");
  await close();
  await page.setViewportSize({width:282,height:496});
  threads[1].title=titles[0];
  data.showChatTokens=true;
  await refresh();
  await open(titles[2]);
  await page.locator(".stat-trigger").click();
  await shot("narrow");
  assert.match(await page.locator(".stat-picker").innerText(),/Часть 2/);
  await page.keyboard.press("Escape");
  await page.locator(".stat-picker").waitFor({state:"hidden"});
  await close();
  assert.deepEqual(errors,[]);
  console.log("Chat statistics passed: per-chat and chain totals, switches, duplicate names, no data, sidebar and keyboard.");
} catch(error) {
  console.error(errors, (await page.locator("body").innerText()).slice(0,350));
  throw error;
} finally { await browser.close(); }
