// From the repository root, pass a built site as a file URL or a public RTD URL.
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const { chromium } = createRequire(new URL("../landing/package.json", import.meta.url))("playwright");
const base = process.argv[2] ? new URL(process.argv[2]) : pathToFileURL("dist/readthedocs/");
const remote = base.protocol === "https:" && base.hostname.endsWith(".readthedocs-hosted.com");
assert.ok(base.href.endsWith("/") && (remote || base.protocol === "file:" || base.hostname === "127.0.0.1"));
const manifest = JSON.parse(await readFile("package.json", "utf8"));
const { commands, configuration } = manifest.contributes;
const languages = configuration.properties["octoaiInfinite.language"].enum.slice(1);
const presets = Number((await readFile("docs/REFERENCE.md", "utf8")).match(/\*\*(\d+) presets\*\*/)[1]);
const names = (await readdir("docs/manual/en")).filter(name => name.endsWith(".md")).map(name => name.replace(/\.md$/, ".html"));
const path = (lang, name) => (lang === "ru" ? "" : lang + "/") + name;
const queue = languages.flatMap(lang => names.map(name => ({ lang, name, chapter: path(lang, name) })));
const targets = new Map(), links = [], errors = [];
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  const count = remote ? 1 : 5;
  await Promise.all(Array.from({ length: count }, async () => {
    const page = await browser.newPage({ viewport: { width: 1360, height: 900 } });
    page.on("pageerror", error => errors.push(error.message));
    while (queue.length) {
      const { name, lang, chapter } = queue.shift();
      if (remote && !["index.html", "en/index.html", "ar/groups.html", "de/history.html", "en/catalog.html"].includes(chapter)) continue;
      const response = await page.goto(new URL(chapter, base).href);
      assert.ok(response.ok(), chapter + " HTTP " + response.status());
      const info = await page.evaluate(() => {
        const doc = document.querySelector(".document");
        return {
          lang: document.documentElement.lang, title: doc?.querySelector("h1")?.innerText,
          ids: [...document.querySelectorAll("[id]")].map(node => node.id),
          text: doc?.innerText || "", images: [...doc.querySelectorAll("img")].filter(img => !img.naturalWidth).map(img => img.src),
          catalog: doc.querySelectorAll("tbody tr").length, menu: document.querySelectorAll(".guide-language").length,
          editions: Object.fromEntries([...document.querySelectorAll(".guide-language [hreflang]")].map(a => [a.hreflang, a.href])),
          refs: [...document.querySelectorAll(".document a[href], #guide-menu a[href], footer a[rel]")].map(node => node.href),
          search: window.guidePages?.length, footer: document.querySelector("footer")?.textContent,
          wide: document.documentElement.scrollWidth > innerWidth, dir: getComputedStyle(doc.querySelector("h1")).direction,
        };
      });
      assert.ok(info.title && info.footer.includes(manifest.version), chapter);
      assert.equal(info.lang, lang, chapter);
      assert.equal(info.dir, ["ar", "fa", "he", "ur"].includes(lang) ? "rtl" : "ltr", chapter);
      assert.equal(info.menu, 1, chapter);
      assert.equal(info.search, names.length, chapter);
      assert.equal(info.wide, false, chapter);
      assert.deepEqual(info.images, [], chapter);
      if (name === "start.html") {
        assert.ok(info.text.includes("View → Tool Windows → Infinite AI Workflow → New chat"), chapter);
        assert.ok(info.text.includes("octoaiInfinite.license"), chapter);
        assert.doesNotMatch(info.text, /Infinite AI Workflow:\s*[^\n]*\?{2,}/, chapter);
      }
      if (name === "sharing.html") {
        const members = lang === "ru" ? ["А1…А6", "Б1…Б10"] : ["A1…A6", "B1…B10"];
        for (const range of members) assert.ok(info.text.includes(range), chapter + " missing " + range);
      }
      for (const code of languages) {
        const target = new URL(info.editions[code]);
        assert.equal(target.pathname.replace(/\/$/, "/index.html"), new URL(path(code, name), base).pathname, chapter + " -> " + code);
      }
      if (name === "catalog.html") assert.equal(info.catalog, presets, chapter);
      if (name === "reference.html") {
        for (const key of [...commands.map(c => c.command), ...Object.keys(configuration.properties), "/verify"]) {
          assert.ok(info.text.includes(key), chapter + " missing " + key);
        }
      }
      targets.set(chapter, new Set(info.ids));
      for (const href of info.refs) if (href.startsWith(base.href)) links.push([chapter, href.slice(base.href.length)]);
    }
    await page.close();
  }));
  if (!remote) for (const [chapter, href] of links) {
    const [page, anchor] = href.split("#");
    const ids = targets.get(page);
    assert.ok(ids && (!anchor || ids.has(decodeURIComponent(anchor))), chapter + " -> " + href);
  }
  const page = await browser.newPage();
  page.on("pageerror", error => errors.push(error.message));
  for (const width of [1360, 390, 320]) {
    await page.setViewportSize({ width, height: 820 });
    await page.goto(new URL("sharing.html", base).href);
    const button = page.locator(".guide-language summary");
    await button.click();
    const search = page.locator(".language-box input");
    await search.fill("français");
    assert.equal(await page.locator(".language-box a:visible").count(), 1);
    await search.press("Escape");
    assert.equal(await page.locator(".language-box").isVisible(), false);
    await button.click();
    await search.fill("en");
    await search.press("Enter");
    await page.waitForURL(/\/en\/sharing\.html$/);
    assert.match(await page.locator(".document h1").innerText(), /6 .*10/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (width < 768) await page.locator("i[data-toggle=wy-nav-top]").click();
    const field = page.locator(".guide-search input");
    await field.fill("recall");
    await page.locator('#guide-results a[href="history.html"]').click();
    await page.waitForURL(/\/en\/history\.html$/);
    assert.match(await page.locator(".document").innerText(), /restore.*draft/is);
    if (remote) break;
  }
  assert.deepEqual(errors, []);
  console.log("Checked", targets.size, "pages,", links.length, "local links,", languages.length, "languages,", presets, "API presets, search and keyboard.");
} finally {
  await browser.close();
}
