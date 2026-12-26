// Exercise the compiled VS Code webview with synthetic accounts and no service.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { chromium } = createRequire(new URL("../landing/package.json", import.meta.url))("playwright");
const { sponsor } = createRequire(import.meta.url)("../package.json");
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const page = await browser.newPage({ viewport: { width: 800, height: 790 } });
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
  await page.locator(".settings-sheet header button").first().click();
  await general.waitFor({state:"detached"});
};
try {
  await page.setContent('<div id="root" data-view="editor"></div>');
  await page.evaluate(() => {
    let state = {lastAgent:"claude_code"};
    window.actions = [];
    window.acquireVsCodeApi = () => ({
      getState: () => state, setState: next => { state = next; },
      postMessage: value => {
        window.actions.push(value);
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
  assert.doesNotMatch(await general.innerText(), /Default provider|Claude|Model API/);
  assert.equal(await general.getByText("Background service", {exact:true}).count(), 0);
  assert.ok(await general.getByText("Access for new chats", {exact:true}).isVisible());
  const transfer = name => page.locator(".settings-nav").getByRole("button", {name, exact:true});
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
  await page.keyboard.press("Escape");
  await menu.waitFor({state:"detached"});
  await update([first,second]);
  await switcher.click();
  assert.match(await menu.innerText(), /Auto/);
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
  await page.getByRole("button", {name:"New chat with context"}).click();
  assert.deepEqual(await page.evaluate(() => window.actions.find(a => a.type === "newSessionWithContext")),
    { type:"newSessionWithContext", threadId:completed.id, draft:"Next instruction" });
  assert.equal(await draft.inputValue(), "Next instruction");
  await openChat([limitedFirst], {rotate_accounts:false});
  assert.match(await page.locator(".context-actions").innerText(), /wait for a reset/);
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
  assert.deepEqual(errors, []);
  console.log("Passed: loading, empty, single and mixed providers, support link, limited accounts, forecast, stale pin and explicit replacement.");
} catch (error) {
  console.error(await page.evaluate(() => window.actions.slice(-4)), errors, (await page.locator("body").innerText()).slice(0, 800));
  throw error;
} finally {
  await browser.close();
}
