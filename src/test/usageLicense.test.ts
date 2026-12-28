import assert from "node:assert/strict";
import test from "node:test";
import { bundle, fakeView } from "./support";

const stub = `
  const calls = { prompts: 0 };
  module.exports = {
    calls,
    Uri: {
      joinPath: (base, ...parts) => ({ fsPath: [base.fsPath, ...parts].join("/"), with() { return this; } }),
      parse: value => value,
    },
    workspace: {
      isTrusted: true, getConfiguration: () => ({ get: () => "en" }),
      fs: { stat: async () => { if (calls.development) throw Error("not packaged"); } },
    },
    env: { openExternal: async uri => { calls.link = uri; } },
    window: {
      showTextDocument: async uri => { calls.file = uri.fsPath; },
      showQuickPick: async choices => {
        calls.prompts++;
        return choices.find(item => item.action === calls.next);
      },
    },
  };
`;

function profile() {
  const state = new Map<string, unknown>();
  return {
    extensionUri: { fsPath: "/ext" }, state,
    globalState: {
      get: (key: string) => state.get(key),
      update: async (key: string, value: unknown) => { state.set(key, value); },
    },
  };
}

test("dismissing the license, reading it or asking for terms never confirms use", async () => {
  const { UsageLicense, vscodeCalls: calls } = await bundle("src/node/usageLicense.ts", stub);
  const context = profile();
  const license = new UsageLicense(context);
  assert.equal(await license.manage(), false);
  calls.next = "read";
  assert.equal(await license.manage(), false);
  assert.equal(calls.file, "/ext/LICENSE.txt");
  calls.development = true;
  assert.equal(await license.manage(), false);
  assert.equal(calls.file, "/ext/LICENSE");
  assert.equal(calls.link, undefined);
  calls.next = "request";
  assert.equal(await license.manage(), false);
  assert.equal(calls.link, "https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml");
  assert.equal(context.state.size, 0);
  assert.equal(license.confirmed, false);
});

test("one prompt per concurrent request group and a resettable declaration per profile", async () => {
  const { UsageLicense, vscodeCalls: calls } = await bundle("src/node/usageLicense.ts", stub);
  const context = profile();
  const license = new UsageLicense(context);
  context.state.set("infiniteAI.license.v1", "unknown");
  assert.equal(license.confirmed, false);
  calls.next = "individual";
  assert.deepEqual(await Promise.all([license.manage(), license.manage()]), [true, true]);
  assert.equal(calls.prompts, 1);
  assert.equal(new UsageLicense(context).confirmed, true);
  assert.equal(new UsageLicense(profile()).confirmed, false);
  calls.next = "organization";
  assert.equal(await license.manage(), true);
  assert.deepEqual([...context.state.values()], ["organization"]);
  calls.next = "reset";
  assert.equal(await license.manage(), false);
  assert.equal(license.confirmed, false);
  assert.equal(calls.link, undefined);
});

test("license covers starting and resuming tasks but leaves stop, decline and export available", async () => {
  const { needsLicense } = await bundle("src/node/usageLicense.ts", stub);
  for (const type of ["submit", "sendModelChat", "answerQuestions", "agentAnswer", "applyThreadChanges",
    "launchCloudHandoff", "retryCollaborationAssignment"]) assert.equal(needsLicense({ type }), true, type);
  for (const type of ["stopThread", "dismissQuestions", "exportChat", "selectThread", "ready"]) assert.equal(needsLicense({ type }), false, type);
  assert.equal(needsLicense({type:"agentAnswer",promptId:"cancel"}), false);
  assert.equal(needsLicense({type:"agentAnswer",promptId:"send",answers:{}}), true);
  assert.equal(needsLicense({type:"resolveApproval",decision:"abort"}), false);
  for (const enabled of [false, true]) {
    assert.equal(needsLicense({ type: "setAutopilot", config: { enabled } }), enabled);
    assert.equal(needsLicense({ type: "setAutopilot", resume: enabled }), enabled);
    assert.equal(needsLicense({ type: "chatQueue", action: { type: "pause", paused: !enabled } }), enabled);
  }
  for (const type of ["send", "continue"]) assert.equal(needsLicense({ type: "chatQueue", action: { type } }), true);
  for (const decision of ["allow", "allow_for_session", "deny"]) {
    assert.equal(needsLicense({ type: "resolveApproval", decision }), decision !== "deny");
  }
});

test("unconfirmed work never reaches the model or the daemon and the caller receives a failure", async () => {
  const { WorkbenchWebviewProvider, vscodeCalls: calls } = await bundle("src/node/webviewProvider.ts", stub);
  const subscribe = () => ({ dispose() {} });
  const sent: string[] = [];
  const controller = {
    onSnapshot: subscribe, onDetectionUpdate: subscribe, onThreadEvent: subscribe, onShowAccounts: subscribe,
    async handleMessage(message: { type: string }) { sent.push(message.type); },
  };
  const provider = new WorkbenchWebviewProvider(profile(), controller, { appendLine() {} });
  try {
    const view = fakeView();
    provider.resolveWebviewView(view.view);
    const send = view.receive[0];
    for (const type of ["submit", "sendModelChat"]) {
      await send({ type, requestId: type });
      assert.deepEqual(view.messages.at(-1), { type: "operationResult", requestId: type, error: "License confirmation required." });
    }
    assert.deepEqual(sent, []);
    calls.next = "individual";
    await send({ type: "chatQueue", action: { type: "continue" } });
    await send({ type: "chatQueue", action: { type: "send" } });
    assert.deepEqual(sent, ["chatQueue", "chatQueue"]);
    assert.equal(calls.prompts, 3);
  } finally { provider.dispose(); }
});
