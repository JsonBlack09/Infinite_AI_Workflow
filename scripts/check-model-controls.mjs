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
      const [agent, setAgent] = useState("claude_code");
      const [model, setModel] = useState("");
      const [level, setLevel] = useState("");
      const options = snapshot.modelCatalog.find(c => c.agent === agent).models
        .map(m => ({ value: m.id, label: m.label, source: "catalog" }));
      return <ModelControls snapshot={snapshot} agent={agent} options={options}
        model={model} reasoning={level} onModel={setModel} onReasoning={setLevel}
        onAgent={next => { setAgent(next); setModel(""); setLevel(""); }} />;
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

  // Switching away from a provider with a default must never show an orphaned effort.
  for (const name of ["Codex", "Claude Code"]) {
    if (name === "Codex") await trigger.click();
    await page.locator(".model-provider-button").click();
    await page.getByRole("menuitemradio", { name }).click();
    if (name === "Codex") await slider.waitFor();
  }
  await list.waitFor();
  assert.equal(await trigger.textContent(), "Выбрать модель");
  console.log("Model picker passed: first click, Escape, selection, effort, fixed model and provider defaults.");
} finally {
  await browser.close();
}
