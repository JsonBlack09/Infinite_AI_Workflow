import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { buildSync } from "esbuild";

const dir = mkdtempSync(path.join(tmpdir(), "octoai-pilot-"));
const outfile = path.join(dir, "autopilot.cjs");
buildSync({
  stdin: {
    contents: `
      export * from "./webview/src/autopilot";
      export { setLanguage } from "./src/i18n";
      import { createElement } from "react";
      import { renderToStaticMarkup } from "react-dom/server";
      import { AutopilotBar } from "./webview/src/AutopilotBar";
      export const renderBar = props => renderToStaticMarkup(createElement(AutopilotBar, props));
    `,
    resolveDir: path.resolve(__dirname, "../.."),
  },
  outfile, bundle: true, platform: "node", format: "cjs", jsx: "automatic",
});
const { defaults, deadline, localTime, prepare, presets, pilotStatus, setLanguage, renderBar,
  attemptUnit, profileDescription, strategyDescription, strategyExample, signalGuide } = require(outfile);
rmSync(dir, { recursive: true, force: true });

test("Autopilot starts disabled and its night preset uses independent time and run limits", () => {
  const [questions, autonomous, night] = presets(true);
  assert.equal(questions.follow_up, false);
  assert.equal(questions.skip_questions, true);
  assert.equal(autonomous.enabled, false);
  assert.equal(autonomous.max_runs, null);
  assert.equal(autonomous.until, null);
  assert.equal(autonomous.strategy, "until_done");
  assert.equal(autonomous.delay_secs, 10);
  assert.equal(night.max_runs, null);
  assert.equal(localTime(night.until), "08:00");
  assert.equal(night.keep_awake, true);
  assert.equal(presets(false)[2].keep_awake, false);
});

test("expired profiles use the next local time and retain custom prompts", () => {
  const now = new Date(2026, 11, 23, 8, 0);
  const old = { ...defaults, until: new Date(2026, 11, 22, 8, 0).toISOString(), skip_prompt: "Мой ответ", max_runs: 8 };
  const enabled = prepare(old, true, now);
  assert.equal(enabled.until, new Date(2026, 11, 24, 8, 0).toISOString());
  assert.equal(enabled.skip_prompt, old.skip_prompt);
  assert.equal(enabled.max_runs, 8);
  assert.equal(old.enabled, false);
  assert.equal(deadline("08:01", now), new Date(2026, 11, 23, 8, 1).toISOString());
});

test("Autopilot and Continue now explain which model receives messages in both languages", () => {
  const bar = (enabled: boolean) => renderBar({
    thread: { status: "review" },
    snapshot: { trusted: true, details: { autopilot: { config: { ...defaults, enabled }, runs: 1 } } },
  });
  try {
    for (const language of ["ru", "en"]) {
      setLanguage(language);
      for (const enabled of [false, true]) {
        const html = bar(enabled);
        const title = html.match(/class="pilot-toggle"[^>]*title="([^"]+)"/)?.[1] ?? "";
        assert.deepEqual(title.match(/\[\[OCTOAI:\w+\]\]/g),
          ["[[OCTOAI:CONTINUE]]", "[[OCTOAI:DONE]]", "[[OCTOAI:BLOCKED]]"]);
        assert.match(title, language === "ru"
          ? /Сигналы о состоянии задачи.*Когда нейросеть заканчивает ответ.*OCTOAI:BLOCKED.*Запросы нейросети.*Вопрос в форме.*Запрос разрешения/s
          : /Task status signals.*When your model finishes a reply.*OCTOAI:BLOCKED.*Requests from your model.*Question form.*Permission request/s);
        assert.match(title, language === "ru"
          ? /выбранной вами нейросети.*встроенными правилами.*Дополнительные нейросети для этого не используются/
          : /AI model you selected.*built-in rules.*no additional AI models/);
        if (enabled) assert.match(html, language === "ru"
          ? /title="Попросить вашу нейросеть продолжить выполнение задачи прямо сейчас\."/
          : /title="Ask your AI model to continue the task right now\."/);
      }
    }
  } finally { setLanguage("en"); }
});

test("forms and permissions are independent of task signals in both languages", () => {
  try {
    for (const language of ["ru", "en"]) {
      setLanguage(language);
      const standard = signalGuide(defaults);
      const manual = signalGuide({ ...defaults, skip_questions: false });
      assert.deepEqual(manual.signals, standard.signals);
      assert.equal(standard.requests.length, 2);
      assert.match(standard.requestIntro, language === "ru" ? /не нужен ни один из трёх сигналов/ : /None of the three signals/);
      assert.match(standard.requests[0].action, language === "ru" ? /инструкцию из настроек/ : /preset instructions/);
      assert.match(manual.requests[0].action, language === "ru" ? /сами ответили/ : /You answer/);
      assert.deepEqual(manual.requests[1], standard.requests[1]);
      assert.match(manual.requests[1].action, language === "ru" ? /ждёт вашего решения/ : /waits for you/);
      for (const approval_mode of ["read","edit","read_edit","deny"] as const) {
        const guide = signalGuide({...defaults,approval_mode});
        assert.deepEqual(guide.signals,standard.signals);
        assert.deepEqual(guide.requests[0],standard.requests[0]);
        assert.notEqual(guide.requests[1].action,manual.requests[1].action);
        if (language === "ru") assert.match(guide.requests[1].action, /Автопилот/);
      }
      assert.deepEqual(signalGuide({ ...defaults, follow_up: false }).requests, standard.requests);
      assert.deepEqual(signalGuide({ ...defaults, on_blocked: "wait" }).requests, standard.requests);
      const custom = signalGuide({ ...defaults, help_prompt: "Review other modules." });
      assert.notEqual(custom.signals[2].action, standard.signals[2].action);
      assert.deepEqual(custom.requests, standard.requests);
    }
  } finally { setLanguage("en"); }
});

test("the signal guide explains the selected strategy, help action and missing signal", () => {
  try {
    for (const language of ["en", "ru"]) {
      setLanguage(language);
      const standard = signalGuide(defaults);
      const wait = signalGuide({ ...defaults, strategy: "always", on_blocked: "wait" });
      assert.notEqual(standard.signals[1].action, wait.signals[1].action);
      assert.notEqual(standard.signals[2].action, wait.signals[2].action);
      assert.match(wait.signals[2].action, language === "ru" ? /ждёт/ : /waits/);
      assert.match(signalGuide({ ...defaults, strategy: "smart" }).note, language === "ru" ? /плане/ : /plan/);
      const off = signalGuide({ ...defaults, follow_up: false });
      assert.match(off.note, language === "ru" ? /выключено/ : /off/);
      assert.deepEqual(off.signals.map((s: { action: string }) => s.action), ["", "", ""]);
      for (const item of standard.signals) {
        assert.match(item.label, language === "ru" ? /[а-я]/ : /[a-z]/);
        assert.match(item.action, language === "ru" ? /[а-я]/ : /[a-z]/);
      }
    }
  } finally { setLanguage("en"); }
});

test("each continuation mode has its own localized explanation and example", () => {
  const modes = ["smart", "until_done", "always"];
  try {
    for (const language of ["en", "ru"]) {
      setLanguage(language);
      for (const describe of [strategyDescription, strategyExample]) {
        const descriptions = modes.map(mode => describe(mode));
        assert.equal(new Set(descriptions).size, modes.length);
        for (const description of descriptions) {
          assert.match(description, language === "ru" ? /[а-яё]/i : /^[A-Z]/);
          assert.doesNotMatch(description, /\bagent\b|агент/i);
        }
      }
      assert.match(strategyDescription("always"), language === "ru" ? /лимит/ : /limit/);
      assert.match(strategyDescription("smart"), language === "ru" ? /план/ : /plan/);
      assert.match(strategyDescription("until_done"), language === "ru" ? /завершении/ : /done/);
      assert.doesNotMatch(strategyDescription("until_done"), /помощ|help/);
    }
  } finally { setLanguage("en"); }
});

test("help uses its own localized instructions and waits without turning Autopilot off", () => {
  try {
    for (const language of ["en", "ru"]) {
      setLanguage(language);
      const { on_blocked, help_prompt, ...legacy } = defaults;
      assert.equal(on_blocked, "continue");
      assert.match(help_prompt, language === "ru" ? /текущих разрешений/ : /current permissions/);
      assert.equal(prepare(legacy, true).help_prompt, help_prompt);
      assert.equal(prepare(legacy, true).on_blocked, "continue");
      const config = prepare({ ...legacy, on_blocked: "wait", help_prompt: "Check other modules" }, true);
      assert.equal(config.on_blocked, "wait");
      assert.equal(config.help_prompt, "Check other modules");
      const state = { config, phase: "help_wait", stalls: 0 };
      assert.equal(pilotStatus(null, state, 0), language === "ru" ? "Нужен ваш ответ" : "Needs your input");
      const html = renderBar({ thread: { status: "review", autopilot_waiting: true }, snapshot: { trusted: true, details: { autopilot: state } } });
      assert.match(html, /aria-checked="true"/);
      assert.match(html, language === "ru" ? /Продолжить сейчас/ : /Continue now/);
      assert.match(pilotStatus(null, { ...state, stalls: 3 }, 0), language === "ru" ? /Нет прогресса/ : /No progress/);
      assert.match(pilotStatus(null, { ...state, phase: "help", due_at: new Date(5000).toISOString() }, 0),
        language === "ru" ? /помощи через 5 с/ : /help request in 5s/);
    }
  } finally { setLanguage("en"); }
});

test("profile help respects platform support and repeat counts read naturally", () => {
  try {
    assert.equal(attemptUnit(1), "attempt");
    assert.equal(attemptUnit(2), "attempts");
    setLanguage("ru");
    assert.match(profileDescription("Questions only", true), /ждёт/);
    assert.match(profileDescription("Autonomous", true), /завершения/);
    assert.match(profileDescription("Night", true), /08:00.*Windows/);
    assert.doesNotMatch(profileDescription("Night", false), /Windows/);
    assert.match(profileDescription("Работа", false), /профиль/);
    assert.deepEqual([1, 2, 5, 11, 21, 111].map(n => attemptUnit(n)),
      ["попытки", "попыток", "попыток", "попыток", "попытки", "попыток"]);
  } finally { setLanguage("en"); }
});

test("approvals and quota waits take priority over a timer", () => {
  const state = { config: { enabled: true }, phase: "change", due_at: new Date(10500).toISOString() };
  assert.equal(pilotStatus(null, state, 1000), "Changing approach in 10s");
  assert.equal(pilotStatus({ needs_approval: true }, state, 1000), "Waiting for approval");
  assert.equal(pilotStatus({ status: "waiting_for_limit" }, state, 1000), "Waiting for quota");
  assert.equal(pilotStatus({ status: "waiting_for_network" }, state, 1000), "Waiting for network");
  assert.equal(pilotStatus(null, { config: defaults, phase: "stalled" }, 1000), "No progress");
});

test("the status, limits and current action stay with Autopilot before Queue and language", () => {
  const until = new Date(2026, 11, 25, 16, 5).toISOString();
  const config = { ...defaults, enabled: true, max_runs: 12, until };
  const bar = (status: string, enabled = true) => renderBar({
    thread: { status }, queueSwitch: "Queue",
    snapshot: { trusted: true, details: { autopilot: { config: { ...config, enabled }, runs: 2, phase: "blocked" } } },
  }).replace(/<[^>]+>/g, " ");
  try {
    assert.match(bar("running"), /Autopilot.*In progress.*Runs.*2 \/ 12.*until 16:05.*Stop.*Queue.*EN/);
    setLanguage("ru");
    assert.match(bar("review"), /Автопилот.*Готов.*Запуски.*2 \/ 12.*до 16:05.*Продолжить сейчас.*Queue.*RU/);
    const stopped = bar("review", false);
    assert.match(stopped, /Автопилот.*Нужен ваш ответ.*Queue/);
    assert.doesNotMatch(stopped, /Запуски|16:05|Продолжить сейчас|Остановить/);
  } finally { setLanguage("en"); }
});

test("Autopilot countdowns show minutes and hours without wrapping at 24 hours", () => {
  const label = (seconds: number) => pilotStatus(null, {
    config: { enabled: true }, phase: "continue", due_at: new Date(seconds * 1000).toISOString(),
  }, 0);
  assert.equal(label(0), "Continuing…");
  assert.equal(label(3661), "Continuing in 01:01:01");
  assert.equal(label(86400), "Continuing in 24:00:00");
  try {
    setLanguage("ru");
    assert.equal(label(90), "Продолжение через 1 мин 30 с");
    assert.equal(label(59), "Продолжение через 59 с");
  } finally { setLanguage("en"); }
});
