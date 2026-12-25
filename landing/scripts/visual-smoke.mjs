import { mkdir, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { preview } from "vite";
import { chromium } from "playwright";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const port = Number(process.env.LANDING_PORT ?? "4173");
const url = `http://127.0.0.1:${port}/`;
const artifactDir = resolve(root, "artifacts", "visual-smoke");
const extensionIcon = await readFile(resolve(root, "../media/icon.png"));
const supportIcon = await readFile(resolve(root, "../webview/src/support-octopus.webp"));

const server = await preview({ root, preview: { host: "127.0.0.1", port, strictPort: true } });
let browser;

try {
  await mkdir(artifactDir, { recursive: true });

  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH });
  const reports = [];

  for (const target of [
    { name: "desktop", width: 1440, height: 1100, reducedMotion: "no-preference" },
    { name: "laptop", width: 1280, height: 900, reducedMotion: "no-preference" },
    { name: "tablet", width: 768, height: 1024, reducedMotion: "no-preference" },
    { name: "mobile", width: 390, height: 900, reducedMotion: "no-preference" },
    { name: "small", width: 320, height: 800, reducedMotion: "no-preference" },
    { name: "reduced-motion", width: 1280, height: 900, reducedMotion: "reduce" },
  ]) {
    const page = await browser.newPage({
      viewport: { width: target.width, height: target.height },
      deviceScaleFactor: 1,
    });
    await page.emulateMedia({ reducedMotion: target.reducedMotion });

    const messages = [];
    page.on("response", response => {
      if (response.status() >= 400) messages.push(`${response.status()} ${response.url()}`);
    });
    page.on("console", (message) => {
      if (["error", "warning"].includes(message.type())) {
        messages.push(`${message.type()}: ${message.text()}`);
      }
    });
    page.on("pageerror", (error) => {
      messages.push(`pageerror: ${error.message}`);
    });

    await page.goto(url, { waitUntil: "networkidle" });
    const logo = await page.locator(".brand img").evaluate(img => img.naturalWidth && img.currentSrc);
    const favicon = await page.locator('link[rel="icon"]').evaluate(link => link.href);
    assert(logo && logo === favicon, "The header and browser tab must use the same icon");
    const iconResponse = await page.request.get(logo);
    assert(iconResponse.ok() && extensionIcon.equals(await iconResponse.body()), "Use the extension icon from media/icon.png");
    const main = await page.locator("main").innerText();
    assert(!/\b(?:Codex|Claude|ChatGPT)\b/i.test(main), "Describe rotation with accounts, not a provider pair");
    const rootPaths = await page.locator("img, video, script[src], link[href]").evaluateAll(elements =>
      elements.flatMap(element => ["src", "poster", "href"].map(key => element.getAttribute(key)))
        .filter(path => path?.startsWith("/"))
    );
    assert(!rootPaths.length, `Assets must work under a project subdirectory: ${rootPaths.join(", ")}`);
    await page.waitForTimeout(300);
    await page.screenshot({
      path: resolve(artifactDir, `${target.name}.png`),
      fullPage: false,
    });

    const report = await page.evaluate(() => {
      const doc = document.documentElement;
      const hero = document.querySelector(".hero")?.getBoundingClientRect();
      const logoBand = document.querySelector(".logo-band")?.getBoundingClientRect();
      const handoff = document.querySelector(".handoff-card")?.getBoundingClientRect();
      const h1 = document.querySelector("h1")?.getBoundingClientRect();
      const agentPills = Array.from(document.querySelectorAll(".agent-pill")).filter((node) => {
        const rect = node.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      }).length;
      const logos = Array.from(document.querySelectorAll(".logo-strip img")).filter((node) => {
        const rect = node.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      }).length;
      const extensionPanel = document.querySelector("#extension .extension-panel")?.getBoundingClientRect();

      const buttons = Array.from(document.querySelectorAll(".button")).map((button) => {
        const rect = button.getBoundingClientRect();
        const style = getComputedStyle(button);
        return {
          text: button.textContent?.trim() ?? "",
          width: rect.width,
          height: rect.height,
          display: style.display,
        };
      });

      return {
        overflowX: doc.scrollWidth - doc.clientWidth,
        heroHeight: hero?.height ?? null,
        logoBandTop: logoBand?.top ?? null,
        handoff: handoff ? { width: handoff.width, height: handoff.height, top: handoff.top } : null,
        h1: h1 ? { left: h1.left, right: h1.right, width: h1.width } : null,
        agentPills,
        logos,
        hasExtensionPanel: Boolean(extensionPanel && extensionPanel.width > 200),
        buttons,
        bodyTextLength: document.body.innerText.length,
      };
    });

    const examples = page.locator(".rotation-examples");
    await examples.scrollIntoViewIfNeeded();
    const screenshots = await examples.locator("a img").evaluateAll(async images => {
      await Promise.all(images.map(image => image.decode()));
      return images.filter(image => image.naturalWidth && image.closest("a").href === image.currentSrc).length;
    });
    assert(screenshots === 2, `${target.name}: expected two full-size rotation screenshots`);
    await examples.screenshot({ path: resolve(artifactDir, `${target.name}-rotation.png`), animations: "disabled" });

    const stats = page.locator("#statistics");
    await stats.locator("h2").scrollIntoViewIfNeeded();
    await stats.locator(".section-head.is-visible").waitFor();
    const scope = stats.getByRole("group", { name: "Example chats" });
    const result = stats.getByRole("status");
    for (const [title, total, input, output] of [
      ["Test CSV export", "33,420", "26,260", "7,160"],
      ["Fix export errors", "41,760", "34,600", "7,160"],
      ["Export orders to CSV", "53,280", "46,120", "7,160"],
      ["Entire chat chain", "128,460", "106,980", "21,480"],
    ]) {
      const chat = scope.getByRole("button", { name: title + " " + total, exact: true });
      await chat.click();
      assert(await chat.getAttribute("aria-pressed") === "true", title + " should be selected");
      assert(await scope.getByRole("button", { pressed: true }).count() === 1, "Select a single chat or the chain");
      assert(await result.locator("strong").innerText() === title, "Incorrect chat name");
      assert((await result.locator("b").allTextContents()).join("/") === input + "/" + output, "Incorrect token counts");
      assert(await stats.locator("button, [role=status]").evaluateAll(nodes =>
        nodes.every(node => node.scrollWidth <= node.clientWidth && node.clientHeight >= 44)
      ), "Chat statistics should fit the panel");
    }
    await page.mouse.move(0, 0);
    await stats.screenshot({
      path: resolve(artifactDir, `${target.name}-statistics.png`), animations: "disabled",
      style: ".topbar { visibility: hidden }",
    });
    assert(main.includes("Settings → Connections → Add connection"), "Missing connection setup instructions");
    const support = page.getByRole("link", { name: "Donate via Tribute" });
    assert(await support.getAttribute("href") === "https://web.tribute.tg/d/Xmp", "Check donation link");
    const src = await support.locator("img").evaluate(img => img.naturalWidth && img.currentSrc);
    assert(src && supportIcon.equals(await (await page.request.get(src)).body()), "Use the chat menu octopus");

    const demo = page.locator("#jetbrains video");
    await demo.scrollIntoViewIfNeeded();
    const video = await demo.evaluate(async player => {
      const poster = new Image();
      poster.src = player.poster;
      await poster.decode();
      return { poster: poster.naturalWidth, src: player.currentSrc || player.src, controls: player.controls };
    });
    assert(video.poster === 1920 && video.controls, `${target.name}: demo poster or controls missing`);
    const response = await page.request.head(video.src);
    assert(response.ok() && response.headers()["content-type"] === "video/mp4", "Missing rotation video");
    await page.locator("#jetbrains").screenshot({
      path: resolve(artifactDir, `${target.name}-jetbrains.png`), animations: "disabled"
    });
    const example = page.locator(".rotation-example");
    for (const [label, next] of [["In order", 2], ["Balance limits", 3]]) {
      await example.getByRole("button", { name: label }).click();
      const selected = await example.locator('[data-next="true"] span').first().textContent();
      assert(selected === "Account " + next, `${label}: wrong next account`);
      assert((await example.getByRole("status").innerText()).includes(selected), "Wrong strategy explanation");
    }
    await page.locator("#extension").screenshot({
      path: resolve(artifactDir, `${target.name}-selection.png`), animations: "disabled",
      style: ".topbar { visibility: hidden }",
    });
    await support.scrollIntoViewIfNeeded();
    await page.locator(".final-cta.is-visible").screenshot({
      path: resolve(artifactDir, `${target.name}-support.png`), animations: "disabled"
    });

    assert(messages.length === 0, `${target.name}: console/page errors:\n${messages.join("\n")}`);
    assert(report.overflowX === 0, `${target.name}: horizontal overflow ${report.overflowX}px`);
    assert(report.heroHeight && report.heroHeight > 420, `${target.name}: hero did not render`);
    assert(
      report.logoBandTop !== null && report.logoBandTop > 300,
      `${target.name}: logo band overlaps the hero`
    );
    assert(report.handoff && report.handoff.width > 250 && report.handoff.height > 180, `${target.name}: handoff card missing`);
    assert(report.h1 && report.h1.left >= 0 && report.h1.right <= target.width, `${target.name}: hero title overflows viewport`);
    if (target.width > 760) {
      assert(report.agentPills >= 3, `${target.name}: agent handoff pills missing`);
    }
    assert(report.logos >= 6, `${target.name}: tool logos missing`);
    assert(report.hasExtensionPanel, `${target.name}: extension panel missing`);
    assert(report.bodyTextLength > 1500, `${target.name}: page text did not render`);
    for (const button of report.buttons) {
      if (button.display === "none") continue;
      assert(button.width >= 140 && button.height >= 44, `${target.name}: CTA too small: ${button.text}`);
    }

    reports.push({ target, ...report });
    await page.close();
    if (["desktop", "mobile"].includes(target.name)) {
      const direct = await browser.newPage({ viewport: { width: target.width, height: target.height } });
      if (target.name === "mobile") {
        await direct.route("https://fonts.gstatic.com/**", async route => {
          await new Promise(resolve => setTimeout(resolve, 450));
          await route.continue();
        });
      }
      for (const anchor of ["#statistics", "#jetbrains", "#extension"]) {
        await direct.goto("about:blank");
        await direct.goto(url + anchor, { waitUntil: "networkidle" });
        await direct.evaluate(() => document.fonts.ready);
        const label = await direct.locator(anchor + " .kicker").boundingBox();
        assert(label && label.y >= 72 && label.y <= 160, `${target.name}: direct link missed ${anchor} (${label?.y})`);
      }
      await direct.close();
    }
  }

  console.log(JSON.stringify(reports, null, 2));
} finally {
  await browser?.close();
  await server.close();
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}
