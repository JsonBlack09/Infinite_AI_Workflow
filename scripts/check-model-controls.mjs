// Run after npm run build:webview with Playwright installed in landing/.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { build } from "esbuild";

const { chromium } = createRequire(new URL("../landing/package.json", import.meta.url))("playwright");
const bundle = await build({
  stdin: { contents: `
    import { useState } from "react";
    import { createRoot } from "react-dom/client";
    import { setLanguage } from "./src/i18n";
    import { configureTransport } from "./webview/src/bridge";
    import { ModelControls } from "./webview/src/modelControls";
    setLanguage("ru");
    const reasoning = ["low", "medium", "high"];
    const models = [
      { id: "sonnet", label: "Claude Sonnet 4.6", reasoning },
      { id: "fixed", label: "Fixed", reasoning: [] },
    ];
    const snapshot = { runDefaults: [], modelCatalog: [
      { agent: "claude_code", reasoning, models },
      { agent: "codex", default_model: "gpt", models: [{ id: "gpt", label: "GPT", reasoning }] },
    ] };
    function Fixture() {
      const agent = "claude_code";
      const [favorites, setFavorites] = useState([]);
      configureTransport(action => {
        if (action.type === "setFavoriteModel") {
          setFavorites(action.favorite ? [action.model] : []);
          window.postMessage({type: "operationResult", requestId: action.requestId}, "*");
        }
      });
      const [model, setModel] = useState("");
      const [level, setLevel] = useState("");
      const options = snapshot.modelCatalog.find(c => c.agent === agent).models
        .map(m => ({ value: m.id, label: m.label, source: "catalog" }));
      return <ModelControls snapshot={{...snapshot, favoriteModels: {[agent]: favorites}}} agent={agent} options={options}
        model={model} reasoning={level} onModel={setModel} onReasoning={setLevel}
        onNotice={message => {throw Error(message)}} />;
    }
    createRoot(document.querySelector("#fixture")).render(<Fixture/>);`,
    resolveDir: process.cwd(), loader: "tsx" },
  bundle: true, jsx: "automatic", write: false,
});
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  await page.setContent('<div id="fixture" style="position:fixed;bottom:40px;left:40px"></div>');
  await page.addStyleTag({ content: await readFile("dist/webview/assets/index.css", "utf8") });
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const trigger = page.locator(".model-choice-trigger");
  const list = page.locator(".model-studio-models");
  const slider = page.getByRole("slider");
  const closed = () => page.locator(".model-studio").waitFor({ state: "hidden" });

  assert.equal(await trigger.textContent(), "Выбрать модель");
  assert.equal(await trigger.getAttribute("title"), "Выбрать модель");
  await trigger.click();
  await list.waitFor();
  assert.equal(await page.locator(".model-studio-back").count(), 0);
  await page.keyboard.press("Escape");
  await closed();
  await trigger.press("Enter");
  await page.getByRole("menuitemradio", { name: "Claude Sonnet 4.6" }).click();
  await closed();
  assert.equal(await trigger.getAttribute("title"), "Claude Sonnet 4.6 · Средний");
  assert.equal(await trigger.locator("small").textContent(), "· Средний");
  await trigger.click();
  await slider.press("End");
  assert.equal(await trigger.locator("small").textContent(), "· Высокий");
  await page.locator(".model-summary-choice").click();
  await list.waitFor();
  await page.keyboard.press("Escape");
  await slider.waitFor();
  await page.locator(".model-summary-choice").click();
  await page.getByRole("menuitemradio", { name: "Fixed" }).click();
  await closed();
  assert.equal(await trigger.textContent(), "Fixed");

  await trigger.click();
  await page.locator(".model-summary-choice").click();
  assert.equal(await page.locator(".model-provider-button").count(), 0);
  const favorite = page.getByRole("button", { name: "Избранное · Fixed" });
  await favorite.click();
  await page.waitForSelector('.model-star[aria-pressed=true]');
  assert.equal(await page.getByRole("menuitemradio").first().innerText(), "Fixed");
  await favorite.click();
  await page.waitForSelector('.model-star[aria-pressed=true]', { state: "hidden" });
  assert.equal(await page.getByRole("menuitemradio").first().innerText(), "Claude Sonnet 4.6");
  console.log("Model picker passed: first click, Escape, selection, effort, fixed model and favorites.");
} finally {
  await browser.close();
}
