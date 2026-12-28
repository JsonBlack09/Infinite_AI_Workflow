import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import ts from "typescript";
import { getLanguage, setLanguage, subscribeLanguage, t } from "../i18n";
import { direction, isLanguage, languageNames, resolveLanguage, type Language } from "../languages";
import { russian } from "../russian";
import { decodeBundle, encodeBundle } from "../node/accountSettings";
import { bundle } from "./support";

test("language changes notify once and preserve user text and placeholders", () => {
  const events: string[] = [];
  const unsubscribe = subscribeLanguage(() => events.push(getLanguage()));
  try {
    setLanguage("ru");
    setLanguage("ru");
    assert.equal(t("Settings"), "Настройки");
    assert.equal(t("In rotation"), "В ротации");
    assert.ok(t("Options for {0}", "Work {1}").includes("Work {1}"));
    setLanguage("en");
    assert.equal(t("Settings"), "Settings");
    assert.deepEqual(events, ["ru", "en"]);
  } finally { unsubscribe(); setLanguage("en"); }
});

test("language selection respects manual overrides, regional variants and writing direction", () => {
  for (const [locale, expected] of Object.entries({
    "pt-BR": "pt", "ZH_Hant_HK": "zh-tw", "zh-Hans-TW": "zh-cn", "zh-TW": "zh-tw",
    "zh": "zh-cn", "ar-EG": "ar", "fa-IR": "fa", "ru-RU": "ru", "tl-PH": "fil",
    "uk-UA": "uk", "ja-JP": "ja", "es-MX": "es", "unknown": "en", "constructor": "en",
  })) {
    assert.equal(resolveLanguage("auto", locale), expected);
    assert.equal(resolveLanguage("de", locale), "de");
    assert.equal(resolveLanguage(undefined, locale), "en");
    assert.equal(resolveLanguage("unsupported", locale), "en");
  }
  assert.equal(isLanguage("../package"), false);
  assert.equal(isLanguage("__proto__"), false);
  assert.equal(isLanguage("auto"), false);
  assert.deepEqual((Object.keys(languageNames) as Language[]).filter(key => direction(key) === "rtl").sort(), ["ar", "fa", "he", "ur"]);
});

test("the public listing uses the English description and language-neutral links", () => {
  const manifest = require("../../package.json");
  assert.equal(manifest.displayName, "Infinite AI Workflow");
  const project = "https://github.com/JsonBlack09/Infinite_AI_Workflow";
  assert.equal(manifest.repository.url, project + ".git");
  assert.equal(manifest.bugs.url, project + "/issues");
  assert.equal(manifest.homepage, project + "#readme");
  assert.equal(manifest.description, "%description%");
  const slogan = "Accounts switch automatically. Your task keeps going.";
  const description = require("../../package.nls.json").description;
  assert.match(description, /^Switches accounts automatically at each usage limit .*continue the same task\./);
  assert.match(description, /local and cloud models/i);
  assert.match(description, /coding agents/i);
  assert.match(description, /300\+ API/);
  assert.doesNotMatch(description, /Codex|Claude/i);
  for (const name of ["README.md", "docs/listing/marketplace.md", "CHANGELOG.md"]) {
    const text = readFileSync(path.resolve(__dirname, "../..", name), "utf8");
    if (name !== "CHANGELOG.md") {
      const intro = text.split("\n## ")[0];
      assert.match(intro, /300\+ API presets/, name);
      assert.doesNotMatch(intro, /Codex|Claude/i, name);
      assert.ok(intro.includes(`](${project})`), name);
      assert.ok(intro.includes(`](${manifest.bugs.url})`), name);
    }
    assert.doesNotMatch(text, /README\.[a-z]{2}(?:-[a-z]{2})?\.md|\p{Script=Cyrillic}/iu, name);
  }
  for (const name of ["README.md", "docs/README.md", "docs/listing/marketplace.md", "jetbrains/README.md", "jetbrains/plugin.xml"]) {
    const text = readFileSync(path.resolve(__dirname, "../..", name), "utf8");
    const intro = text.split("\n## ")[0].replace(/\s+/g, " ");
    assert.ok(intro.includes(slogan), name);
    assert.match(intro, /Each time .*account reaches its usage limit, .*automatically switches to the next available account/, name);
    assert.match(intro, /Your task continues in the same tab/, name);
  }
});

test("the VSIX listing leads with the project website and includes the support banner and links", () => {
  const listing = readFileSync(path.resolve(__dirname, "../../docs/listing/marketplace.md"), "utf8");
  const intro = listing.split("\n## ")[0];
  const firstLink = intro.split("Each time")[0].match(/\[([^\]]+)\]\(([^)]+)\)/);
  assert.deepEqual(firstLink?.slice(1), ["Project website", "https://jsonblack09.github.io/Infinite_AI_Workflow/"]);
  for (const image of ["banner", "donate", "report-bug", "suggest-feature"]) {
    assert.ok(intro.includes(`<img src="https://github.com/JsonBlack09/Infinite_AI_Workflow/raw/HEAD/media/support/${image}.png"`));
  }
  assert.ok(listing.includes(`[donate]: ${require("../../package.json").sponsor.url}`));
});

test("every locale covers the interface, commands and settings and preserves interpolation", () => {
  const { contributes } = require("../../package.json");
  const en = require("../../package.nls.json");
  const preferences = contributes.configuration.properties["octoaiInfinite.language"];
  assert.equal(preferences.default, "en");
  assert.deepEqual(preferences.enum, ["auto", ...Object.keys(languageNames)]);
  assert.deepEqual(preferences.enumItemLabels, ["%language.auto%", ...Object.values(languageNames)]);
  for (const {title} of contributes.commands) {
    const key = title.slice(1, -1);
    assert.ok(en[key]);
  }
  for (const [key, field] of Object.entries<any>(contributes.configuration.properties)) {
    assert.match(key, /^octoaiInfinite\./);
    assert.doesNotMatch(key, /sandbox|localModels|defaultModel|defaultReasoning|resumeWithEarliestAgent|defaultExecutionBackend/);
    const label = field.description.slice(1, -1);
    assert.ok(en[label]);
  }
  const placeholders = (value: string) => (value.match(/\{\d+\}/g) ?? []).sort();
  const keys = Object.keys(russian).sort();
  try {
    for (const lang of Object.keys(languageNames) as Language[]) {
      if (lang === "en") continue;
      const labels = require(`../../package.nls.${lang}.json`);
      assert.deepEqual(labels, require(`../../locales/manifest/${lang}.json`), lang);
      assert.doesNotMatch(labels.description, /Codex|Claude/i, lang);
      assert.match(labels.description, /300/, lang);
      const messages = lang === "ru" ? russian : require(`../../locales/${lang}.json`);
      assert.deepEqual(Object.keys(labels).sort(), Object.keys(en).sort(), lang);
      assert.deepEqual(Object.keys(messages).sort(), keys, lang);
      setLanguage(lang, messages);
      assert.ok(t("Options for {0}", "Work {1}").includes("Work {1}"));
      assert.equal(t("unknown {0}", "$1"), "unknown $1");
      for (const key of Object.keys(en)) {
        assert.ok(labels[key].trim(), lang + " " + key);
        if (key.startsWith("command.") || key === "language.auto") assert.equal(t(en[key]), labels[key]);
      }
      assert.notEqual(t("Allow"), t("Deny"));
      assert.notEqual(t("On"), t("Off"));
      assert.notEqual(labels["command.exportAccountSettings"], labels["command.importAccountSettings"]);
      for (const key of keys) {
        const value = t(key);
        assert.ok(value.trim(), lang + " " + key);
        assert.deepEqual(placeholders(value), placeholders(key), lang + " " + key);
        for (const token of key.match(/Alt\+Enter|VS Code|Codex|Claude Code|BLOCKED|CONTINUE|\/permissions|\/debug|\/effort|\/model/g) ?? []) {
          assert.ok(value.includes(token), lang + " " + key);
        }
      }
    }
  } finally { setLanguage("en"); }
});

test("Russian license labels are readable", () => {
  for (const [label, value] of Object.entries(russian)) {
    if (/license/i.test(label)) assert.doesNotMatch(value, /\?{3,}/, label);
  }
});

test("literal translation calls have a catalog entry", () => {
  for (const folder of ["src", "src/node", "webview/src"]) {
    const root = path.resolve(__dirname, "../..", folder);
    for (const name of readdirSync(root).filter(name => /\.tsx?$/.test(name))) {
      const filename = path.join(root, name);
      const file = ts.createSourceFile(filename, readFileSync(filename, "utf8"), ts.ScriptTarget.Latest);
      function visit(node: ts.Node) {
        if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "t") {
          const key = node.arguments[0];
          if (key && ts.isStringLiteralLike(key)) assert.ok(Object.hasOwn(russian, key.text), name + " " + key.text);
        }
        ts.forEachChild(node, visit);
      }
      visit(file);
    }
  }
});

test("retired rotation and service settings are absent from VS Code", () => {
  const manifest = JSON.parse(readFileSync("package.json", "utf8"));
  for (const setting of ["daemonPath", "autoSwitchOnLimit", "switchBackOnRecovery", "fallbackPriority", "unknownLimitRetrySeconds"]) {
    const key = "octoaiInfinite." + setting;
    assert.equal(key in manifest.contributes.configuration.properties, false);
    assert.ok(!manifest.capabilities.untrustedWorkspaces.restrictedConfigurations.includes(key));
  }
});

test("existing preferences still apply until a new explicit setting takes precedence", async () => {
  const mod = await bundle("src/node/preferences.ts", `
    const calls = { multiagent: {
      "codex.model": { globalValue: "existing" }, defaultModel: { globalValue: "shared" },
      resumeWithEarliestAgent: { globalValue: false }
    }, octoaiInfinite: { language: {globalValue:"auto"} } };
    module.exports = { calls, env: {language:"ru-RU"}, workspace: {getConfiguration: ns => ({
      inspect: key => calls[ns][key],
      get: (key, fallback) => calls[ns][key]?.globalValue ?? fallback,
      update: (key, value) => calls[ns][key] = { globalValue: value }
    })}};
  `);
  const config = mod.preferences();
  assert.equal(config.get("codex.model", ""), "existing");
  assert.equal(config.get("claude.model", ""), "shared");
  assert.equal(config.get("autoResumeOnLimitReset", true), false);
  assert.equal(mod.configuredLanguage(), "ru");
  await config.update("language", "en", 1);
  assert.equal(mod.configuredLanguage(), "en");
  await config.update("codex.model", "", 1);
  assert.equal(config.get("codex.model", "fallback"), "");
  assert.equal(mod.vscodeCalls.multiagent["codex.model"].globalValue, "existing");
});

test("imports shared defaults from 0.9.2 without writing retired settings", () => {
  const original = encodeBundle({ accounts: [], profiles: [], preferences: {
    "codex.model": "specific", "claude.model": "", defaultModel: "shared",
    defaultReasoning: "high", resumeWithEarliestAgent: false,
  } });
  assert.deepEqual(decodeBundle(original).preferences, {
    "codex.model": "specific", "claude.model": "shared", "claude.reasoning": "high",
    "codex.reasoning": "high", autoResumeOnLimitReset: false,
  });
});
