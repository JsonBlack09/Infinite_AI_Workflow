import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import { build } from "esbuild";

async function loadModule(): Promise<any> {
  const dir = mkdtempSync(path.join(tmpdir(), "octoai-infinite-questions-"));
  const outfile = path.join(dir, "questions.cjs");
  await build({
    entryPoints: [path.resolve(__dirname, "../../webview/src/userQuestions.ts")],
    outfile,
    bundle: true,
    platform: "node",
    format: "cjs",
    logLevel: "silent",
  });
  const mod = await import(pathToFileURL(outfile).href);
  rmSync(dir, { recursive: true, force: true });
  return mod;
}

test("older public answers retain punctuation, quotes, spaces and multiline input", async () => {
  const { answersFromEvent } = await loadModule();
  const text = [
    'Clarification "Format?" — "CSV, PDF"',
    'Clarification "Title?" — "A\\nB\\u{a0}\\\"file\\\"\\\\path"',
  ].join("\n");
  assert.deepEqual(answersFromEvent({kind:"question_answered",data:null,text}), [
    { question:"Format?", values:["CSV, PDF"] },
    { question:"Title?", values:['A\nB\u00a0"file"\\path'] },
  ]);
  assert.deepEqual(answersFromEvent({kind:"provider_prompt",text}), []);
});

test("normalizes Claude AskUserQuestion options", async () => {
  const { questionsFromEvent } = await loadModule();
  const questions = questionsFromEvent({
    id: "e1",
    kind: "tool_use",
    text: "AskUserQuestion",
    data: {
      input: {
        questions: [{
          header: "Scope",
          question: "Which scope?",
          multiSelect: false,
          options: [
            { label: "Focused", description: "Only this feature" },
            { label: "Broad", description: "Related workflows too" },
          ],
        }],
      },
    },
  });
  assert.deepEqual(questions, [{
    id: "e1-0",
    header: "Scope",
    question: "Which scope?",
    multiSelect: false,
    options: [
      { label: "Focused", description: "Only this feature" },
      { label: "Broad", description: "Related workflows too" },
    ],
  }]);
});

test("normalizes Codex request_user_input ids and answer payload", async () => {
  const { questionAnswers, questionsFromEvent } = await loadModule();
  const questions = questionsFromEvent({
    id: "e2",
    kind: "tool_use",
    text: "request_user_input",
    data: {
      input: {
        questions: [{
          id: "scope",
          header: "Scope",
          question: "How much?",
          options: [{ label: "Focused", description: "Small" }],
        }],
      },
    },
  });
  assert.equal(questions[0].id, "scope");
  assert.equal(questionAnswers(questions, new Map(), new Map()), null);
  const selected = new Map([["scope", ["Focused"]]]);
  assert.deepEqual(questionAnswers(questions, selected, new Map()), { scope: ["Focused"] });
  const group = [...questions, { id: "Which parts?" }];
  assert.equal(questionAnswers(group, selected, new Map()), null);
  selected.set("Which parts?", ["API", "UI"]);
  assert.deepEqual(questionAnswers(group, selected, new Map([["scope", " Custom "]])), {
    scope: ["Custom"], "Which parts?": ["API", "UI"],
  });
});

test("Codex message forms remain visible outside command groups in history", async () => {
  const { questionsFromEvent } = await loadModule();
  const event = {
    id: "async", kind: "tool_use", text: "request_user_input_async",
    data: { input: { questions: [
      { id: "q1", question: "Which?", options: [{ label: "API" }, { label: "UI" }] },
      { id: "q2", question: "Anything else?", options: null },
    ] } },
  };
  const questions = questionsFromEvent(event);
  assert.equal(questions.length, 2);
  assert.equal(questions[0].options[1].label, "UI");
  assert.deepEqual(questions[1].options, []);
  assert.deepEqual(questionsFromEvent({ ...event, text: "shell" }), []);
});
