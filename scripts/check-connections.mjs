// Exercise the compiled VS Code webview with synthetic accounts and no service.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { chromium } = createRequire(new URL("../landing/package.json", import.meta.url))("playwright");
const { sponsor } = createRequire(import.meta.url)("../package.json");
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const page = await browser.newPage({ viewport: { width: 800, height: 790 }, timezoneId: "Europe/Warsaw", locale: process.env.QA_LOCALE || "en-US" });
page.setDefaultTimeout(4000);
const errors = [];
page.on("pageerror", error => errors.push(error.message));
const account = (id, used, agent = "codex") => ({
  id, agent, label: id, auth_mode: "isolated_cli", installed: true, authenticated: true,
  active: false, enabled: true, availability: "available", usage: { weekly: { used_percent: used } },
});
const first = account("Personal", 75);
const second = account("Work", 12);
const other = account("Other", 30, "claude_code");
const model = {id:"gpt-test", label:"GPT Test", available:true, source:"cli", reasoning:["low","medium","high"]};
const base = {
  defaults: { agent: "claude_code", permission:"workspace_write", execution_backend:"host" },
  selectedThreadId:null, threads:[], repos:[], trusted:true, loadState:"ready", detectionState:"ready",
  agents:[{kind:"claude_code",installed:true,authenticated:true,availability:"available"},{kind:"codex",installed:true,authenticated:true,availability:"available"}],
  modelCatalog:[{agent:"codex", default_model:model.id, models:[model], reasoning:model.reasoning},
    {agent:"claude_code",models:[{...model,id:"other",label:"Claude test"}]}],
  runDefaults:[], cloudAvailability:[], details:null, localModels:[], providerAccounts:[],
  limitPolicy:{auto_switch:true, resume_with_earliest:true, agent_priority:["claude_code","codex"], agent_profiles:[],
    unknown_reset_retry_secs:600, switch_back:false, accounts:[]},
  collaboration:{connected:false,assignments:[],devices:[],members:[]},
};
const post = message => page.evaluate(message => window.postMessage(message, "*"), message);
const update = async (providerAccounts, extra = {}) => {
  await post({type:"snapshot",snapshot:{...base, providerAccounts, ...extra}});
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
};
const switcher = page.locator(".account-switch-trigger");
const menu = page.locator(".account-switch-menu");
const models = page.locator("#settings-panel-switching");
const general = page.locator("#settings-panel-general");
const openSettings = async () => {
  await post({type:"showSettings"});
  await general.waitFor();
};
const closeSettings = async () => {
  await page.locator(".settings-sheet header .icon-btn").last().click();
  await general.waitFor({state:"detached"});
};
try {
  await page.route("https://workbench.invalid/", route => route.fulfill({
    contentType:"text/html", body:'<div id="root" data-view="editor"></div><script type="application/json" id="octoai-locale" nonce="test">{}</script>'
  }));
  await page.goto("https://workbench.invalid/");
  await page.evaluate(() => {
    let state = {lastAgent:"claude_code"};
    window.actions = [];
    window.acquireVsCodeApi = () => ({
      getState: () => state, setState: next => { state = next; },
      postMessage: value => {
        window.actions.push(value);
        if (value.type === "earlierPrompts") return; // The history test delivers the page after more input.
        if (value.type === "setShowChatTokens") window.postMessage({type:"detectionUpdate",patch:{showChatTokens:value.enabled}}, "*");
        if (value.requestId) window.postMessage({type:"operationResult", requestId:value.requestId}, "*");
      },
    });
  });
  await page.addStyleTag({path:"dist/webview/assets/index.css"});
  await page.addScriptTag({path:"dist/webview/assets/index.js"});
  await page.locator(".toolbar").waitFor();
  await update([], { accountDetectionState:"loading" });
  await page.locator(".toolbar .resource-loading").waitFor();
  await update([]);
  await page.getByRole("button", {name:"Add connection", exact:true}).waitFor();
  await update([first, {...other,enabled:false}]);
  await switcher.waitFor();
  assert.equal(await switcher.innerText(), "Personal");
  const trigger = page.locator(".extension-menu-trigger");
  const support = page.getByRole("menuitem", {name:"Support the author", exact:true});
  const links = () => page.evaluate(() => window.actions.filter(a => a.type === "openExternal"));
  await trigger.click();
  await support.waitFor();
  const command = name => page.locator(".extension-menu").getByRole("menuitem", {name, exact:true});
  assert.equal(await command("Open Settings").count(), 1);
  for (const name of ["Manage Accounts", "Export Accounts and Settings…", "Import Accounts and Settings…", "Export", "Import"]) {
    assert.equal(await command(name).count(), 0);
  }
  assert.doesNotMatch(await page.locator(".extension-menu").innerText(), /Sign-ins stay on this device/);
  assert.ok(await support.evaluate(item =>
    !item.nextElementSibling && item.previousElementSibling.matches(".action-menu-separator")
    && getComputedStyle(item, "::before").backgroundImage.includes("data:image/webp")));
  await page.keyboard.press("Escape");
  await support.waitFor({state:"detached"});
  assert.deepEqual(await links(), []);
  await trigger.click();
  await support.click();
  await support.waitFor({state:"detached"});
  assert.deepEqual(await links(), [{type:"openExternal", url:sponsor.url}]);
  await switcher.click();
  assert.doesNotMatch(await menu.innerText(), /Claude|Auto|Other|Model API/);
  await page.keyboard.press("Escape");
  await page.locator(".model-choice-trigger").click();
  await page.locator(".model-summary-choice").click();
  assert.doesNotMatch(await page.locator(".model-studio").innerText(), /Claude|Run with/);
  await page.locator(".model-row-choice").first().click();
  await openSettings();
  await page.locator(".settings-nav").evaluate(nav => {
    nav.style.setProperty("--vscode-textLink-foreground", "#0088cc");
    nav.style.setProperty("--vscode-foreground", "#cccccc");
  });
  const tabs = page.locator(".settings-nav button");
  const viewport = page.viewportSize();
  for (const width of [viewport.width, 402]) {
    await page.setViewportSize({ ...viewport, width });
    const positions = () => tabs.evaluateAll(items => items.map(el => [el.offsetLeft, el.offsetWidth]));
    const initial = await positions();
    for (const section of ["accounts", "groups", "switching", "general"]) {
      await page.locator(`#settings-nav-${section}`).click();
      await page.locator(`#settings-panel-${section}`).waitFor();
      assert.deepEqual(await positions(), initial, "Switching sections must not shift the tabs");
      const borders = await tabs.evaluateAll(items => items.map(el => {
        const css = getComputedStyle(el);
        return [el.id, el.getAttribute("aria-current"), css.borderWidth, css.borderBottomColor];
      }));
      for (const [id, current, border, color] of borders) {
        const selected = id === `settings-nav-${section}`;
        assert.equal(current, selected ? "page" : null);
        assert.equal(border, "0px 0px 2px", id);
        assert.equal(color, selected ? "rgb(0, 136, 204)" : "rgba(0, 0, 0, 0)", id);
      }
    }
    await page.keyboard.press("Tab");
    assert.ok(await page.locator("#settings-nav-accounts:focus-visible").evaluate(el => {
      const css = getComputedStyle(el);
      return css.outlineStyle !== "none" && parseFloat(css.outlineOffset) <= -parseFloat(css.outlineWidth);
    }));
  }
  await page.setViewportSize(viewport);
  assert.doesNotMatch(await general.innerText(), /Default provider|Claude|Model API/);
  assert.equal(await general.getByText("Background service", {exact:true}).count(), 0);
  assert.ok(await general.getByText("Access for new chats", {exact:true}).isVisible());
  const transfer = name => page.locator(".settings-sheet header").getByRole("button", {name, exact:true});
  await transfer("Import").click();
  await transfer("Export").click();
  assert.deepEqual(await page.evaluate(() => window.actions.filter(a => a.type === "paletteCommand").map(a => a.command)),
    ["octoaiInfinite.importAccountSettings", "octoaiInfinite.exportAccountSettings"]);
  await post({type:"dialog",id:"transfer",request:{kind:"export",items:[{section:"Accounts",label:"Personal",custom:true}]}});
  const dialog = page.locator(".transfer-dialog");
  await dialog.waitFor();
  for (const option of await dialog.getByRole("radio").all()) {
    await option.check();
    assert.ok(await dialog.getByText(/access tokens and API keys/i).isVisible());
  }
  await page.keyboard.press("Escape");
  await dialog.waitFor({state:"detached"});
  await update([first], {trusted:false});
  assert.ok(await transfer("Import").isDisabled());
  assert.ok(await transfer("Export").isDisabled());
  await update([first, {...other,enabled:false}]);
  await page.locator("#settings-nav-accounts").click();
  const connections = page.locator("#settings-panel-accounts");
  await connections.waitFor();
  const signedOut = [first,other].map(a=>({...a,authenticated:false,usage:null}));
  await update(signedOut);
  const copyLogin = connections.getByRole("button",{name:"Copy sign-in link"});
  assert.equal(await copyLogin.count(),1);
  await copyLogin.click();
  const lastLogin = () => page.evaluate(()=>window.actions.filter(a=>/ProviderLoginLink$/.test(a.type)).at(-1));
  assert.equal((await lastLogin()).accountId,first.id);
  assert.equal((await lastLogin()).type,"copyProviderLoginLink");
  await update(signedOut,{authPendingAccountIds:[first.id],loginLinkAccountId:first.id});
  assert.ok(await copyLogin.isEnabled());
  await connections.locator(".account-sign-in").getByText("Cancel").click();
  assert.equal((await lastLogin()).type,"cancelProviderLoginLink");
  // The confirmation used to render after the last card, outside the settings viewport.
  const many = [signedOut[0], ...Array.from({ length: 16 }, (_, i) => account("Extra" + i, 12))];
  await update(many, {authPendingAccountIds:[first.id],loginLinkAccountId:first.id});
  const manageFirst = connections.locator(".account-card").first().locator(".account-card-actions .quiet-icon").last();
  const confirm = connections.getByRole("alertdialog");
  const removeFirst = async () => {
    await manageFirst.click();
    await page.getByRole("menuitem", {name:"Remove account",exact:true}).click();
    await confirm.waitFor();
    assert.ok(await confirm.evaluate(el => {
      const rect = el.getBoundingClientRect();
      return el.matches(":modal") && rect.top >= 0 && rect.bottom <= innerHeight &&
        document.activeElement === el.querySelector(".secondary-btn");
    }));
    assert.match(await confirm.innerText(), /Personal/);
  };
  const deletions = () => page.evaluate(() => window.actions.filter(a => a.type === "deleteProviderAccount").map(a => a.accountId));
  await removeFirst();
  await page.keyboard.press("Escape");
  await confirm.waitFor({state:"detached"});
  assert.deepEqual(await deletions(), []);
  await removeFirst();
  await confirm.getByRole("button", {name:"Remove account",exact:true}).click();
  await confirm.waitFor({state:"detached"});
  assert.deepEqual(await deletions(), [first.id]);
  await update([first,{...other,enabled:false}]);
  await connections.locator(".provider-checks summary").click();
  assert.equal(await connections.getByRole("button", {name:"Refresh readiness"}).count(), 0);
  const refreshes = () => page.evaluate(() => window.actions.filter(a => a.type === "refreshReadiness").length);
  const previous = await refreshes();
  await connections.getByRole("button", {name:"Refresh accounts"}).click();
  assert.equal(await refreshes(), previous + 1);
  await page.locator("#settings-nav-switching").click();
  assert.equal(await models.locator(".agent-profile-card").count(), 1);
  assert.doesNotMatch(await models.textContent(), /Claude|Provider order|preferred provider|Auto-switch/);
  await update([first,second]);
  assert.doesNotMatch(await models.textContent(), /Auto-switch|Rotation strategy/);
  assert.equal(await models.locator(".agent-profile-card").count(), 1);
  assert.doesNotMatch(await models.textContent(), /Claude|Provider order/);
  await update([first,second,other]);
  assert.equal(await models.locator(".agent-profile-card").count(), 2);
  assert.doesNotMatch(await models.textContent(), /Advanced|Retry interval|Provider order|Return to preferred provider/);
  assert.doesNotMatch(await models.textContent(), /Auto-switch|Rotation strategy/);
  assert.match(await models.innerText(), /Resume after reset/);
  // Import can change settings while the sheet stays open. Keep only explicit local edits.
  const resume = models.getByRole("checkbox", { name: "Resume after reset" });
  await resume.uncheck();
  await update([first,second,other]);
  assert.equal(await resume.isChecked(), false, "preserve a pending edit on refresh");
  await closeSettings();
  await openSettings();
  await page.locator("#settings-nav-switching").click();
  assert.equal(await resume.isChecked(), true);
  await update([first,second,other], { limitPolicy: { ...base.limitPolicy, resume_with_earliest:false } });
  assert.equal(await resume.isChecked(), false, "show imported auto-resume");
  await page.locator("#settings-nav-general").click();
  const tokenSwitch = general.getByRole("switch", { name: "Show tokens in the chat list" });
  assert.equal(await tokenSwitch.getAttribute("aria-checked"), "false");
  await tokenSwitch.click();
  await general.locator('[role=switch][aria-checked=true]').waitFor();
  await tokenSwitch.click();
  await general.locator('[role=switch][aria-checked=false]').waitFor();
  assert.deepEqual(await page.evaluate(() => window.actions.filter(a => a.type === "setShowChatTokens").map(a => a.enabled)), [true,false]);
  assert.equal(await general.locator("select").first().locator("option").count(), 2);
  await closeSettings();
  const reset = new Date(Date.now() + 3600000).toISOString();
  await update([first, second,
    { ...account("Hourly", 16), usage:{five_hour:{used_percent:100,reset_at:reset},weekly:{used_percent:16}} },
    { ...account("Weekly", 100), usage:{five_hour:{used_percent:0},weekly:{used_percent:100,reset_at:reset}} },
  ]);
  await switcher.click();
  await menu.locator(".limited-accounts").click();
  const limited = menu.locator(".account-option.limited");
  assert.equal(await limited.count(), 2);
  for (const row of await limited.all()) {
    assert.equal(await row.getAttribute("aria-disabled"), "true");
    assert.equal(await row.evaluate(el => getComputedStyle(el).opacity), "1");
    assert.equal(await row.evaluate(el => getComputedStyle(el).pointerEvents), "none");
    assert.match(await row.locator(".account-summary-state").innerText(), /Limited until/);
    assert.equal(await row.locator(".account-limits .low").innerText(), "0%");
  }
  await update([first,second,{...other,availability:"limited",reset_at:reset,usage:null}]);
  await menu.locator(".limited-accounts").click();
  assert.match(await limited.getAttribute("title"), /Limited until/);
  assert.doesNotMatch(await limited.innerText(), /unknown|checking limits/i);
  await page.keyboard.press("Escape");
  await menu.waitFor({state:"detached"});
  await update([first,second]);
  await switcher.click();
  assert.equal(await switcher.innerText(), "Auto");
  const autoChoice = menu.getByRole("menuitemradio", {name:"Auto — Codex", exact:true});
  assert.equal(await autoChoice.innerText(), "Auto");
  await update([first,second,other,account("Other 2",2,"claude_code")], {initialAgent:"codex"});
  assert.equal(await menu.getByRole("menuitemradio", {name:/^Auto — /}).count(),2);
  assert.equal(await menu.locator(".rotation-preview span").first().innerText(),"Work");
  await update([first,second]);
  assert.equal(await menu.locator(".rotation-preview span").first().innerText(), "Work");
  const forecastLabels = () => menu.locator(".rotation-preview small").allInnerTexts();
  assert.deepEqual(await forecastLabels(), ["Current account", "Next"]);
  await update([first,second,account("Team", 30)]);
  assert.deepEqual(await forecastLabels(), ["Current account", "Next", "Next"]);
  assert.deepEqual(await menu.locator(".rotation-preview span").allInnerTexts(), ["Work", "Team", "Personal"]);
  await update([first,second]);
  const rotate = menu.getByRole("menuitemcheckbox", { name:/Auto-switch accounts/ });
  const strategies = menu.locator('.rotation-option[role="menuitemradio"]');
  assert.equal(await rotate.getAttribute("aria-checked"), "true");
  assert.equal(await strategies.count(), 2);
  await menu.getByRole("menuitemradio", { name:/In order/ }).click();
  await rotate.click();
  assert.equal(await rotate.getAttribute("aria-checked"), "false");
  assert.equal(await strategies.count(), 0);
  await page.keyboard.press("Escape");
  await menu.waitFor({state:"detached"});
  await openSettings();
  await page.locator("#settings-nav-switching").click();
  await models.getByRole("checkbox", { name:"Resume after reset" }).uncheck();
  await page.getByRole("button", { name:"Save changes" }).click();
  await general.waitFor({state:"detached"});
  await switcher.click();
  assert.equal(await rotate.getAttribute("aria-checked"), "false");
  await menu.locator(".account-option").filter({hasText:"Personal"}).click();
  await update([second]);
  assert.equal(await switcher.innerText(), "Choose connection");
  await page.locator(".composer textarea").first().fill("Check this");
  await page.locator(".composer textarea").first().press("Enter");
  assert.equal(await page.evaluate(() => window.actions.filter(a => a.type === "submit").length), 0);
  await switcher.click();
  await menu.locator(".account-option").filter({hasText:"Work"}).click();
  await page.locator(".composer textarea").first().press("Enter");
  const submit = await page.evaluate(() => window.actions.find(a => a.type === "submit"));
  assert.equal(submit.rotateAccounts, false);
  assert.equal(submit.rotationStrategy, "in_order");
  assert.equal(submit.agent, "codex");
  assert.equal(submit.pinnedAccountId, "Work");
  assert.equal(submit.model, "gpt-test");
  const completed = {
    id:"finished", title:"Finished task", status:"review", active_agent:"codex",
    pinned_account_id:first.id, provider_account_id:first.id, permission:"read_only",
    rotate_accounts:true, execution_backend:"host", task_budget:{mode:"unlimited"},
  };
  const limitedFirst = {...first, availability:"limited", reset_at:reset};
  const openChat = (accounts, changes = {}) => update(accounts, {
    selectedThreadId:completed.id, threads:[{...completed, ...changes}], queueAvailable:true,
  });
  const draft = page.locator(".composer textarea").first();
  // Use the real textarea so Chromium decides where soft line breaks fall.
  {
    const prompts = ["First request", "Second request"];
    const id = "history";
    const events = prompts.map((text, i) => ({
      id: String(i), thread_id: id, turn_id: String(i), ts: new Date(i).toISOString(),
      role: "user", kind: "user_message", text, data: {},
    }));
    const details = { repos:[], turns:[], events, queued:[], cloudRuns:[], approvals:[], activities:[] };
    const before = await page.evaluate(() => window.actions.filter(a => a.type === "submit" || a.type === "sendModelChat").length);
    for (const modelChat of [undefined, { name:"Demo", connection:"demo" }]) {
      await update([first], {selectedThreadId:id, threads:[{...completed, id, modelChat}], details});
      const box = modelChat ? page.locator(".model-compose-input textarea") : draft;
      const expectKey = async (key, value) => {
        await box.press(key);
        assert.equal(await box.inputValue(), value, key);
      };
      await box.fill("Unfinished");
      await box.evaluate(el => el.setSelectionRange(3,3));
      await expectKey("ArrowUp", prompts[1]);
      await box.press("End");
      await page.keyboard.insertText(" edited");
      await expectKey("ArrowUp", prompts[0]);
      await expectKey("ArrowUp", prompts[0]);
      await expectKey("ArrowDown", prompts[1] + " edited");
      await expectKey("ArrowDown", "Unfinished");
      assert.equal(await box.evaluate(el => el.selectionStart), 3);
      for (const text of ["first\nsecond\nthird", "wrapped text ".repeat(45)]) {
        await box.fill(text);
        await expectKey("ArrowUp", text);
        assert.ok(await box.evaluate(el => el.selectionStart < el.value.length));
        await box.evaluate(el => el.setSelectionRange(1,1));
        await expectKey("ArrowUp", prompts[1]);
        await box.fill(text + " edited");
        await box.evaluate(el => el.setSelectionRange(1,1));
        await expectKey("ArrowDown", text + " edited");
        assert.ok(await box.evaluate(el => el.selectionStart > 1));
        await box.press("Control+End");
        await expectKey("ArrowDown", text);
        assert.equal(await box.evaluate(el => el.selectionStart), 1);
      }
      await box.fill("keep");
      await expectKey("Shift+ArrowUp", "keep");
      await expectKey("ArrowUp", "keep");
      await box.fill("");
      await expectKey("ArrowUp", prompts[1]);
      await expectKey("ArrowDown", "");
    }
    // A reply to ↑ must never overwrite text typed while looking up an old page.
    const paged = "paged-history";
    const reply = {...events[1], thread_id:paged, role:"assistant", kind:"assistant_text"};
    await update([first], {
      selectedThreadId:paged, threads:[{...completed, id:paged}],
      details:{...details, hasEarlierEvents:true, events:[reply]},
    });
    await draft.fill("New");
    await draft.press("ArrowUp");
    const lookup = await page.evaluate(() => window.actions.findLast(a => a.type === "earlierPrompts"));
    assert.deepEqual(lookup.cursor, {partId:paged, before:reply.id});
    await page.keyboard.insertText(" draft");
    await post({type:"operationResult", requestId:lookup.requestId, value:{texts:[prompts[0]], older:null}});
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())));
    assert.equal(await draft.inputValue(), "New draft");
    assert.equal(await page.evaluate(() => window.actions.filter(a => a.type === "submit" || a.type === "sendModelChat").length), before);
  }
  await openChat([limitedFirst,second]);
  await switcher.click();
  assert.equal(await rotate.getAttribute("aria-checked"), "true", "existing chat owns its switch");
  await rotate.click();
  const rotation = await page.evaluate(() => window.actions.filter(a => a.type === "setAccountRotation"));
  assert.equal(rotation.length, 1);
  assert.equal(rotation[0].threadId, completed.id);
  assert.equal(rotation[0].enabled, false);
  await page.keyboard.press("Escape");
  await menu.waitFor({state:"detached"});
  await draft.fill("Next instruction");
  assert.equal(await page.getByRole("button", {name:"New chat with context"}).count(), 0);
  await page.getByRole("button", {name:"Search conversations"}).click();
  const row = page.locator(".session-history-sheet .session-row").filter({hasText:completed.title});
  await row.hover();
  await row.locator(".session-remove").click();
  await page.getByRole("menuitem", {name:"New chat with context"}).click();
  await page.locator(".session-history-sheet").waitFor({state:"detached"});
  const fork = await page.evaluate(() => window.actions.find(a => a.type === "newSessionWithContext"));
  assert.equal(fork.threadId, completed.id);
  assert.ok(!("draft" in fork));
  await post({type:"readContextDraft", threadId:completed.id, requestId:"read-one"});
  await page.waitForFunction(()=>window.actions.some(a=>a.type==="contextDraftText"));
  assert.deepEqual(await page.evaluate(() => window.actions.find(a => a.type === "contextDraftText")),
    {type:"contextDraftText", requestId:"read-one", text:"Next instruction"});
  await post({type:"readContextDraft", threadId:"another-chat", requestId:"read-other"});
  await page.waitForFunction(()=>window.actions.some(a=>a.requestId==="read-other"));
  assert.equal(await page.evaluate(() => window.actions.find(a => a.requestId === "read-other").text), undefined);
  assert.equal(await draft.inputValue(), "Next instruction");
  await openChat([limitedFirst], {rotate_accounts:false});
  assert.match(await page.locator(".send-btn").getAttribute("title"), /wait for a reset/);
  assert.equal(await page.getByRole("button", {name:"New chat with context"}).count(), 0);
  assert.ok(await page.locator(".send-btn").isEnabled());
  await openChat([limitedFirst,second], {task_budget:{mode:"weekly_percent",limit_percent:10}});
  assert.ok(await page.locator(".send-btn").isDisabled());
  await openChat([limitedFirst,second]);
  await draft.press("Enter");
  const followUps = await page.evaluate(() => window.actions.filter(a => a.type === "submit" && a.threadId));
  assert.equal(followUps.length, 1);
  assert.equal(followUps[0].threadId, completed.id);
  assert.equal(followUps[0].delivery, "now");
  assert.equal(followUps[0].pinnedAccountId, undefined);
  assert.equal(followUps[0].message, "Next instruction");
  await page.setViewportSize({width:1450,height:790});
  const waiting = {...completed,status:"waiting_for_limit",limit_reset_at:reset};
  await update([limitedFirst], {selectedThreadId:waiting.id,threads:[waiting],
    details:{thread:waiting,repos:[],turns:[],events:[],queued:[],cloudRuns:[],approvals:[],
      activities:[{id:"limit",kind:"thread.agent_limited",ts:new Date().toISOString(),
        payload:{agent:"codex",reset_at:reset}}]}});
  assert.match(await page.locator(".transition-row").innerText(), /Codex rate-limited[\s\S]*Resets at/);
  assert.equal(await page.locator(".context-actions").count(), 0);
  assert.equal(await switcher.innerText(), first.label, "keep the limit notice in the conversation");
  assert.match(await switcher.getAttribute("title"), /limit/i);
  const demo = (kind,text,data) => ({id:text,kind,text,data,role:"app",thread_id:waiting.id,turn_id:"one",ts:new Date().toISOString()});
  const widget = `<button id="demo">Waiting</button><script>
    const send=(method,id)=>parent.postMessage({jsonrpc:"2.0",method,id},"*");
    onmessage=({data})=>{
      if(data.id===1) send("ui/notifications/initialized");
      if(data.method==="ui/notifications/tool-result") demo.textContent=data.params.structuredContent.name;
    };
    send("ui/initialize",1);
    parent.postMessage({type:"snapshot",snapshot:null},"*");
  </script>`;
  const events = [
    demo("provider_activity","agent.started",{detail:"worker"}),
    demo("provider_activity","contextCompaction",{}),
    demo("provider_activity","enteredReviewMode",{}),
    demo("provider_activity","exitedReviewMode",{}),
    demo("mcp_widget","widget",{html:widget,server:"demo",arguments:{},result:{structuredContent:{name:"Ready"}}}),
  ];
  const fields = {count:{type:"integer",minimum:1,maximum:3}, flag:{type:"boolean"},
    tags:{type:"array",items:{anyOf:[{const:"a",title:"A"},{const:"b",title:"B"}]}}};
  const prompt = {id:"form",thread_id:waiting.id,questions:[{id:"mcp",header:"demo",isSecret:true,question:"Pick",
    mcp:{schema:{properties:fields,required:["count"]}}}]};
  await update([first], {selectedThreadId:waiting.id,threads:[waiting],
    details:{thread:waiting,repos:[],turns:[],events,queued:[],cloudRuns:[],approvals:[],activities:[],questions:[prompt]}});
  assert.equal(await page.locator(".provider-activity").count(),4);
  assert.equal(await page.locator(".pending-questions").count(),1);
  assert.equal(await page.locator(".mcp-widget iframe").count(),0);
  await page.locator(".mcp-widget button").click();
  await page.frameLocator(".mcp-widget iframe").getByText("Ready").waitFor();
  assert.equal(await page.locator(".mcp-widget iframe").getAttribute("sandbox"), "allow-scripts");
  const form = page.locator(".mcp-form");
  const answers = () => page.evaluate(()=>window.actions.filter(a=>a.type==="answerQuestions"));
  async function foldRequest(card, content, refresh) {
    const replies = () => page.evaluate(() => window.actions.filter(a =>
      ["answerQuestions","dismissQuestions","resolveApproval","agentAnswer","stopThread"].includes(a.type)).length);
    const before = await replies();
    const toggle = card.locator(".prompt-toggle");
    assert.equal(await toggle.count(), 1);
    assert.equal(await toggle.getAttribute("aria-expanded"), "true");
    await toggle.click();
    if (refresh) await refresh();
    assert.equal(await toggle.getAttribute("aria-expanded"), "false");
    assert(await card.locator(".question-close").isVisible());
    assert(await card.locator(".prompt-summary").isVisible());
    assert(await content.isHidden());
    assert((await card.boundingBox()).height <= 50);
    await toggle.press("Space");
    assert.equal(await toggle.getAttribute("aria-expanded"), "true");
    assert(await content.isVisible());
    assert.equal(await replies(), before);
  }
  await form.locator("input").fill("5");
  await form.locator(".primary-btn").click();
  assert.equal((await answers()).length,0);
  await form.locator("input").fill("2");
  await form.locator("select").first().selectOption("false");
  await form.locator("select").last().selectOption(["a","b"]);
  await foldRequest(form, form.locator("input"));
  await form.locator(".primary-btn").click();
  const [reply] = await answers();
  assert.equal(reply.threadId,waiting.id);
  assert.equal(reply.id,prompt.id);
  assert.deepEqual(JSON.parse(reply.answers.mcp[0]),{action:"accept",content:{count:2,flag:false,tags:["a","b"]}});
  const askToStop = (questions, approvals = []) => update([first], {
    selectedThreadId:waiting.id, threads:[waiting],
    details:{thread:waiting,repos:[],turns:[],events:[],queued:[],cloudRuns:[],approvals,activities:[],questions}
  });
  for (const [id, control] of [["fields","cross"],["url","escape"],["cancel","button"]]) {
    const request = {...prompt,id};
    if (id === "url") request.questions = [{...prompt.questions[0],mcp:{url:"https://example.org/"}}];
    await askToStop([request]);
    if (control === "escape") await form.locator(".primary-btn").press("Escape");
    else await form.locator(control === "cross" ? ".question-close" : ".mcp-buttons button:last-child").click();
    const action = await page.evaluate(()=>window.actions.filter(a=>a.type==="dismissQuestions").at(-1));
    assert.equal(action.id,id);
    assert.equal(action.threadId,waiting.id);
    assert.equal((await answers()).length,1);
  }
  for (const kind of ["command","file_change","tool"]) {
    await askToStop([], [{id:kind, kind, thread_id:waiting.id,agent:"codex",tool_name:"demo"}]);
    const approval = page.locator(".approval-card");
    await foldRequest(approval, approval.locator(".deny"));
    if (kind === "file_change") await approval.locator(".deny").press("Escape");
    else await approval.locator(".question-close").click();
    const action = await page.evaluate(()=>window.actions.filter(a=>a.type==="resolveApproval").at(-1));
    assert.equal(action.id,kind);
    assert.equal(action.decision,"abort");
  }

  const manual = {...waiting, id:"manual-approval", status:"running", permission:"ask"};
  await update([first], {selectedThreadId:manual.id,threads:[manual],
    details:{thread:manual,repos:[],turns:[],events:[],queued:[],cloudRuns:[],activities:[],questions:[],
      approvals:[{id:"write",kind:"tool",thread_id:manual.id,agent:"claude_code",tool_name:"Write"}]}});
  await page.locator(".permission-chip").filter({hasText:"Ask me"}).waitFor();
  await page.locator(".approval-card .prompt-toggle").click();
  await page.locator(".approval-card .question-close").click();
  assert.equal(await page.evaluate(()=>window.actions.filter(a=>a.type==="resolveApproval").at(-1).decision),"abort");

  async function checkQuestionPages() {
    const ask = (...questions) => update([first], {selectedThreadId:waiting.id,threads:[waiting],
      details:{thread:waiting,repos:[],turns:[],events:[],queued:[],cloudRuns:[],approvals:[],activities:[],questions}});
    const choice = { id:"format",header:"Format",question:"Which format?",options:[{label:"PDF"},{label:"CSV"}] };
    const title = { id:"title",header:"Title",question:"File name?" };
    const pair = {id:"pair",thread_id:waiting.id,questions:[choice,title]};
    const card = page.locator(".question-pages");
    const counter = card.locator(".question-pager bdi");
    const next = card.getByRole("button",{name:"Next question",exact:true});
    const previous = card.getByRole("button",{name:"Previous question"});
    const submit = card.locator(".user-question-submit");
    const custom = card.locator("textarea");
    const dismissals = () => page.evaluate(()=>window.actions.filter(a=>a.type==="dismissQuestions"));
    await ask(pair);
    assert.equal(await card.locator(".user-question-section").count(),1);
    assert.equal(await counter.innerText(),"1/2");
    assert(await previous.isDisabled());
    await next.click();
    assert.equal(await counter.innerText(),"2/2");
    assert(await next.isDisabled());
    await custom.fill("Weekly report");
    await foldRequest(card, custom, () => ask(pair));
    assert.equal(await counter.innerText(),"2/2");
    assert.equal(await custom.inputValue(),"Weekly report");
    await submit.click();
    assert.equal(await counter.innerText(),"1/2");
    assert(await submit.isDisabled());
    await card.getByText("CSV",{exact:true}).click();
    await next.click();
    await ask(pair);
    assert.equal(await card.count(),1,"refreshing chat details must not duplicate a form");
    assert.equal(await custom.inputValue(),"Weekly report");
    assert.equal((await answers()).length,1);
    await submit.click();
    assert.deepEqual((await answers()).at(-1).answers,{format:["CSV"],title:["Weekly report"]});
    await ask({...pair,id:"several",questions:[choice,{...choice,id:"sections",multiSelect:true},title]});
    await card.getByText("PDF",{exact:true}).click();
    assert.equal(await counter.innerText(),"2/3");
    await card.getByText("PDF",{exact:true}).click();
    await card.getByText("CSV",{exact:true}).click();
    assert.equal(await counter.innerText(),"2/3");
    await submit.click();
    assert.equal(await counter.innerText(),"3/3");
    await previous.click();
    assert.equal(await card.locator('[aria-pressed=true]').count(),2);
    await foldRequest(card, custom);
    assert.equal(await card.locator('[aria-pressed=true]').count(),2);
    await next.click();
    await custom.fill("draft");
    await custom.press("Escape");
    assert.equal((await dismissals()).at(-1).id,"several");
    assert.equal((await answers()).length,2);
    const one = {...pair,id:"one",questions:[title]};
    await ask(one);
    assert.equal(await counter.count(),0);
    assert.equal(await custom.inputValue(),"");
    await custom.fill("Discard this");
    await card.locator(".question-close").click();
    assert.equal((await dismissals()).at(-1).threadId,waiting.id);
    assert.equal((await dismissals()).at(-1).id,"one");
    assert(!("answers" in (await dismissals()).at(-1)));
    await ask({...one,id:"empty",questions:[]});
    assert.equal(await card.count(),0);
    await ask(one,{...one,id:"two"});
    assert.equal(await card.count(),1,"only one question may be visible across simultaneous prompts");
    assert.equal(await counter.innerText(),"1/2");
    await custom.fill("First");
    await next.click();
    assert.equal(await counter.innerText(),"2/2");
    assert.equal(await custom.inputValue(),"");
    await custom.fill("Second");
    await previous.click();
    assert.equal(await custom.inputValue(),"First");
    await card.locator(".question-close").click();
    assert.equal((await dismissals()).at(-1).id,"one");
    await ask({...one,id:"two"});
    assert.equal(await counter.count(),0);
    assert.equal(await custom.inputValue(),"Second");
    await custom.press("Enter");
    assert.equal((await answers()).at(-1).id,"two");
    assert.deepEqual((await answers()).at(-1).answers,{title:["Second"]});
    const viewport = page.viewportSize();
    await page.setViewportSize({width:320,height:500});
    await ask({...pair,id:"long",questions:[{...choice,header:"Header ".repeat(20),
      options:Array.from({length:15},(_,i)=>({label:"Choice "+i,description:"Description ".repeat(5)}))},title]});
    const section = card.locator(".user-question-section");
    assert(await section.evaluate(el=>el.clientHeight>0 && el.scrollHeight>el.clientHeight));
    await section.evaluate(el=>el.scrollTop=el.scrollHeight);
    for (const control of [next,card.locator(".prompt-toggle"),card.locator(".question-close"),custom,submit]) {
      const box = await control.boundingBox();
      assert(box && box.x>=0 && box.y>=0 && box.x+box.width<=320 && box.y+box.height<=500);
    }
    await next.click();
    assert.equal(await section.evaluate(el=>el.scrollTop),0);
    await custom.fill("Line one");
    await custom.press("Shift+Enter");
    assert.equal(await custom.inputValue(),"Line one\n");
    assert.equal(await counter.innerText(),"2/2");
    await ask();
    assert.equal(await page.locator(".pending-questions").count(),0,"resolved forms must leave the chat");
    const saved = {id:"answer",thread_id:waiting.id,turn_id:"form-turn",role:"system",
      kind:"question_answered",ts:new Date().toISOString(),data:{answers:[
        {question:choice.question,values:["CSV","PDF"]},
        {question:title.question,values:["<b>Literal</b>\n" + "long".repeat(90)]},
      ]}};
    const history = events => update([first],{selectedThreadId:waiting.id,threads:[waiting],
      details:{thread:waiting,repos:[],turns:[],events,queued:[],cloudRuns:[],approvals:[],activities:[],questions:[]}});
    await history([saved]);
    const answer = page.locator(".form-answers");
    await answer.waitFor();
    assert.deepEqual(await answer.locator(".form-answer-value").allTextContents(), ["CSV","PDF",saved.data.answers[1].values[0]]);
    assert.equal(await answer.locator("b").count(),0);
    assert.equal(await answer.getByRole("button",{name:"Edit and resend message"}).count(),0);
    assert.equal(await answer.locator(".message-actions button").count(),1);
    assert.ok(await answer.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    const tool = {...saved,id:"tool",role:"tool",kind:"tool_use",text:"request_user_input",data:{input:{questions:[choice,title]}}};
    await history([saved,tool]);
    assert.equal(await answer.count(),1);
    assert.equal(await page.locator(".question-history").count(),0);
    await answer.locator("summary").click();
    assert.match(await answer.locator("details").innerText(),/PDF\s*CSV/);
    await history([]);
    await page.setViewportSize(viewport);
  }
  await checkQuestionPages();
  const groups = [
    {id:"dev-group", name:"Dev", accounts:[first.id,other.id], reserve:"none", lend:false},
    {id:"web-group", name:"Web", accounts:[second.id], reserve:"none", lend:false},
  ];
  const capped = {...other, usage:{five_hour:{used_percent:100,reset_at:reset},weekly:{used_percent:45}}};
  const showGroup = status => update([first,second,capped], {
    selectedThreadId:completed.id, threads:[{...completed,status,account_route:groups[0].id}],
    limitPolicy:{...base.limitPolicy,account_groups:groups}, queueAvailable:true,
  });
  for (const status of ["running","awaiting_approval"]) {
    await showGroup(status);
    await switcher.click();
    const dev = menu.locator(".gp-pick").first();
    assert.equal(await menu.locator(".gp-account").count(),0);
    assert.equal(await dev.locator(".gp-workers").innerText(), "1");
    assert.equal(await dev.getByRole("img", {name:"Working accounts 1"}).count(),1);
    assert.equal(await dev.locator('[aria-label="Available 1 of 2"]').count(), 1);
    await dev.hover();
    const tip = page.locator(".gp-tip");
    assert.match(await tip.innerText(), /Available 1 of 2\s*Free\s*0\s*At limit\s*1/);
    assert.match(await tip.innerText(), /Finished task/);
    assert.equal(await tip.getByRole("img", {name:"Active tasks 1"}).count(),1);
    assert.match(await tip.innerText(), /Next reset/);
    const expectedReset = new Intl.DateTimeFormat(process.env.QA_LOCALE || "en-US",
      { timeZone:"Europe/Warsaw", hour:"numeric", minute:"2-digit" }).format(new Date(reset));
    assert.ok((await tip.innerText()).replace(/\s/g, " ").includes(expectedReset.replace(/\s/g, " ")), expectedReset);
    assert.ok(!(await menu.innerText()).includes("·"));
    assert.match(await tip.innerText(), /0%/);
    await menu.locator(".gp-search input").fill("Other");
    assert.equal(await menu.locator(".gp-pick").count(),1);
    await dev.hover();
    assert.equal(await tip.locator(".gp-table").count(),3);
    await menu.locator(".gp-mode").first().click();
    await menu.getByRole("menuitemradio",{name:"In order",exact:true}).click();
    assert.equal(await menu.locator(".gp-search input").inputValue(),"Other");
    await menu.locator(".gp-search input").fill("");
    await menu.locator(".gp-pick").nth(1).click();
    await menu.waitFor({state:"detached"});
    assert.match(await switcher.innerText(), /Web/);
    await switcher.click();
    await menu.locator(".gp-pick").first().click();
    await menu.waitFor({state:"detached"});
  }
  // The group counts accounts. The table counts active chats on each account.
  const taskLimited = {...capped,id:"Limited",label:"Limited"};
  const taskGroup = {...groups[0],name:"Mobile application development and testing",
    accounts:[first.id,other.id,taskLimited.id],allow_multiple:true,allow_parallel:true};
  const taskMembers = [first,other,taskLimited,second];
  const active = [first,first,first,other].map((owner,i) => ({...completed,id:"active-"+i,
    status:i===1 ? "awaiting_approval" : "running", account_route:taskGroup.id,
    provider_account_id:owner.id,pinned_account_id:owner.id}));
  const taskSnapshot = (threads,group=taskGroup) => update(taskMembers,{
    threads,limitPolicy:{...base.limitPolicy,account_groups:[group,groups[1]]}
  });
  const groupRows = menu.locator(".gp-pick");
  const taskTable = page.locator(".gp-tip");
  const loadByAccount = () => taskTable.locator("tbody tr").evaluateAll(rows => Object.fromEntries(
    rows.map(row=>[row.querySelector(".gp-identity > span:last-child").textContent,
      row.querySelector(".gp-tasks")?.textContent ?? null])));
  for (const width of [490,360,282]) {
    await page.setViewportSize({width,height:970});
    await taskSnapshot([...active,completed]);
    await switcher.click();
    await groupRows.first().hover();
    await taskTable.waitFor();
    const positions = await groupRows.evaluateAll(rows => rows.map(row=>{
      const name = row.querySelector("strong");
      return [name.scrollWidth>name.clientWidth && getComputedStyle(name).textOverflow==="ellipsis",
        ...["strong + span",".gp-workers svg"].map(sel=>row.querySelector(sel).getBoundingClientRect().x)];
    }));
    assert.deepEqual(positions[0],[true,...positions[1].slice(1)]);
    assert.equal(positions[1][0],false);
    assert.equal(await groupRows.first().locator("strong").getAttribute("title"),taskGroup.name);
    assert.equal(await groupRows.first().locator(".gp-status").count(),0);
    assert.equal(await groupRows.first().locator(".gp-workers").innerText(),"2");
    const expected = {Personal:"3",Other:"1",Limited:null};
    assert.deepEqual(await loadByAccount(),expected);
    assert.ok(await taskTable.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    const spacing = await taskTable.locator(".gp-tasks").evaluateAll(badges=>badges.map(b=>{
      const row=b.closest("tr"), rect=b.getBoundingClientRect();
      const left = row.querySelector(".gp-identity").getBoundingClientRect().right;
      const right = row.querySelector(".gp-plan").getBoundingClientRect().left;
      return [rect.left,rect.left-left,right-rect.right,
        b.lastElementChild.getBoundingClientRect().left-b.firstElementChild.getBoundingClientRect().right];
    }));
    assert.deepEqual(spacing[0],spacing[1]);
    assert.ok(spacing[0][1]>=4 && Math.abs(spacing[0][1]-spacing[0][2])<1);
    assert.equal(spacing[0][3],4);
    await taskTable.getByRole("button",{name:"Account",exact:true}).click();
    assert.deepEqual(await loadByAccount(),expected);
    await taskSnapshot(active,{...taskGroup,allow_parallel:false});
    assert.equal(await groupRows.first().locator(".gp-status").innerText(),"Queue");
    await taskSnapshot([completed]);
    assert.equal(await groupRows.first().locator(".gp-workers").innerText(),"0");
    assert.equal(await taskTable.locator(".gp-tasks").count(),0);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await menu.waitFor({state:"detached"});
  }
  await page.setViewportSize(viewport);
  // The group table is a view of saved order. No sorting gesture writes policy.
  const tableMembers = [
    {...first, plan:"pro", usage:{five_hour:{used_percent:30, reset_at:reset},weekly:{used_percent:80}}},
    {...other, plan:"plus", usage:{five_hour:{used_percent:100,reset_at:new Date(Date.parse(reset)+86400000).toISOString()},
      weekly:{used_percent:40,reset_at:new Date(Date.parse(reset)+7200000).toISOString()}}},
    {...account("No timing",10), usage:null},
  ];
  const tableGroups = [{...groups[0],accounts:tableMembers.map(a=>a.id)},groups[1]];
  const showTable = value => update([...tableMembers,second],{ limitPolicy:{...base.limitPolicy,account_groups:value} });
  await showTable(tableGroups);
  await switcher.click();
  const source = menu.locator(".gp-pick").first();
  const table = page.locator(".gp-tip");
  const changeLog = () => page.evaluate(() => window.actions.filter(a => a.type==="setAccountGroups"));
  const writes = (await changeLog()).length;
  await source.hover();
  await table.waitFor();
  const identities = () => table.locator(".gp-identity > span:last-child").allTextContents();
  assert.deepEqual(await identities(),["Personal","Other","No timing"]);
  assert.equal(await table.locator("tbody time").last().getAttribute("datetime"),tableMembers[1].usage.weekly.reset_at);
  assert.equal(await table.locator("time span").first().innerText(), new Intl.DateTimeFormat("en",
    {weekday:"short", timeZone:"Europe/Warsaw"}).format(new Date(reset)));
  const colors = await table.locator("tbody time, .gp-percent.low").evaluateAll(els=>els.map(el=>getComputedStyle(el).color));
  assert.deepEqual(colors,Array(3).fill("rgb(255, 166, 94)"));
  const sortBy = async (label,expected) => {
    await table.getByRole("button",{name:label,exact:true}).click();
    assert.deepEqual(await identities(),expected);
  };
  const reverse = ["Other","Personal","No timing"], forward = ["Personal","Other","No timing"];
  await sortBy("Reset",reverse);
  await sortBy("Account",["No timing","Other","Personal"]);
  await sortBy("Plan",reverse);
  await sortBy("Week",forward);
  await sortBy("5h",reverse);
  await sortBy("5h",forward);
  assert.equal((await changeLog()).length,writes);
  const move = table.locator(".gp-folder").first();
  await move.click();
  const destinations = page.locator(".gp-move-menu");
  await destinations.waitFor();
  assert.doesNotMatch(await destinations.innerText(), /Dev/);
  await page.keyboard.press("Escape");
  await destinations.waitFor({state:"detached"});
  await table.waitFor();
  await table.locator(".gp-folder:focus").waitFor();
  assert.ok(await move.evaluate(el=>el === document.activeElement));
  await page.keyboard.press("Enter");
  await destinations.locator("button:focus").waitFor();
  await page.keyboard.press("ArrowDown");
  assert.equal(await destinations.locator("button:focus").innerText(), "Ungrouped");
  await page.keyboard.press("ArrowUp");
  assert.match(await destinations.locator("button:focus").innerText(), /^Web/);
  await page.keyboard.press("Enter");
  await table.locator(".gp-undo").waitFor();
  const change = (await changeLog()).at(-1);
  assert.deepEqual(change.previous,tableGroups);
  assert.deepEqual(change.groups.map(g=>g.accounts),[[other.id,"No timing"],[second.id,first.id]]);
  await showTable(change.groups);
  assert.deepEqual(await identities(),["Other","No timing"]);
  await table.locator(".gp-undo button").click();
  assert.deepEqual((await changeLog()).at(-1).previous,change.groups);
  assert.deepEqual((await changeLog()).at(-1).groups,tableGroups);
  await showTable(tableGroups);
  await page.keyboard.press("Escape");
  await table.waitFor({state:"detached"});
  await page.keyboard.press("Escape");
  await menu.waitFor({state:"detached"});
  const fullSize = page.viewportSize();
  const beforePreview = (await changeLog()).length;
  // Start at the bottom. A real pointer must reach the other row, and crossing
  // a row without stopping must still lead to the original table's controls.
  const pointAt = async locator => {
    const box = await locator.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {steps: 20});
  };
  for (const [width,side] of [[360,"top"],[800,"right"],[568,"right"],[360,"bottom"]]) {
    await page.setViewportSize({width,height:780});
    // Move the trigger up to exercise Radix flipping the menu below it.
    const topAnchor = side !== "bottom" ? null : await page.addStyleTag({content:
      ".account-switch-trigger {position:fixed !important;top:30px !important;left:12px !important;z-index:200 !important}"
    });
    await switcher.click();
    const lower = menu.locator(".gp-pick").nth(1);
    const web = page.locator('.gp-tip[aria-label="Web"]');
    await lower.hover();
    await web.waitFor();
    for (const target of await menu.locator(".gp-pick, .gp-row:not(.gp-header) .gp-mode, .gp-search input").all()) {
      assert.ok(await target.evaluate(node => {
        const {x,y,width,height} = node.getBoundingClientRect();
        return node.contains(document.elementFromPoint(x + width / 2, y + height / 2));
      }), "the table must not cover group controls");
    }
    const tipBox = await web.boundingBox(), menuBox = await menu.boundingBox();
    assert.ok(tipBox.x >= 0 && tipBox.x + tipBox.width <= width && tipBox.y >= 0 && tipBox.y + tipBox.height <= 780);
    if (side === "top") assert.ok(tipBox.y + tipBox.height <= menuBox.y + 1);
    else if (side === "bottom") assert.ok(tipBox.y >= menuBox.y + menuBox.height - 1);
    else {
      const lowerBox = await lower.boundingBox();
      const middle = lowerBox.y + lowerBox.height / 2;
      assert.ok(tipBox.x >= menuBox.x + menuBox.width && tipBox.width >= 280);
      assert.ok(tipBox.y <= middle && tipBox.y + tipBox.height >= middle);
    }
    // Sample on screen before stopping the pointer can trigger a debounce.
    const visibleGroup = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() =>
      resolve(document.querySelector(".gp-tip")?.getAttribute("aria-label")))));
    await pointAt(source);
    if (side === "right") assert.equal(await visibleGroup(), "Dev");
    await page.locator('.gp-tip[aria-label="Dev"]').waitFor();
    if (side === "right") {
      // The diagonal to the last folder crosses the next group.
      await pointAt(table.locator(".gp-folder").last());
      assert.equal(await visibleGroup(), "Dev");
      await pointAt(source);
    }
    await pointAt(lower);
    if (side === "right") assert.equal(await visibleGroup(), "Web");
    await web.waitFor();
    await pointAt(web.locator("thead button").first());
    await web.locator("thead button").first().click();
    assert.equal(await web.locator(".gp-folder").count(),1);
    if (side === "right") {
      await web.locator(".gp-folder").click();
      await destinations.waitFor();
      const box = await destinations.boundingBox();
      assert.ok(box.x >= menuBox.x + menuBox.width && box.x + box.width <= width);
      await page.keyboard.press("Escape");
      await destinations.waitFor({state:"detached"});
      // Resize without closing the list or hovering again.
      await page.setViewportSize({width:360,height:780});
      await page.waitForFunction(() => {
        const bounds = document.querySelector(".gp-tip")?.getBoundingClientRect();
        return bounds && bounds.right <= innerWidth && bounds.bottom <= document.querySelector(".grouped-menu").getBoundingClientRect().top + 1;
      });
      assert.equal(await visibleGroup(), "Web");
    }
    assert.equal((await changeLog()).length,beforePreview);
    await page.keyboard.press("Escape");
    await table.waitFor({state:"detached"});
    await page.keyboard.press("Escape");
    await menu.waitFor({state:"detached"});
    if (topAnchor) await topAnchor.evaluate(el => el.remove());
  }
  for (const width of [282,359]) {
    await page.setViewportSize({width,height:520});
    await switcher.click();
    await source.focus();
    await page.keyboard.press("Tab");
    assert.ok(await table.locator("thead button").first().evaluate(el=>el===document.activeElement));
    assert.ok(await table.evaluate(el=>el.scrollWidth <= el.clientWidth+1), "group table must fit " + width);
    await move.click();
    await destinations.waitFor();
    assert.ok(await destinations.evaluate(el=>el.offsetHeight>70 && el.getBoundingClientRect().right<=innerWidth));
    for (let i=0;i<3;i++) await page.keyboard.press("Escape");
    await menu.waitFor({state:"detached"});
  }
  await page.setViewportSize(fullSize);
  await showTable(tableGroups);
  await switcher.click();
  const single = menu.locator(".gp-pick").nth(1);
  await single.hover();
  await table.locator(".gp-folder").click();
  await destinations.waitFor();
  assert.ok(await destinations.evaluate(el=>el.clientHeight>=el.scrollHeight-1), "short group must leave room for all actions");
  await destinations.getByRole("button",{name:"Ungrouped"}).click();
  await table.locator(".gp-undo").waitFor();
  await showTable((await changeLog()).at(-1).groups);
  await table.locator(".gp-undo").waitFor();
  assert.match(await single.innerText(), /No accounts/);
  await table.locator(".gp-undo button").click();
  await showTable(tableGroups);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await menu.waitFor({state:"detached"});
  // Two tasks on the same account count once. Missing and ineligible
  // profiles stay in the denominator.
  const mixed = {...groups[0], accounts:[first.id,other.id,"Paused","Manual","Missing","Offline"]};
  const mixedAccounts = [first, second, capped, {...account("Paused",0),enabled:false},
    {...account("Manual",0,"model_api"),api_access:{rotation:false}},
    {...account("Offline",0),authenticated:false}];
  const overview = {
    selectedThreadId:completed.id,
    threads:["running","awaiting_approval"].map((status,i) => ({...completed,status,
      id:i ? "approval" : completed.id, account_route:mixed.id})),
    limitPolicy:{...base.limitPolicy,account_groups:[mixed,groups[1],{...groups[1],id:"empty",name:"Empty",accounts:[]}]},
  };
  await update(mixedAccounts,overview);
  await switcher.click();
  const rows = menu.locator(".gp-pick");
  assert.match(await rows.first().innerText(), /1\/6\s*1/);
  assert.match(await rows.nth(1).innerText(), /1\/1\s*0/);
  assert.match(await rows.last().innerText(), /No accounts/);
  assert.doesNotMatch(await rows.last().innerText(), /0\/0/);
  await rows.first().hover();
  await page.locator(".gp-tip").waitFor();
  assert.equal(await page.locator(".gp-tasks").innerText(),"2");
  await page.keyboard.press("Escape");
  await page.locator(".gp-tip").waitFor({state:"detached"});
  await page.keyboard.press("Escape");
  await menu.waitFor({state:"detached"});
  await openSettings();
  await page.locator("#settings-nav-groups").click();
  const metrics = page.locator(".gp-metrics");
  assert.match(await metrics.innerText(), /Available 1\/6\s*Working 1\s*Free 0/);
  await update(mixedAccounts,{...overview,threads:[completed]});
  assert.match(await metrics.innerText(), /Available 1\/6\s*Working 0\s*Free 1/);
  await closeSettings();
  await update([capped,second],{limitPolicy:{...base.limitPolicy,account_groups:[
    {...groups[0],accounts:[capped.id],reserve:"other"}, {...groups[1],lend:true}]}});
  await switcher.click();
  assert.match(await rows.first().innerText(), /0\/1\s*0/);
  await rows.first().hover();
  assert.match(await page.locator(".gp-tip").innerText(), /Account group\s*Web/);
  assert.deepEqual(errors, []);
  console.log("Passed: loading, empty, single and mixed providers, support link, limited accounts, forecast, stale pin and explicit replacement.");
} catch (error) {
  console.error(await page.evaluate(() => window.actions.slice(-4)), errors, (await page.locator("body").innerText()).slice(0, 800));
  throw error;
} finally {
  await browser.close();
}
