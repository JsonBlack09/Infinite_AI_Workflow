import assert from "node:assert/strict";
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test, { before } from "node:test";
import { pathToFileURL } from "node:url";
import { inspectMarkdownLink, markdownImage, resolveMarkdownFile } from "../node/markdownFiles";
import { bundle } from "./support";

let render: (text: string, streaming?: boolean) => string;

before(async () => {
  ({ render } = await bundle("src/test/markdownRender.tsx"));
});

test("chat formats a Russian forecast with headings, aligned table cells and inline Markdown", () => {
  const source = [
    "### Достоверность прогноза", "",
    "| Индикатор | Уровень | Активное время |",
    "|:---|:---:|---:|",
    "| ●●●○ | **Good** | От 30 минут |",
    "| ●●●● | High | От 60 минут |",
    "", "Нажми `Ctrl+Shift+P` → **Developer: Reload Window**.",
  ].join("\r\n");
  const html = render(source);
  assert.match(html, /<h3>Достоверность прогноза<\/h3>/);
  assert.match(html, /<table><thead><tr>/);
  assert.match(html, /<td data-align="center"><strong>Good<\/strong><\/td>/);
  assert.match(html, /<td data-align="right">От 60 минут<\/td>/);
  assert.match(html, /<code class="md-code">Ctrl\+Shift\+P<\/code>/);
  assert.doesNotMatch(html, /\|:---|\*\*|###/);
});

test("incomplete streaming input becomes the same table as a saved reply", () => {
  const start = "Results\n\n| A | B |\n|--";
  const complete = start + "-|---|\n| first | **done** |";
  assert.doesNotMatch(render(start, true), /<table>/);
  assert.match(render(complete, true), /<td><strong>done<\/strong><\/td>/);
  assert.equal(render(complete, true), render(complete));
});

test("nested lists, tasks, blockquotes, escapes and underscores survive tokenization", () => {
  const html = render("> 3. **Results with *emphasis***\n>    - [x] ok\n>    - [ ] ~~todo~~\n\nlib_test_file.ts \\*literal\\*\nnext");
  assert.match(html, /<blockquote><ol start="3"><li><strong>Results with <em>emphasis<\/em><\/strong><ul>/);
  assert.equal(html.match(/type="checkbox"/g)?.length, 2);
  assert.equal(html.match(/ checked=""/g)?.length, 1);
  assert.match(html, /<s>todo<\/s>/);
  assert.match(html, /lib_test_file\.ts \*literal\*<br\/>next/);
});

test("Markdown examples and HTML remain literal inside code, including open fences", () => {
  const code = "~~~~md\n### Heading\n**hello**\n<img src=x>\n| a | b |\n|---|---|\n";
  const html = render(code, true);
  assert.match(html, /data-lang="md"><code>### Heading\n\*\*hello\*\*\n&lt;img src=x&gt;/);
  assert.doesNotMatch(html, /<h3>|<img|<strong>|<table>/);
  assert.equal(html, render(code + "~~~~"));
});

test("code and tables get individual copy buttons while inline code stays inline", () => {
  const html = render([
    "Text with `inline`.", "",
    "~~~md", "**raw**", "~~~", "", "    four spaces", "",
    "a | b", "---|---", "1 | 2",
  ].join("\n"));
  assert.equal(html.match(/aria-label="Copy code"/g)?.length, 2);
  assert.match(html, /<span>Markdown<\/span><button/);
  assert.match(html, /<code>\*\*raw\*\*<\/code>/);
  assert.match(html, /<code>four spaces<\/code>/);
  assert.equal(html.match(/aria-label="Copy table as Markdown"/g)?.length, 1);
  assert.equal(html.match(/class="md-copy"/g)?.length, 3);
});

test("VS Code acknowledges clipboard fallback after writing the exact text", async () => {
  const { WorkbenchController, vscodeCalls } = await bundle("src/node/workbenchController.ts", `
    const calls = [];
    module.exports = { calls, env: { clipboard: { writeText: async text => { calls.push(text); } } } };
  `);
  const controller = Object.create(WorkbenchController.prototype);
  const text = "  **bold**\n\n    code  ";
  await controller.handleMessage({ type: "copyChatText", text, requestId: "test" },
    (response: unknown) => vscodeCalls.push(response));
  assert.deepEqual(vscodeCalls, [text, { type: "operationResult", requestId: "test", error: null }]);
});

test("chat escapes raw HTML, rejects action links and avoids remote image requests", () => {
  const html = render([
    "<script>text</script> <img src=x onerror=alert(1)>",
    "[x](command:example) [y](javascript:alert(1)) [z](vscode:extension)",
    "![external](https://example.org/a.png) https://example.org/docs",
    "[**link**](https://example.org/a_(b)) [ref][1]", "", "[1]: https://example.org/ref",
  ].join("\n"));
  assert.doesNotMatch(html, /<script|<img|href="(?:command|javascript|vscode):|<button/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /href="https:\/\/example\.org\/a\.png"[^>]*>external<\/a>/);
  assert.match(html, /href="https:\/\/example\.org\/a_\(b\)"[^>]*><strong>link<\/strong>/);
  assert.match(html, /href="https:\/\/example\.org\/ref"/);
  assert.match(html, /href="https:\/\/example\.org\/docs"/);
});

test("local links use editor actions and image previews wait for the full response", () => {
  const source = "![Прогноз](C:/Temp/report.png) [source](file:///C:/project/app.ts#L3)";
  assert.match(render(source), /<span><button class="md-file"[^>]*>Прогноз<\/button><\/span>/);
  assert.doesNotMatch(render(source, true), /<span><button/);
  assert.match(render(source), /title="file:\/\/\/C:\/project\/app\.ts#L3"[^>]*>source/);
  assert.doesNotMatch(render(source), /href=|<img/);
});

test("link menus cover formatted web links, email and local files, but no executable schemes", () => {
  const source = "[**web**](https://example.org/a?x=1&y=2#part) [mail](mailto:a@example.org) " +
    "[demo](R:/demo%20folder/view.html) [blocked](command:example)";
  for (const html of [render(source), render(source, true)]) {
    assert.equal(html.match(/data-state="closed"/g)?.length, 3);
    assert.match(html, /href="https:\/\/example\.org\/a\?x=1&amp;y=2#part"[^>]*><strong>web<\/strong>/);
    assert.match(html, /title="R:\/demo%20folder\/view.html"/);
    assert.doesNotMatch(html, /href="command:|title="command:/);
  }
});

test("local link actions use trusted, resolved files and restrict browser opening to HTML", async t => {
  const { WorkbenchWebviewProvider, vscodeCalls } = await bundle("src/node/webviewProvider.ts", `
    const calls = [];
    module.exports = {
      calls, workspace: { isTrusted: true }, Uri: { file: f => f },
      window: {
        showWarningMessage: (message, options, action) => {
          if (!options?.modal) { calls.push("warning"); return; }
          calls.push([message, options.detail, action]);
          return calls.confirm ? action : undefined;
        },
        showInformationMessage: (_, options, editor, browser) => {
          calls.push(["html", options.detail]);
          return calls.choice === "editor" ? editor : calls.choice === "browser" ? browser : undefined;
        },
      },
      env: {
        openExternal: async f => { calls.push(["browser", f]); return true; },
        clipboard: { writeText: async f => calls.push(["clipboard", f]) },
      },
      commands: { executeCommand: async (name, f) => calls.push([name, f]) },
    };
  `);
  const root = await mkdtemp(path.join(tmpdir(), "chat-actions-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const file = path.join(root, "два слова.html");
  await writeFile(file, "<p>Example</p>");
  await writeFile(path.join(root, "script.js"), "0");
  const target = await realpath(file);
  const provider = Object.create(WorkbenchWebviewProvider.prototype);
  provider.controller = { currentSnapshot: { trusted: true } };
  const view = { editor: { details: { repos: [{ worktree_path: root }] } } };
  const run = (action: string, href = encodeURIComponent(path.basename(file)) + "#example") =>
    provider.markdownFile(view, { type: "openMarkdownFile", action, path: href });
  for (const action of ["editor", "browser", "reveal", "copyPath"]) await run(action);
  assert.deepEqual(vscodeCalls.splice(0), [
    ["vscode.open", target], ["browser", target], ["revealFileInOS", target], ["clipboard", target],
  ]);
  await run("open");
  vscodeCalls.choice = "editor";
  await run("open");
  vscodeCalls.choice = "browser";
  await run("open");
  assert.deepEqual(vscodeCalls.splice(0), [
    ["html", target], ["html", target], ["vscode.open", target], ["html", target], ["browser", target],
  ]);
  await run("open", ".");
  assert.deepEqual(vscodeCalls.splice(0), [["browser", await realpath(root)]]);
  const outside = await mkdtemp(path.join(tmpdir(), "external-"));
  t.after(() => rm(outside, { recursive: true, force: true }));
  const external = path.join(outside, "notes.txt");
  await writeFile(external, "demo");
  const actual = await realpath(external);
  const warning = ["Outside the chat folder", actual, "Open once"];
  await run("open", external);
  vscodeCalls.confirm = true;
  await run("open", external);
  vscodeCalls.confirm = false;
  await run("open", external);
  assert.deepEqual(vscodeCalls.splice(0), [warning, warning, ["vscode.open", actual], warning]);
  assert.equal(await resolveMarkdownFile(external, [root], false), undefined);
  assert.deepEqual(view.editor.details.repos, [{ worktree_path: root }]);
  await run("browser", "script.js#pretend.html");
  await run("browser", "../other.html");
  provider.controller.currentSnapshot.trusted = false;
  for (const action of ["open", "browser", "reveal", "copyPath"]) await run(action);
  assert.deepEqual(vscodeCalls.splice(0), Array(6).fill("warning"));
  const absent = path.join(outside, "missing file.txt");
  await run("copyPath", pathToFileURL(absent).href + "#L4");
  assert.deepEqual(vscodeCalls.splice(0), [["clipboard", absent]]);
});

test("local files resolve against the selected chat folder, including positions and encoded spaces", async t => {
  const root = await mkdtemp(path.join(tmpdir(), "chat-folder-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const file = path.join(root, "два слова.ts");
  await writeFile(file, "const x = 1;");
  const expected = { file: await realpath(file), line: 42, column: 7 };
  for (const link of [encodeURIComponent(path.basename(file)) + ":42:7", pathToFileURL(file).href + "#L42C7"]) {
    assert.deepEqual(await resolveMarkdownFile(link, [root], false), expected);
  }
  assert.equal(await resolveMarkdownFile(file, [], false), undefined);
  assert.deepEqual(await inspectMarkdownLink("missing.ts", [root]), { error: "missing", path: path.join(root, "missing.ts") });
  for (const link of ["//server/file", "file://host/a", "command:test", "bad%ZZ", "%00"]) {
    assert.deepEqual(await inspectMarkdownLink(link, [root]), { error: "invalid", path: link });
  }
  for (const link of ["//server/file", "file://host/a", "command:test", "bad%ZZ", "%00", "."]) {
    assert.equal(await resolveMarkdownFile(link, [root], false), undefined);
  }
});

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");

test("preview checks real roots, format and size before returning local image data", async t => {
  const root = await mkdtemp(path.join(tmpdir(), "chat-preview-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const project = path.join(root, "project");
  const outside = path.join(root, "outside");
  await mkdir(project);
  await mkdir(outside);
  await writeFile(path.join(project, "valid.png"), png);
  await writeFile(path.join(project, "fake.png"), "<svg></svg>");
  await writeFile(path.join(project, "large.png"), Buffer.concat([png, Buffer.alloc(5 * 1024 * 1024)]));
  await writeFile(path.join(outside, "other.png"), png);
  await symlink(outside, path.join(project, "redirect"), process.platform === "win32" ? "junction" : "dir");
  const redirected = await inspectMarkdownLink("redirect/other.png", [project]);
  assert.ok("external" in redirected && redirected.external && redirected.file === await realpath(path.join(outside, "other.png")));
  assert.equal(await markdownImage("valid.png", [project]), "data:image/png;base64," + png.toString("base64"));
  for (const file of ["fake.png", "large.png", "../outside/other.png", "redirect/other.png", "%2e%2e%2foutside/other.png"]) {
    assert.equal(await markdownImage(file, [project]), undefined);
  }
});

test("a screenshot in an Infinite AI Workflow temp directory works with the full or short Windows path", async t => {
  const root = await mkdtemp(path.join(tmpdir(), "octoai-preview-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const file = path.join(root, "screenshot.png");
  await writeFile(file, png);
  for (const link of [file, await realpath(file)]) {
    assert.equal(await markdownImage(link, []), "data:image/png;base64," + png.toString("base64"));
  }
});
