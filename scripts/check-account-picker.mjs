// Standalone design preview. No IDE, service or real accounts.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(new URL("../landing/package.json", import.meta.url))("playwright");
const preview = new URL("../docs/product/account-picker.html", import.meta.url);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const page = await browser.newPage({ locale: "en-US", timezoneId: "Europe/Warsaw", viewport: { width: 430, height: 840 }, deviceScaleFactor: 2 });
const errors = [];
page.on("pageerror", error => errors.push(error.message));
page.setDefaultTimeout(4000);
const action = key => page.locator(`[data-action="${key}"]:visible`);
const click = key => action(key).click();
const escape = () => page.keyboard.press("Escape");
const search = value => page.fill("input[type=search]", value);
const confirm = () => page.click("dialog[open] .danger");
const forecast = () => page.getAttribute(".detail .top", "title");
const sharing = async enabled => {
  await page.check("#advanced");
  await page.locator("#lend").setChecked(enabled);
};
const selected = async key => assert.equal(await action(key).getAttribute("aria-pressed"), "true");
const help = page.getByRole("button", {name: "Как выбирается аккаунт", exact: true});
const helpTip = page.locator("#rotation-tip");
async function checkLimitOptions() {
  const options = page.locator("#reserve");
  assert.doesNotMatch(await options.textContent(), /стратег/iu);
  assert.equal(await options.locator(".reserve-source small:not([role=status])").count(), 0);
  for (const select of await options.locator("select").all()) {
    assert(await select.evaluate(el => el.getAttribute("aria-describedby") === el.parentElement.querySelector("[role=status]").id));
  }
}
async function checkRotationHelp(expected, screenshot) {
  await checkLimitOptions();
  await help.click();
  await checkHelpPosition();
  assert.equal(await helpTip.innerText(), expected);
  assert.equal(await helpTip.locator("*").count(), 0);
  if (screenshot) await helpSnapshot(screenshot);
  await escape();
}
async function helpSnapshot(name) {
  if (!process.argv.includes("--screenshots")) return;
  const tip = await helpTip.boundingBox();
  const legend = await page.locator("#reserve legend").boundingBox();
  assert(await helpTip.evaluate(el => el.scrollHeight <= el.clientHeight));
  const x = Math.min(tip.x, legend.x) - 6, y = Math.min(tip.y, legend.y) - 6;
  await page.screenshot({path:fileURLToPath(new URL("account-picker-" + name + ".png", preview)),
    clip:{x,y,width:Math.max(tip.x+tip.width,legend.x+legend.width)-x+6,
      height:Math.max(tip.y+tip.height,legend.y+legend.height)-y+6}});
}
async function checkHelpPosition() {
  await helpTip.waitFor({state: "visible"});
  const box = await helpTip.boundingBox();
  const button = await help.boundingBox();
  assert(box.y >= button.y + button.height || box.y + box.height <= button.y);
  assert(box.x >= 0 && box.x + box.width <= page.viewportSize().width && box.y >= 0 && box.y + box.height <= page.viewportSize().height);
  assert(await helpTip.evaluate(el => el.scrollWidth <= el.clientWidth));
  assert.equal(await help.getAttribute("aria-expanded"), "true");
}
const contains = async (key, pattern) => assert.match(await action(key).innerText(), pattern);
const modeLabels = { balance: "По квоте", order: "По порядку", off: "Выключено" };
async function checkModeIcon(key, mode) {
  const control = action(key);
  const mark = control.locator(".mode-icon");
  assert((await mark.getAttribute("title")).endsWith("\n" + modeLabels[mode]));
  assert((await control.getAttribute("aria-label") ?? await control.innerText()).includes(modeLabels[mode]));
  const svg = mark.locator("svg");
  assert(await svg.isVisible());
  assert(await svg.evaluate(el => {
    const box = el.getBoundingClientRect();
    const row = el.closest("button").getBoundingClientRect();
    return box.width >= 14 && box.left >= row.left && box.right <= row.right
      && getComputedStyle(el).color === getComputedStyle(el.parentElement).color;
  }));
  return svg.locator("path").getAttribute("d");
}
const counts = async (total, free) => {
  assert.equal(await page.innerText("header strong"), `Аккаунты (${total})`);
  assert.equal(await page.locator("#picker .acct").count(), free);
  assert.equal(await page.locator('#picker [data-action^="expand:"], #picker .members, #picker [aria-expanded]').count(), 0);
};
const fits = async () => {
  const panels = page.locator("main, .detail, #picker, .profile, .group-row, .ungrouped, nav, header, .choice, .availability, .segment, .segment button, .quotas, .status, #reserve, .sharing, #pop[open]");
  assert.deepEqual(await panels.evaluateAll(nodes => nodes.filter(n => n.scrollWidth > n.clientWidth + 1)
    .map(n => [n.className, n.scrollWidth, n.clientWidth])), []);
};
async function snapshot(name, selector = "main") {
  if (!process.argv.includes("--screenshots")) return;
  await page.mouse.move(0, 0);
  await page.screenshot({
    path: fileURLToPath(new URL("account-picker-" + name + ".png", preview)),
    clip: await page.locator(selector).boundingBox(),
  });
}
async function openSettings(id) {
  await click("strategy:" + id);
  await click(id ? "groups:" + id : "defaults");
}
const development = [
  ["alex@example.com", "Plus", "73%", "96%"],
  ["team@example.com", "Plus", "88%", "98%"],
  ["design@example.com", "Max", "0%", "70%"],
  ["mobile@example.com", "Plus", "0%", "23%"],
];
const site = [
  ["web@example.com", "Plus", "14%", "87%"],
  ["test@example.com", "Plus", "0%", "41%"],
  ["stage@example.com", "Plus", "0%", "26%"],
  ["editor@example.com", "Plus", "0%", "32%"],
  ["media@example.com", "Plus", "0%", "14%"],
  ["news@example.com", "Plus", "0%", "33%"],
  ["store@example.com", "Plus", "0%", "10%"],
];
async function checkHint(key, pattern, reset, screenshot, expected) {
  const row = action(key);
  await row.locator(".name").hover();
  const tip = page.getByRole("tooltip");
  await tip.waitFor({state: "visible"});
  const text = await tip.innerText();
  assert.match(text, pattern);
  assert.doesNotMatch(text, /Следующий аккаунт/);
  assert.doesNotMatch(text, /Аккаунт может освободиться/);
  assert.doesNotMatch(text, /Все аккаунты с доступной квотой заняты|Можно выполнять несколько задач одновременно/);
  const capacity = await row.locator(".capacity").allTextContents();
  const total = capacity.length ? Number(capacity[0].split("/")[1]) : 0;
  assert.deepEqual(await tip.locator("th").allTextContents(), total ? ["Аккаунт", "Тариф", "5 ч", "Неделя"] : []);
  const members = tip.locator("tbody tr");
  assert.equal(await members.count(), total);
  if (expected) assert.deepEqual(await members.evaluateAll(rows =>
    rows.map(r => Array.from(r.cells, c => c.textContent.trim()))), expected);
  assert(await members.evaluateAll(rows => rows.every(r => r.clientHeight <= 25
    && r.querySelector(".name").scrollWidth <= r.querySelector(".name").clientWidth
    && Array.from(r.cells).every(c => c.scrollWidth <= c.clientWidth))));
  const count = Number(await row.locator(".working-count").innerText());
  assert.equal(await tip.locator(".tip-accounts > span").count(), count);
  if (count) assert(text.includes(`Аккаунты в работе (${count})`));
  const resetLines = tip.locator(".tip-line").filter({hasText: "Следующий сброс"});
  assert.deepEqual(await resetLines.locator("span").allTextContents(), reset ? ["Следующий сброс"] : []);
  assert.deepEqual(await resetLines.locator("strong").allTextContents(), reset ? [reset] : []);
  assert(await tip.evaluate(el => el.scrollWidth <= el.clientWidth));
  assert.equal(await tip.getAttribute("id"), await row.getAttribute("aria-describedby"));
  const box = await tip.boundingBox();
  const button = await row.boundingBox();
  assert(box.y >= button.y + button.height || box.y + box.height <= button.y);
  assert(box.x >= 0 && box.x + box.width <= page.viewportSize().width && box.y >= 0 && box.y + box.height <= page.viewportSize().height);
  if (screenshot && process.argv.includes("--screenshots")) {
    const menu = await page.locator("main").boundingBox();
    await page.screenshot({path:fileURLToPath(new URL("account-picker-" + screenshot + ".png", preview)),
      clip:{...menu, y:box.y - 38, height:box.height + 45}});
  }
  await escape();
  assert(await tip.isHidden());
}
async function checkGroup(key, title, capacity, status, working) {
  const row = action(key);
  assert.equal((await row.innerText()).replace(/\s+/g, " "), [title, capacity, String(working), status].filter(Boolean).join(" "));
  assert.equal(await row.locator(".working-count").innerText(), String(working));
  assert.equal(await row.locator(".working-count svg > *").count(), 1);
  assert(await row.locator('.working-count svg path[fill="currentColor"]').isVisible());
  assert((await row.getAttribute("aria-label")).endsWith("Работающих аккаунтов " + working));
  assert.equal(await row.locator("..").locator(".change-mode:first-child .mode-icon").count(), 1);
  assert.equal(await row.locator(".availability").innerText(), status);
  assert(await row.evaluate(el => el.clientHeight <= 38 && el.querySelector(".name").clientWidth > 0));
}
async function groupSnapshot(name) {
  if (!process.argv.includes("--screenshots")) return;
  await page.mouse.move(0, 0);
  const first = await action("select:g1").locator("..").boundingBox();
  const last = await (name === "availability" ? page.locator("#picker .cols") : action("select:g2").locator("..")).boundingBox();
  await page.screenshot({
    path: fileURLToPath(new URL("account-picker-" + name + ".png", preview)),
    clip: { x: first.x - 6, y: first.y - 5, width: first.width + 12, height: last.y + last.height - first.y + 10 },
  });
}
try {
  await page.goto(preview.href);
  assert.doesNotMatch(await page.content(), /\u00b7/i);
  assert.equal(await page.title(), "Аккаунты и группы — Infinite AI Workflow");
  assert.match(await page.innerText("#picker .line"), /Группы \(2\)/);
  assert.equal(await action("assign:11").getAttribute("title"), "Добавить sasha@example.com в группу");
  assert.match(await action("select:a11").getAttribute("title"), /^sasha@example\.com \(Max\)\n/);
  await counts(15, 4);
  await checkGroup("select:g1", "Разработка", "1/4", "Готов", 1);
  await checkGroup("select:g2", "Сайт", "0/7", "В работе", 1);
  await checkHint("select:g1", /Свободно 1 из 4.*alex@example.com.*Проверка кода/s, "4:42 PM", "ready", development);
  await checkHint("select:g2", /Свободно 0 из 7.*Лимит исчерпан\s+6.*web@example.com.*Вёрстка/s, "2:19 PM", "hint", site);
  await groupSnapshot("availability");
  await action("strategy:1").press("Tab");
  assert.match(await page.getByRole("tooltip").innerText(), /Свободно 1 из 4.*Следующий сброс\s+4:42 PM/s);
  await escape();
  assert(await page.getByRole("tooltip").isHidden());
  await page.setViewportSize({width: 350, height: 360});
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await action("strategy:2").press("Tab");
  const longTip = page.getByRole("tooltip");
  await longTip.waitFor({state: "visible"});
  await page.keyboard.press("PageDown");
  assert(await longTip.evaluate(el => el.scrollTop > 0));
  await page.keyboard.press("PageUp");
  assert.equal(await longTip.evaluate(el => el.scrollTop), 0);
  await escape();
  await page.setViewportSize({width: 430, height: 840});
  // Two chats on one account still count once. A finished task frees it.
  await page.evaluate(() => {
    chats.push({ title: "Ревью <API>", target: "g1", account: 0, status: "awaiting_approval" });
    chats.push({ title: "Очередь", target: "g1", account: 1, status: "queued" });
  });
  await search("Разработка");
  await checkGroup("select:g1", "Разработка", "1/4", "Готов", 1);
  await checkHint("select:g1", /Проверка кода.*Ревью <API>/s, "4:42 PM");
  await page.evaluate(() => { currentChat.status = "completed"; });
  await search("Разраб");
  await checkHint("select:g1", /alex@example.com\s+Ревью <API>/, "4:42 PM");
  await page.evaluate(() => { chats.find(c => c.status === "awaiting_approval").status = "completed"; });
  await search("");
  await checkGroup("select:g1", "Разработка", "2/4", "Готов", 0);
  await checkHint("select:g1", /Свободно 2 из 4/, "4:42 PM");
  await page.reload();
  await click("strategy:2");
  await selected("applyMode:2:order");
  await snapshot("quick-mode", "main");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await selected("select:g1");
  await checkModeIcon("strategy:2", "balance");
  await checkModeIcon("strategy:0", "balance");
  assert(await action("strategy:2").evaluate(el => el === document.activeElement));
  await search("Сайт");
  await click("strategy:2");
  await click("applyMode:2:off");
  assert.equal(await page.inputValue("input[type=search]"), "Сайт");
  await checkModeIcon("strategy:2", "off");
  await click("strategy:0");
  await click("applyMode:0:order");
  await checkModeIcon("strategy:0", "order");
  await checkModeIcon("strategy:2", "off");
  await escape();
  await selected("select:g1");
  await openSettings(2);
  await selected("mode:off");
  await click("defaults");
  await selected("mode:order");
  await page.reload();
  // Create the third example through the same controls as the user.
  await click("assign:14");
  await click("new:14");
  await page.fill("dialog input", "Документация");
  await page.click("dialog .primary");
  await checkGroup("select:g3", "Документация", "1/1", "Готов", 0);
  await checkHint("select:g3", /Свободно 1 из 1/);
  await checkModeIcon("strategy:3", "balance");
  await click("select:g3");
  await checkGroup("select:g3", "Документация", "1/1", "Готов", 0);
  await openSettings(3);
  const icons = {};
  for (const mode of Object.keys(modeLabels)) icons[mode] = await checkModeIcon("mode:" + mode, mode);
  assert.equal(new Set(Object.values(icons)).size, 3);
  await click("mode:off");
  await escape();
  await selected("select:g3");
  assert.equal(await checkModeIcon("strategy:3", "off"), icons.off);
  await click("select:g2");
  await counts(15, 3);
  await action("select:g1").hover();
  assert.equal(await checkModeIcon("strategy:1", "balance"), icons.balance);
  assert.equal(await checkModeIcon("strategy:2", "order"), icons.order);
  assert.equal(await checkModeIcon("strategy:3", "off"), icons.off);
  assert.equal(await checkModeIcon("strategy:0", "balance"), icons.balance);
  await snapshot("strategies", "#picker");
  await page.reload();
  for (const [key, press] of [["select:g2", "Enter"], ["select:g1", "Space"], ["select:g1", "Enter"]]) {
    await action(key).press(press);
    await selected(key);
    await checkGroup("select:g1", "Разработка", "1/4", "Готов", 1);
    await checkGroup("select:g2", "Сайт", "0/7", "В работе", 1);
    await counts(15, 4);
    const rows = await page.locator("#picker .acct").allTextContents();
    assert.deepEqual(rows.map(text => text.match(/\w+@example.com/)[0]),
      ["sasha@example.com", "tools@example.com", "qa@example.com", "dev@example.com"]);
  }
  for (const query of ["Разработка", "design@example.com"]) {
    await search(query);
    await counts(15, 0);
    await contains("select:g1", /Разработка/);
    assert.equal(await checkModeIcon("strategy:1", "balance"), icons.balance);
    assert.equal(await action("select:g2").count(), 0);
    assert.doesNotMatch(await page.innerText("#picker"), /@example.com/);
    await checkHint("select:g1", /Проверка кода/, "4:42 PM", null, development);
    await escape();
  }
  await click("select:g2");
  await checkModeIcon("strategy:2", "order");
  await checkModeIcon("strategy:0", "balance");
  await snapshot("main");
  await click("strategy:0");
  await snapshot("switching", "#pop");
  await escape();
  await search("Сайт");
  await counts(15, 0);
  await action("strategy:0").press("Enter");
  await click("defaults");
  assert.equal(await page.innerText(".detail h2"), "Аккаунты без группы");
  await selected("mode:balance");
  await click("mode:off");
  await escape();
  await selected("select:g2");
  assert.equal(await page.inputValue("input[type=search]"), "Сайт");
  await checkModeIcon("strategy:0", "off");
  await checkModeIcon("strategy:2", "order");
  await escape();
  await openSettings(2);
  await selected("mode:order");
  await click("mode:balance");
  await escape();
  assert.equal(await checkModeIcon("strategy:2", "balance"), icons.balance);
  assert.equal(await checkModeIcon("strategy:0", "off"), icons.off);
  await openSettings(2);
  await click("mode:order");
  await escape();
  assert.equal(await checkModeIcon("strategy:2", "order"), icons.order);
  await click("select:a11");
  assert.equal(await page.locator("footer").count(), 0);
  await checkModeIcon("strategy:0", "off");
  await openSettings(0);
  await click("mode:order");
  await escape();
  await selected("select:a11");
  await click("select:auto");
  await checkGroup("select:g1", "Разработка", "1/4", "Готов", 1);
  await checkGroup("select:g2", "Сайт", "0/7", "В работе", 1);
  assert.equal(await page.locator("footer").count(), 0);
  await checkModeIcon("strategy:0", "order");
  await openSettings(0);
  await click("mode:balance");
  await escape();
  await selected("select:auto");
  await click("select:g1");
  await click("assign:11");
  await snapshot("add");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await counts(15, 3);
  await checkGroup("select:g2", "Сайт", "1/8", "Готов", 1);
  await selected("select:g1");
  await snapshot("closed");
  await click("undo");
  await counts(15, 4);
  await checkGroup("select:g2", "Сайт", "0/7", "В работе", 1);
  await click("select:a11");
  await click("assign:11");
  await click("move:11:2");
  assert.match(await page.innerText(".pinned"), /sasha@/);
  await checkGroup("select:g2", "Сайт", "1/8", "Готов", 1);
  await checkModeIcon("strategy:2", "order");
  await checkModeIcon("strategy:0", "balance");
  await click("undo");
  await selected("select:a11");
  await click("select:g1");

  await page.setViewportSize({ width: 920, height: 830 });
  await click("groups");
  await click("tab:members");
  assert.equal(await page.locator(".detail .profile").count(), 4);
  assert.match(await page.innerText(".detail"), /Лимит до 4:42 PM/);
  assert.match(await page.innerText(".detail"), /В работе — этот чат/);
  await click("tab:rotation");
  assert.equal(await page.locator(".status").count(), 0);
  assert.match(await forecast(), /Следующий аккаунт — team@/);
  assert.equal(await page.innerText("#reserve legend"), "При исчерпании лимитов группы");
  await help.hover();
  await checkHelpPosition();
  assert.equal(await help.getAttribute("aria-describedby"), "rotation-tip");
  assert.equal(await helpTip.innerText(), "Аккаунты из других групп не участвуют.");
  await checkLimitOptions();
  await helpSnapshot("help");
  await help.click();
  await page.mouse.move(0, 0);
  await checkHelpPosition();
  await escape();
  assert(await helpTip.isHidden());
  assert.equal(await help.getAttribute("aria-expanded"), "false");
  await action("mode:off").press("Tab");
  await checkHelpPosition();
  await help.press("Enter");
  await help.press("Enter");
  assert(await helpTip.isHidden());
  assert.deepEqual(await page.locator("#reserve > label").evaluateAll(labels =>
    labels.map(label => [label.control.value, label.innerText])), [
    ["none", "Дождаться сброса"],
    ["free", "Использовать аккаунт без группы"],
    ["other", "Использовать другую группу"],
    ["shared", "Использовать любой доступный аккаунт"],
  ]);
  const otherGroups = page.getByRole("radio", {
    name: "Использовать другую группу", exact: true,
  });
  const source = page.getByRole("combobox", { name: "Откуда брать аккаунты" });
  const accountSource = page.getByRole("combobox", { name: "Аккаунт без группы", exact: true });
  const ungrouped = page.getByRole("radio", { name: "Использовать аккаунт без группы", exact: true });
  const anyAvailable = page.getByRole("radio", {
    name: "Использовать любой доступный аккаунт", exact: true,
  });
  assert.equal(await source.count(), 0);
  assert(await ungrouped.isChecked());
  assert.equal(await accountSource.inputValue(), "all");
  assert.deepEqual(await accountSource.locator("option").allTextContents(), [
    "Все аккаунты без группы", "sasha@example.com", "tools@example.com", "qa@example.com", "dev@example.com",
  ]);
  assert.deepEqual(await page.locator(".compact-groups option").allTextContents(), ["Разработка (4)", "Сайт (7)"]);
  await page.locator(".detail h2").click();
  await snapshot("rotation");
  if (process.argv.includes("--screenshots")) {
    const {x, y, width, height} = await page.locator("#reserve").boundingBox();
    await page.screenshot({
      path: fileURLToPath(new URL("account-picker-limit-options.png", preview)),
      clip: { x: x - 12, y: y - 10, width: width + 24, height: height + 18 },
    });
    await accountSource.click();
    await page.mouse.move(0, 0);
    await page.screenshot({
      path: fileURLToPath(new URL("account-picker-account-source.png", preview)),
      clip: { x: x - 12, y: y - 10, width: width + 24, height: height + 152 },
    });
    await escape();
  }
  await click("group:2");
  assert.equal(await accountSource.count(), 0);
  await help.click();
  assert.equal(await helpTip.innerText(), "Чат дождётся сброса лимита в этой группе.");
  await page.locator(".detail h2").click();
  assert(await helpTip.isHidden());
  assert(await page.getByRole("radio", { name: /Дождаться сброса/ }).isChecked());
  await page.locator("#reserve input[value=none]").press("ArrowDown");
  assert(await page.isChecked("#reserve input[value=free]"));
  await page.locator("#reserve input[value=free]").press("ArrowDown");
  assert(await otherGroups.isChecked());
  assert.equal(await source.count(), 1);
  assert.match(await source.locator('option[value="1"]').innerText(), /Разработка — Свободно 1 из 4/);
  assert.match(await forecast(), /web@/);
  if (process.argv.includes("--screenshots")) {
    await page.mouse.move(0, 0);
    const detail = await page.locator(".detail").boundingBox();
    const accounts = await page.locator(".detail .block").last().boundingBox();
    await page.screenshot({
      path: fileURLToPath(new URL("account-picker-status.png", preview)),
      clip: { ...detail, height: accounts.y - detail.y },
    });
  }
  await click("mode:off");
  assert.equal(await page.locator("#reserve").count(), 0);
  assert.match(await forecast(), /Автопереключение выключено/);
  await click("group:1");
  await selected("mode:balance");
  await click("mode:order");
  await click("tab:members");
  await click("down:0");
  assert.equal(await page.locator(".profile").first().getAttribute("data-account"), "1");
  await click("tab:rotation");
  await page.check("#reserve input[value=shared]");
  await sharing(true);
  await click("group:2");
  await selected("mode:off");
  await click("group:1");
  assert(await page.isChecked("#reserve input[value=shared]"));
  assert(await page.isChecked("#lend"));
  await click("mode:balance");
  await click("tab:members");
  await click("assign:2");
  await click("move:2");
  await click("add");
  await contains("move:2:1", /Лимит до 4:42 PM/);
  await escape();
  await click("undo");
  await click("add");
  await click("move:11:1");
  assert.match(await forecast(), /sasha@/);
  await click("connections");
  await search("sasha");
  await click("remove:11");
  await escape();
  await click("remove:11");
  await confirm();
  assert.equal(await page.locator(".profile").count(), 0);
  await escape();
  await click("groups");
  assert.doesNotMatch(await page.innerText("main"), /sasha@/);
  assert.match(await forecast(), /team@/);
  await click("connections");
  await click("remove:2");
  await confirm();
  await escape();
  await counts(13, 3);
  await checkGroup("select:g1", "Разработка", "1/3", "Готов", 1);
  await checkHint("select:g1", /Свободно 1 из 3/, "6:10 PM");
  await openSettings(1);
  assert.deepEqual(await page.locator(".group-stats span").allInnerTexts(), ["Свободно 1", "В работе 1", "Лимит исчерпан 1/3"]);
  await click("tab:members");
  assert.match(await page.innerText(".detail"), /Лимит до 6:10 PM/);
  await escape();

  await click("assign:12");
  await click("new:12");
  await page.fill("dialog input", "Сайт");
  await page.click("dialog .primary");
  assert(await page.isVisible("dialog"));
  await page.fill("dialog input", "Новые задачи");
  await page.click("dialog .primary");
  await click("select:g3");
  await openSettings(3);
  await click("mode:order");
  await click("connections");
  await click("remove:12");
  await confirm();
  await escape();
  await counts(12, 2);
  await selected("select:g3");
  assert(await action("select:g3").isDisabled());
  await checkGroup("select:g3", "Новые задачи", "", "Нет аккаунтов", 0);
  assert.equal(await action("select:g3").locator(".capacity").count(), 0);
  await checkHint("select:g3", /Добавьте аккаунт/);
  assert.equal(await checkModeIcon("strategy:3", "order"), icons.order);
  await click("groups");
  await selected("mode:order");
  assert.match(await forecast(), /Нет аккаунтов/);
  await click("tab:members");
  await click("add");
  await click("move:13:3");
  assert.match(await forecast(), /qa@/);
  await click("rename");
  await page.fill("dialog input", "Проверка названия <тест> " + "ы".repeat(31));
  await page.click("dialog .primary");
  await fits();
  await escape();
  await page.setViewportSize({ width: 282, height: 550 });
  assert.equal(await checkModeIcon("strategy:3", "order"), icons.order);
  await fits();
  await page.setViewportSize({ width: 920, height: 830 });
  await openSettings(3);
  await click("deleteGroup");
  await confirm();
  await escape();
  await counts(12, 2);
  await click("select:a13");
  await click("connections");
  await click("remove:13");
  await confirm();
  await escape();
  await counts(11, 1);
  assert.equal(await page.locator("[aria-pressed=true]").count(), 0);
  assert.match(await page.innerText(".ungrouped"), /Без группы \(1\)/);
  await click("assign:14");
  await click("move:14:1");
  assert.match(await page.innerText(".ungrouped"), /Без группы \(0\)/);
  await click("strategy:0");
  await click("applyMode:0:off");
  await checkModeIcon("strategy:0", "off");
  await click("undo");
  await counts(11, 1);

  // The Site chat uses a Development account. Only the owning group counts it.
  await page.reload();
  await click("groups");
  await sharing(true);
  await click("group:2");
  await otherGroups.check();
  await source.selectOption("1");
  await click("connections");
  await page.getByRole("button", { name: "Изменить группу для web@example.com" }).click();
  await click("move:4:1");
  await escape();
  await checkGroup("select:g2", "Сайт", "0/6", "Готов", 0);
  await checkGroup("select:g1", "Разработка", "1/5", "Готов", 2);
  await checkHint("select:g1", /alex@example.com\s+Проверка кода\s+web@example.com\s+Вёрстка\s+Группа «Сайт»/s, "4:42 PM", "working");
  // Both remaining members are running tasks. No quota reset is scheduled.
  await page.reload();
  await click("connections");
  for (const id of [1, 2, 3]) {
    await click("remove:" + id);
    await confirm();
  }
  await page.getByRole("button", { name: "Изменить группу для web@example.com" }).click();
  await click("move:4:1");
  await escape();
  await checkGroup("select:g1", "Разработка", "0/2", "В работе", 2);
  await checkHint("select:g1", /Свободно 0 из 2.*Аккаунты в работе \(2\)/s);

  // Exhaust both groups and check the configured rotation policy.
  await page.reload();
  await click("connections");
  for (const id of [0, 1, 4]) {
    await click("remove:" + id);
    await confirm();
  }
  await escape();
  await checkGroup("select:g1", "Разработка", "0/2", "Готов", 0);
  await checkHint("select:g1", /Свободно 0 из 2.*Можно продолжить на аккаунте без группы/s, "4:42 PM", "outside", development.slice(2));
  await checkHint("select:g2", /Лимит исчерпан\s+6/, "2:19 PM");
  await checkGroup("select:g2", "Сайт", "0/6", "Следующий сброс в 2:19 PM", 0);
  await groupSnapshot("exhausted");
  await click("strategy:1");
  await click("applyMode:1:off");
  await checkGroup("select:g1", "Разработка", "0/2", "Следующий сброс в 4:42 PM", 0);
  await page.setViewportSize({ width: 282, height: 550 });
  await fits();
  await checkHint("select:g1", /Лимит исчерпан\s+2/, "4:42 PM");
  await page.setViewportSize({ width: 920, height: 830 });
  await click("strategy:1");
  await click("applyMode:1:balance");
  await checkGroup("select:g1", "Разработка", "0/2", "Готов", 0);
  await click("groups");
  assert.match(await forecast(), /Следующий аккаунт — sasha@/);
  await accountSource.selectOption({label: "dev@example.com"});
  assert.equal(await forecast(), "Следующий аккаунт — dev@example.com (без группы)");
  await checkRotationHelp("Будет использоваться только выбранный аккаунт.");
  await anyAvailable.check();
  assert.equal(await accountSource.count(), 0);
  assert.match(await forecast(), /Следующий аккаунт — sasha@/);
  await ungrouped.check();
  assert.equal(await accountSource.inputValue(), "14");
  await click("connections");
  await page.getByRole("button", { name: "Добавить dev@example.com в группу" }).click();
  await click("move:14:2");
  await click("groups");
  assert.equal(await accountSource.inputValue(), "");
  assert.match(await page.innerText("#account-note"), /перенесён в группу/);
  await checkRotationHelp("Будет использоваться только выбранный аккаунт.");
  assert.equal(await forecast(), "Следующий сброс в 4:42 PM");
  await click("connections");
  await page.getByRole("button", { name: "Изменить группу для dev@example.com" }).click();
  await click("move:14");
  await click("groups");
  assert.equal(await accountSource.inputValue(), "14");
  assert.match(await forecast(), /Следующий аккаунт — dev@/);
  await accountSource.selectOption("11");
  await click("connections");
  await click("remove:11");
  await confirm();
  await click("groups");
  assert.equal(await accountSource.inputValue(), "");
  assert.match(await page.innerText("#account-note"), /аккаунт удалён/);
  assert.equal(await forecast(), "Следующий сброс в 4:42 PM");
  await accountSource.selectOption("all");
  assert.match(await forecast(), /Следующий аккаунт — tools@/);
  await click("group:2");
  assert.match(await forecast(), /Следующий сброс в 2:19 PM/);
  await anyAvailable.check();
  assert.equal(await page.locator("#reserve .reserve-source:visible").count(), 0);
  assert.match(await forecast(), /Следующий аккаунт — tools@/);
  await page.getByRole("radio", { name: /Дождаться сброса/ }).check();
  assert.match(await forecast(), /Следующий сброс в 2:19 PM/);
  await sharing(false);
  await click("tab:members");
  await click("add");
  await click("move:12:2");
  await click("group:1");
  await page.check("#reserve input[value=shared]");
  assert.match(await forecast(), /Следующий аккаунт — qa@/);
  await otherGroups.check();
  assert.match(await forecast(), /Следующий сброс в 4:42 PM/);
  await click("group:2");
  await sharing(true);
  await click("group:1");
  assert(await otherGroups.isChecked());
  assert.deepEqual(await source.locator("option").allTextContents(), ["Все группы с общим доступом", "Сайт — Свободно 1 из 7"]);
  assert.match(await forecast(), /Следующий аккаунт — tools@/);
  await page.check("#reserve input[value=shared]");
  assert.match(await forecast(), /Следующий аккаунт — tools@/);
  // The ungrouped tools account (95%) must not outrank a shared dev account (80%) in groups-only mode.
  await click("group:2");
  await click("tab:members");
  await click("assign:12");
  await click("move:12");
  await click("add");
  await click("move:14:2");
  await click("group:1");
  assert.match(await forecast(), /Следующий аккаунт — tools@/);
  await otherGroups.check();
  assert.match(await forecast(), /Следующий аккаунт — dev@/);
  await click("group:2");
  await sharing(false);
  await click("group:1");
  assert.match(await forecast(), /Следующий сброс в 4:42 PM/);
  await escape();
  await checkGroup("select:g1", "Разработка", "0/2", "Следующий сброс в 4:42 PM", 0);
  await click("connections");
  for (const id of [2, 3, 5, 6, 7, 8, 9, 10, 12, 13, 14]) {
    await click("remove:" + id);
    await confirm();
  }
  await escape();
  await counts(0, 0);
  assert(await action("select:g1").isDisabled());
  assert(await action("select:g2").isDisabled());
  assert.equal(await action("select:auto").count(), 0);
  await click("groups");
  assert.match(await forecast(), /Нет аккаунтов/);
  await ungrouped.check();
  assert.equal(await accountSource.count(), 0);
  assert.match(await page.innerText("#account-note"), /Нет аккаунтов без группы/);

  // Two groups allow sharing. The ungrouped account has more quota than either of them.
  await page.reload();
  await click("connections");
  for (const id of [0, 1]) {
    await click("remove:" + id);
    await confirm();
  }
  await click("groups");
  await click("group:2");
  await sharing(true);
  await click("tab:members");
  await click("add");
  await click("move:14:2");
  await click("new");
  await page.fill("dialog input", "Документация");
  await page.click("dialog .primary");
  await sharing(true);
  await click("tab:members");
  await click("add");
  await click("move:12:3");
  await click("group:1");
  await otherGroups.check();
  const status = page.locator(".status span");
  assert.deepEqual(await source.locator("option").allTextContents(),
    ["Все группы с общим доступом", "Сайт — Свободно 1 из 8", "Документация — Свободно 1 из 1"]);
  assert.equal(await forecast(), "Следующий аккаунт — tools@example.com (группа «Документация»)");
  await source.click();
  if (process.argv.includes("--screenshots")) {
    await page.mouse.move(0, 0);
    const reserve = await page.locator("#reserve").boundingBox();
    await page.screenshot({
      path: fileURLToPath(new URL("account-picker-source.png", preview)),
      clip: { x: reserve.x - 12, y: reserve.y - 10, width: reserve.width + 24, height: reserve.height + 94 },
    });
  }
  await escape();
  assert.equal(await source.inputValue(), "all");
  // With two sources the original group ranks their nominees, not their members.
  await click("mode:order");
  assert.match(await forecast(), /dev@/);
  await checkRotationHelp("Участвуют только группы с общим доступом.");
  await click("mode:balance");
  assert.match(await forecast(), /tools@/);
  await checkRotationHelp("Участвуют только группы с общим доступом.");
  await source.selectOption("2");
  await checkLimitOptions();
  assert.equal(await forecast(), "Следующий аккаунт — dev@example.com (группа «Сайт»)");
  await ungrouped.check();
  await accountSource.selectOption({label: "qa@example.com"});
  assert.equal(await forecast(), "Следующий аккаунт — qa@example.com (без группы)");
  await otherGroups.check();
  assert.equal(await source.inputValue(), "2");
  await ungrouped.check();
  assert.equal(await accountSource.inputValue(), "13");
  await anyAvailable.check();
  assert.equal(await source.count(), 0);
  assert.match(await forecast(), /sasha@/);
  await checkRotationHelp("Участвуют аккаунты без группы и из групп с общим доступом.", "help-shared");
  if (process.argv.includes("--screenshots")) {
    await page.mouse.move(0, 0);
    const detail = await page.locator(".detail").boundingBox();
    const reserve = await page.locator("#reserve").boundingBox();
    await page.screenshot({
      path: fileURLToPath(new URL("account-picker-first-free.png", preview)),
      clip: { x: detail.x, y: reserve.y - 12, width: detail.width, height: reserve.height + 24 },
    });
  }
  await otherGroups.check();
  assert.equal(await source.inputValue(), "2");
  await click("group:2");
  await click("rename");
  await page.fill("dialog input", "Блог");
  await page.click("dialog .primary");
  await click("group:1");
  assert.match(await source.locator("option:checked").innerText(), /^Блог — /);
  assert.equal(await forecast(), "Следующий аккаунт — dev@example.com (группа «Блог»)");
  await click("group:2");
  await sharing(false);
  await click("group:1");
  assert.match(await page.innerText("#source-note"), /Доступ к выбранной группе отключён/);
  await checkRotationHelp("Чат подождёт, если в выбранной группе нет доступных аккаунтов.");
  assert.equal(await source.inputValue(), "2");
  assert(await source.locator('option[value="2"]').isDisabled());
  assert.match(await source.locator('option[value="2"]').innerText(), /Общий доступ запрещён/);
  assert.equal(await forecast(), "Следующий сброс в 4:42 PM");
  await click("group:2");
  await sharing(true);
  await click("group:1");
  assert.equal(await source.inputValue(), "2");
  assert.equal(await forecast(), "Следующий аккаунт — dev@example.com (группа «Блог»)");
  await click("group:2");
  await click("deleteGroup");
  await confirm();
  assert.match(await page.innerText("#source-note"), /группа удалена/);
  assert.equal(await forecast(), "Следующий сброс в 4:42 PM");
  await source.selectOption("all");
  assert.equal(await forecast(), "Следующий аккаунт — tools@example.com (группа «Документация»)");
  assert(await page.locator("#source-note").isHidden());
  for (const width of [866, 681, 430, 366, 357, 351, 350, 320, 282]) {
    await page.reload();
    await page.setViewportSize({ width, height: width === 357 ? 747 : 550 });
    await click("select:g1");
    await click("select:g1");
    await counts(15, 4);
    await fits();
    await checkGroup("select:g1", "Разработка", "1/4", "Готов", 1);
    await checkGroup("select:g2", "Сайт", "0/7", "В работе", 1);
    assert.equal(await checkModeIcon("strategy:1", "balance"), icons.balance);
    assert.equal(await checkModeIcon("strategy:2", "order"), icons.order);
    await page.mouse.move(1, 1);
    await checkHint("select:g2", /Вёрстка/, "2:19 PM", null, site);
    await checkModeIcon("strategy:0", "balance");
    await openSettings(0);
    await selected("mode:balance");
    await contains("mode:balance", /По квоте/);
    await fits();
    await escape();
    await selected("select:g1");
    await click("assign:14");
    assert(await page.locator("#pop").evaluate(el => {
      const box = el.getBoundingClientRect();
      return box.bottom <= innerHeight && box.left >= 0 && box.right <= innerWidth;
    }));
    await escape();
    assert(await action("assign:14").evaluate(el => el === document.activeElement));
    await click("groups");
    await help.click();
    await checkHelpPosition();
    await escape();
    await accountSource.selectOption("12");
    assert.equal(await accountSource.inputValue(), "12");
    await fits();
    await otherGroups.check();
    assert.equal(await source.count(), 1);
    assert.match(await source.locator('option[value="2"]').innerText(), /Нет свободных аккаунтов, можно принять ещё задачу/);
    await fits();
    await anyAvailable.check();
    await fits();
    if (width <= 680) await page.selectOption(".compact-groups", "2");
    else await click("group:2");
    await sharing(true);
    if (width <= 680) await page.selectOption(".compact-groups", "1");
    else await click("group:1");
    await otherGroups.check();
    await source.selectOption("2");
    assert(await page.locator("#source-note").isHidden());
    await fits();
    await click("tab:members");
    await click("add");
    await fits();
    await escape();
    if (width <= 680) await page.selectOption(".compact-groups", "2");
    else await click("group:2");
    await fits();
    await click("connections");
    await fits();
    await click("defaults");
    await fits();
  }
  // In the walkthrough the host uses list order. Site offers 20%, 90%, 50%.
  await page.setViewportSize({width: 920, height: 830});
  await page.goto("about:blank");
  await page.goto(preview.href + "#rotation");
  await selected("mode:order");
  assert.equal(await source.inputValue(), "2");
  await checkLimitOptions();
  assert.equal(await status.innerText(), "Следующий аккаунт — test@example.com (группа «Сайт»)");
  await checkRotationHelp("Чат подождёт, если в выбранной группе нет доступных аккаунтов.", "help-group");
  await click("startTask");
  const task = page.locator(".demo-task span");
  assert.equal(await task.innerText(), "Задачу выполняет test@example.com");
  assert.match(await status.innerText(), /stage@/);
  await checkRotationHelp("Чат подождёт, если в выбранной группе нет доступных аккаунтов.");
  await click("restoreQuota");
  assert.equal(await task.innerText(), "Задачу выполняет test@example.com");
  assert.equal(await status.innerText(), "Следующий аккаунт — alex@example.com");
  if (process.argv.includes("--screenshots")) {
    await page.mouse.move(0, 0);
    const detail = await page.locator(".detail").boundingBox();
    const demo = await page.locator(".demo-task").boundingBox();
    await page.screenshot({
      path: fileURLToPath(new URL("account-picker-return.png", preview)),
      clip: {...detail, height: demo.y + demo.height - detail.y + 12},
    });
  }
  await escape();
  await selected("select:g1");
  await checkHint("select:g2", /test@example.com\s+Проверка кода\s+Группа «Разработка»/s, "3:12 PM");
  await click("groups");
  await click("startTask");
  assert.equal(await task.innerText(), "Задачу выполняет alex@example.com");
  await escape();
  await selected("select:g1");
  await checkGroup("select:g2", "Сайт", "3/7", "Готов", 0);
  await checkGroup("select:g1", "Разработка", "0/4", "В работе", 1);

  await page.reload();
  await click("mode:balance");
  await click("group:2");
  await click("mode:order");
  await click("group:1");
  assert.match(await status.innerText(), /web@/);
  await click("group:2");
  await click("tab:members");
  await click("up:6");
  await click("up:6");
  await click("group:1");
  assert.match(await status.innerText(), /stage@/);
  await checkRotationHelp("Чат подождёт, если в выбранной группе нет доступных аккаунтов.");
  await click("group:2");
  await click("mode:off");
  await click("group:1");
  assert.match(await status.innerText(), /Следующий сброс/);
  assert.match(await page.innerText("#source-note"), /автопереключение выключено/);

  // Make the first ungrouped account (20%) differ from the highest (100%).
  await click("group:2");
  await click("mode:balance");
  await click("tab:members");
  await click("assign:4");
  await click("move:4");
  await click("group:1");
  await click("mode:order");
  await ungrouped.check();
  assert.match(await status.innerText(), /sasha@/);
  await click("defaults");
  await click("mode:order");
  await click("groups");
  await click("mode:balance");
  assert.match(await status.innerText(), /web@/);
  await anyAvailable.check();
  assert.match(await status.innerText(), /test@/);
  await ungrouped.check();
  await click("defaults");
  await click("mode:off");
  await click("groups");
  assert.match(await status.innerText(), /Следующий сброс/);
  await accountSource.selectOption("13");
  assert.match(await status.innerText(), /qa@/);
  await page.setViewportSize({width: 282, height: 550});
  await fits();
  // The actual controls determine the queue, including the owner's permission.
  await page.setViewportSize({width:757,height:637});
  const scenario = async hash => {
    await page.goto("about:blank");
    await page.goto(preview.href + hash);
  };
  const advanced = page.getByRole("switch", {name:"Расширенные настройки"});
  const assertFlags = async (lend,parallel,priority) => {
    assert.equal(await page.isChecked("#lend"),lend);
    assert(await page.isChecked("#multiple"));
    assert.equal(await page.isChecked("#parallel"),parallel);
    if(lend) assert.equal(await page.isChecked("#priority"),priority);
    else assert.equal(await page.locator("#priority").count(),0);
  };
  const capture = async name => {
    if (!process.argv.includes("--group-screenshots")) return;
    await page.mouse.move(0,0);
    await page.screenshot({path:fileURLToPath(new URL("groups-" + name + ".png",preview))});
  };
  await scenario("#groups");
  assert(!await advanced.isChecked());
  assert(await page.locator("#group-rules").isHidden());
  await capture("simple");
  await advanced.press("Space");
  await assertFlags(true,true,false);
  await capture("advanced");
  await page.check("#priority");
  await page.uncheck("#parallel");
  await page.uncheck("#multiple");
  assert.equal(await page.locator("#parallel").count(),0);
  await page.check("#multiple");
  assert(!await page.isChecked("#parallel"));
  await page.uncheck("#lend");
  await assertFlags(false,false);
  await advanced.uncheck();
  await click("group:2");
  assert(!await advanced.isChecked());
  await otherGroups.check();
  assert(await source.locator('option[value="1"]').isEnabled());
  await click("group:1");
  await advanced.check();
  await assertFlags(false,false);
  await page.check("#lend");
  await assertFlags(true,false,true);
  await click("tab:members");
  await search("team");
  assert.equal(await page.locator(".profile:visible").count(),1);
  await click("tab:rotation");
  await assertFlags(true,false,true);
  await click("new");
  await page.fill("dialog input","Тестовая группа");
  await page.click("dialog .primary");
  assert(!await advanced.isChecked());
  await scenario("#parallel");
  const example = page.locator(".example");
  const running = async n => assert.equal(await example.locator("b").innerText(), "В работе " + n);
  await running(3);
  assert.deepEqual(await source.locator("option").allTextContents(), [
    "Все группы с общим доступом","Сайт — Аккаунт занят, можно принять ещё задачу",
    "Переводы — Свободно 2 из 2","Аналитика — Лимиты исчерпаны"
  ]);
  await source.click();
  await capture("choices");
  await escape();
  await click("enqueue");
  await running(4);
  assert.match(await example.innerText(), /№4 .Разработка/);
  await capture("parallel");
  await click("group:2");
  await advanced.check();
  await assertFlags(true,true,false);
  await click("enqueue");
  await running(5);
  await page.uncheck("#parallel");
  await click("group:1");
  await click("enqueue");
  await running(5);
  assert.match(await example.innerText(), /В очереди — №6 .*web@example.com/);
  assert.match(await source.locator('option[value="2"]').innerText(),/новые задачи в очередь/);
  await click("group:2");
  await page.uncheck("#multiple");
  assert.match(await example.innerText(), /№6 .*ждёт свободного аккаунта/);
  await click("group:1");
  await click("enqueue");
  await running(5);
  assert.match(await example.innerText(), /№7 .*ждёт свободного аккаунта/);
  assert.match(await source.locator('option[value="2"]').innerText(),/ждём освобождения/);
  await click("group:2");
  await page.check("#multiple");
  await running(5);
  assert.match(await example.innerText(), /№7 .*web@example.com/);
  await advanced.uncheck();
  await running(7);
  await advanced.check();
  await assertFlags(true,false,false);
  for(const ownFirst of [true,false]){
    await page.reload();
    await click("group:2");
    await advanced.check();
    await page.uncheck("#parallel");
    await page.locator("#priority").setChecked(ownFirst);
    await click("group:1");
    await click("enqueue");
    await click("group:2");
    await click("enqueue");
    await running(3);
    for(const n of [2,1,1]){
      await click("finish");
      await running(n);
    }
    assert.match(await example.innerText(),ownFirst?/Последняя задача — №5 .*Сайт.*В очереди — №4/s:/Последняя задача — №4 .*Разработка.*В очереди — №5/s);
  }
  await page.reload();
  await click("group:2");
  await sharing(false);
  await click("group:1");
  await click("enqueue");
  await running(3);
  assert.match(await example.innerText(), /В очереди — №4/);
  await click("group:2");
  await advanced.uncheck();
  await running(4);
  // A second eligible member gets new work before the busy account.
  await click("tab:members");
  await click("add");
  await click("move:14:2");
  await click("group:1");
  await click("enqueue");
  await running(4);
  assert.match(await example.innerText(),/№5 .*dev@example.com/);
  for(const width of [757,681,430,360,320,282]){
    await page.setViewportSize({width,height:637});
    await page.reload();
    await fits();
    await advanced.check();
    await fits();
    assert(await page.locator(".detail").evaluate(el=>el.scrollWidth===el.clientWidth));
    if(width===757)assert(await page.locator(".example").isVisible());
    await advanced.uncheck();
    await click("enqueue");
    await running(4);
  }
  await scenario("#groups");
  await page.setViewportSize({width:360,height:720});
  await capture("compact");
  // Same UTC instant in winter. The timezone and the clock format vary independently.
  for (const [locale, timezoneId, time] of [
    ["pl-PL", "Europe/Warsaw", "16:42"], ["en-US", "America/New_York", "10:42 AM"],
  ]) {
    const local = await browser.newPage({locale, timezoneId});
    await local.goto(preview.href);
    await local.locator('[data-action="select:g1"] .name').hover();
    assert.equal(await local.getByRole("tooltip").locator(".tip-line").filter({hasText:"Следующий сброс"}).locator("strong").innerText(), time);
    await local.keyboard.press("Escape");
    await local.locator('[data-action="groups"]:visible').click();
    await local.locator('[data-action="tab:members"]').click();
    const profile = local.locator('[data-account="2"] .acct');
    assert((await profile.innerText()).includes("Лимит до " + time));
    assert((await profile.getAttribute("title")).includes("сброс в " + time));
    await local.close();
  }
  assert.deepEqual(errors, []);
  console.log("Account picker preview passed in Chrome", browser.version());
} finally {
  await browser.close();
}
