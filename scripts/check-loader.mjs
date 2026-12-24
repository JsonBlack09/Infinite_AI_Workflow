// Run after npm run build:webview with Playwright installed in landing/.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { build } from "esbuild";
const { chromium } = createRequire(new URL("../landing/package.json", import.meta.url))("playwright");
const bundle = await build({
  stdin: { contents: `
    import {createRoot} from "react-dom/client";
    import {InfinityLoader} from "./webview/src/ai";
    createRoot(document.body).render(<InfinityLoader/>);`,
    resolveDir: process.cwd(), loader: "tsx" },
  bundle: true, jsx: "automatic", write: false,
});
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  const page = await browser.newPage();
  await page.addStyleTag({ content: await readFile("dist/webview/assets/index.css", "utf8") });
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  await page.waitForSelector(".ai-infinity");
  const count = await page.evaluate(() => {
    const svg = document.querySelector(".ai-infinity");
    const rotor = svg.querySelector(".ai-infinity-rotor");
    const path = svg.querySelector(".ai-infinity-glint path");
    const animations = svg.getAnimations({subtree:true});
    if (animations.length !== 1) throw Error("Multiple animation clocks");
    const [clock] = animations;
    clock.pause();
    const duration = clock.effect.getTiming().duration;
    const length = path.getTotalLength();
    let previous;
    for (let frame = 0; frame <= 720; frame++) {
      clock.currentTime = duration * frame / 360;
      const offset = parseFloat(getComputedStyle(path).strokeDashoffset);
      const phase = frame % 360 / 360;
      const t = Math.min(1, Math.max(0, (phase - .8) / .14));
      const angle = 90 * t * t * (3 - 2 * t);
      const transform = new DOMMatrix(getComputedStyle(rotor).transform);
      if (Math.abs(offset - 250 * (phase - 1)) > .01 ||
          Math.abs(Math.atan2(transform.b, transform.a) * 180 / Math.PI - angle) > .01)
        throw Error("Out of sync at frame " + frame + " offset " + offset);
      // Check the head, bright core and tail in screen coordinates at the wrap.
      const points = [0, 3.5, 7, 14, 22].map(d =>
        path.getPointAtLength((d - offset) / 300 * length).matrixTransform(path.getScreenCTM()));
      if (previous && points.some((p,i) => Math.hypot(p.x-previous[i].x,p.y-previous[i].y) > 1.1))
        throw Error("Glint jumped at frame " + frame);
      previous = points;
    }
    return 721;
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await page.locator(".ai-infinity-glint").isVisible(), false);
  console.log(count, "samples across two turns and reduced motion passed");
} finally {
  await browser.close();
}
