import assert from "node:assert/strict";
import test from "node:test";
import { decodeAccountSettings, decodeBundle, encodeAccountSettings, encodeBundle, MAX_SETTINGS_BYTES, mergeAccountSettings } from "../node/accountSettings";
import { decryptSettings, encryptSettings, isEncrypted } from "../node/settingsEncryption";
import type { LimitPolicy, ProviderAccount } from "../node/types";
import { bundle } from "./support";
import { changesQueueTarget, groupRules, moveGroupAccount, removeGroup } from "../accountGroups";

const codex: ProviderAccount = {
  id: "codex-work", label: "Работа", agent: "codex", enabled: true, use_credits: true, auth_mode: "isolated_cli",
};
const claude: ProviderAccount = {
  id: "claude-personal", label: "Personal", agent: "claude_code", enabled: false, use_credits: false, auth_mode: "oauth_token",
};
const system: ProviderAccount = { ...codex, id: "system-codex", label: "Default", auth_mode: "system", use_credits: false };
const policy: LimitPolicy = {
  auto_switch: true, switch_back: false, agent_priority: ["codex"], resume_with_earliest: true,
  unknown_reset_retry_secs: 60, keep_awake: false, accounts: [codex], dismissed_system_accounts: ["codex", "claude_code"],
};

test("portable settings contain only the six account fields, including disabled profiles in order", () => {
  const status = { ...codex, token: "excluded", email: "excluded", usage: { detail: "excluded" } };
  const data = encodeAccountSettings([claude, status, system]);
  assert.ok(!Buffer.from(data).toString().includes("excluded"));
  assert.deepEqual(decodeAccountSettings(data), [claude, codex, system]);
  const file = JSON.parse(Buffer.from(data).toString());
  file.accounts[0].token = "excluded";
  assert.deepEqual(decodeAccountSettings(Buffer.from(JSON.stringify(file))), [claude, codex, system]);
});

test("invalid backups are rejected in full before merging", () => {
  const file = JSON.parse(Buffer.from(encodeAccountSettings([codex])).toString());
  for (const bad of [null, {}, { ...file, version: 2 }, ...[
    [], [null], [codex, codex], [codex, { ...codex, id: "CODEX-WORK" }],
    [codex, { ...claude, id: "../bad-account" }], [{ ...system, id: "other-id" }],
    [{ ...codex, label: " " }], [{ ...codex, enabled: "yes" }], [{ ...codex, auth_mode: "oauth_token" }],
  ].map(accounts => ({ ...file, accounts }))]) {
    assert.throws(() => decodeAccountSettings(Buffer.from(JSON.stringify(bad))), /valid Infinite AI Workflow/);
  }
  assert.throws(() => decodeAccountSettings(Buffer.from("{")), /valid Infinite AI Workflow/);
  assert.throws(() => decodeAccountSettings(Buffer.alloc(MAX_SETTINGS_BYTES + 1)), /valid Infinite AI Workflow/);
  assert.throws(() => encodeAccountSettings([]), /no accounts/);
});

test("merge is repeatable and retains local settings, labels, identities and order", () => {
  const incoming = [claude, { ...codex, label: "Other", enabled: false }, system];
  const first = mergeAccountSettings(policy, incoming);
  assert.equal(first.skipped, 1);
  assert.deepEqual(first.added, [claude, system]);
  assert.deepEqual(first.merged, { ...policy, accounts: [codex, claude, system], dismissed_system_accounts: ["claude_code"] });
  assert.deepEqual(mergeAccountSettings(first.merged, incoming).merged, first.merged);
  assert.deepEqual(policy.accounts, [codex]);
});

const dialogs = `
const calls = { data: undefined, choice: "Import", saved: [], messages: [], inputs: [], settings: {}, profiles: [] };
const output = { path: "output", with: () => ({ path: "staged" }) };
calls.state = { get: () => calls.profiles, update: async (_, value) => { calls.profiles = value; } };
module.exports = {
  calls, Uri: { file: v => v, joinPath: () => "output" },
  QuickPickItemKind: { Separator: -1 }, ConfigurationTarget: { Global: 1 },
  window: {
    showOpenDialog: async () => calls.cancel ? undefined : ["input"],
    showSaveDialog: async () => calls.cancel ? undefined : output,
    showInformationMessage: async (text, options) => { calls.messages.push([text, options]); return calls.choice; },
    showWarningMessage: async text => { calls.warning = text; },
  },
  workspace: { getConfiguration: () => ({
    inspect: key => ({ globalValue: calls.settings[key] }),
    update: async (key, value, target) => {
      if (target !== 1 || calls.readonly === key) throw Error();
      calls.settings[key] = value;
    },
  }), fs: {
    writeFile: async (_, data) => { calls.staged = data; },
    rename: async () => { calls.data = calls.staged; delete calls.staged; },
    delete: async () => { delete calls.staged; },
    readFile: async file => calls.corrupt ? Buffer.from("{}") : file.path === "staged" ? calls.staged : calls.data,
    stat: async () => ({ size: calls.data.length }),
  } },
};`;

async function setup() {
  const mod = await bundle("src/node/accountSettingsFiles.ts", dialogs);
  const calls = mod.vscodeCalls;
  const ask = async (dialog: import("../dialogs").DialogRequest) => {
    if (calls.cancel) return;
    if (dialog.kind === "unlock") return { kind: "unlock", password: calls.inputs.shift() };
    assert.equal(dialog.kind, "export");
    const selected = dialog.items.flatMap((item, index) =>
      (calls.select ? calls.select(item) : item.section === "Accounts") ? [index] : []).reverse();
    if (!calls.protect) return { kind: "export", selected, format: "json" };
    const password = calls.inputs.shift();
    if (password && password === calls.inputs.shift()) return { kind: "export", selected, format: "encrypted", password };
  };
  return {
    calls, importAccountSettings: (client: unknown) => mod.importAccountSettings(client, calls.state, ask),
    exportAccountSettings: (client: unknown) => mod.exportAccountSettings(client, calls.state, ask),
  };
}

test("native dialogs allow cancellation, preview and merging with edits from another window", async () => {
  const { importAccountSettings, exportAccountSettings, calls } = await setup();
  const client = {
    getLimitPolicy: async () => policy,
    setLimitPolicy: async (value: LimitPolicy) => { calls.saved.push(value); return value; },
  };
  calls.cancel = true;
  await exportAccountSettings(client);
  assert.equal(calls.data, undefined);
  assert.equal(await importAccountSettings(client), false);
  calls.cancel = false;
  calls.data = Buffer.from("keep previous");
  calls.corrupt = true;
  await assert.rejects(exportAccountSettings(client), /verify/);
  assert.equal(calls.data.toString(), "keep previous");
  assert.equal(calls.staged, undefined);
  await assert.rejects(importAccountSettings(client), /valid Infinite AI Workflow/);
  calls.corrupt = false;
  await exportAccountSettings(client);
  assert.deepEqual(decodeAccountSettings(calls.data), [codex]);
  assert.equal(await importAccountSettings(client), false);
  calls.data = encodeAccountSettings([system, claude, codex]);
  calls.choice = undefined;
  assert.equal(await importAccountSettings(client), false);
  assert.equal(calls.saved.length, 0);
  calls.choice = "Import";
  let reads = 0;
  client.getLimitPolicy = async () => ++reads === 1 ? policy : { ...policy, keep_awake: true };
  assert.equal(await importAccountSettings(client), "accounts");
  assert.deepEqual(calls.saved[0].accounts, [codex, system, claude]);
  assert.equal(calls.saved[0].keep_awake, true);
  reads = 0;
  client.getLimitPolicy = async () => ++reads === 1 ? policy : calls.saved[0];
  await assert.rejects(importAccountSettings(client), /changed during review/);
  assert.equal(calls.saved.length, 1);
});

const profile = {
  profile: "Work", enabled: false, strategy: "smart" as const, skip_questions: true, follow_up: false,
  skip_prompt: "Ask later", continue_prompt: "Continue", change_prompt: "Check again", until: null,
  change_after: 2, stop_after: 4, delay_secs: 5, max_runs: null, keep_awake: false, guard: true,
};

test("selection preserves pool order, omits unchecked settings and never requests chat history", async () => {
  const { calls, exportAccountSettings, importAccountSettings } = await setup();
  const client = {
    getLimitPolicy: async () => ({ ...policy, accounts: [system, codex, claude] }),
    setLimitPolicy: async (value: LimitPolicy) => { calls.saved.push(value); return value; },
  };
  calls.profiles = [{ ...profile, enabled: true, extra: "excluded" }, { ...profile, profile: "excluded" }];
  calls.settings = { defaultAgent: "codex", "codex.model": "sample", autoSwitchOnLimit: false, daemonPath: "excluded" };
  calls.select = (i: any) => i.section === "Accounts" && i.label !== codex.label || i.label === "Provider and model defaults" || i.label === "Work";
  await exportAccountSettings(client);
  assert.deepEqual(decodeBundle(calls.data), {
    accounts: [system, claude], preferences: { defaultAgent: "codex", "codex.model": "sample" }, profiles: [profile],
  });
  assert.doesNotMatch(calls.data.toString(), /excluded|chats|autoSwitchOnLimit|codex-work/);
  calls.settings = { defaultAgent: "claude_code" };
  calls.profiles = [];
  client.getLimitPolicy = async () => ({ ...policy, accounts: [codex] });
  calls.choice = undefined;
  assert.equal(await importAccountSettings(client), false);
  assert.deepEqual(calls.profiles, []);
  assert.equal(calls.settings.defaultAgent, "claude_code");
  assert.match(calls.messages.at(-1)[1].detail, /Default provider → Codex/);
  calls.choice = "Import";
  assert.equal(await importAccountSettings(client), "accounts");
  assert.deepEqual(calls.saved[0].accounts, [codex, system, claude]);
  assert.deepEqual(calls.profiles, [profile]);
  assert.deepEqual(calls.settings, { defaultAgent: "codex", "codex.model": "sample" });
  client.getLimitPolicy = async () => calls.saved[0];
  assert.equal(await importAccountSettings(client), false);
  assert.equal(calls.saved.length, 1);
});

test("settings-only transfers leave accounts alone and permit retry after a settings write failure", async () => {
  const { calls, exportAccountSettings, importAccountSettings } = await setup();
  const client = { getLimitPolicy: async () => policy };
  calls.select = () => false;
  await exportAccountSettings(client);
  assert.equal(calls.data, undefined);
  calls.select = (i: any) => i.label === "Resume after reset";
  calls.settings = { autoSwitchOnLimit: false, autoResumeOnLimitReset: true, switchBackOnRecovery: true };
  await exportAccountSettings(client);
  assert.deepEqual(decodeBundle(calls.data).accounts, []);
  assert.deepEqual(decodeBundle(calls.data).preferences, { autoResumeOnLimitReset: true });
  calls.readonly = "autoResumeOnLimitReset";
  calls.settings = {};
  assert.equal(await importAccountSettings(client), "settings");
  assert.match(calls.warning, /Resume after reset/);
  assert.deepEqual(calls.settings, {});
  delete calls.readonly;
  await importAccountSettings(client);
  assert.deepEqual(calls.settings, { autoResumeOnLimitReset: true });
});

test("permission rules survive profile export without granting access on import", () => {
  const permissions = { ...profile, enabled:true, skip_questions:false, approval_mode:"read_edit" as const };
  const saved = decodeBundle(encodeBundle({accounts:[],preferences:{},profiles:[permissions]}));
  assert.deepEqual(saved.profiles, [{...permissions,enabled:false}]);
  const malformed = JSON.parse(Buffer.from(encodeBundle(saved)).toString());
  malformed.profiles[0].approval_mode = "allow_everything";
  assert.throws(() => decodeBundle(Buffer.from(JSON.stringify(malformed))));
});

test("help settings and instructions round-trip without changing legacy profiles", () => {
  const choice = { ...profile, profile: "Manual", follow_up: true, on_blocked: "wait" as const, help_prompt: "Run other checks" };
  const bundle = { accounts: [], preferences: {}, profiles: [profile, choice] };
  assert.deepEqual(decodeBundle(encodeBundle(bundle)), bundle);
  for (const help_prompt of [" ", "x".repeat(16385), "<octoai-attachments>", "\0"]) {
    assert.throws(() => encodeBundle({ ...bundle, profiles: [{ ...choice, help_prompt }] }), /valid Infinite AI Workflow/);
  }
  assert.throws(() => decodeBundle(Buffer.from(JSON.stringify({
    format: "octoai-infinite.account-settings", version: 2, ...bundle, profiles: [{ ...choice, on_blocked: "other" }],
  }))), /valid Infinite AI Workflow/);
});

test("older exports retain accounts and active settings without obsolete rotation overrides", () => {
  const file = {
    format: "octoai-infinite.account-settings", version: 2, accounts: [codex], profiles: [],
    preferences: { autoSwitchOnLimit: false, switchBackOnRecovery: true, fallbackPriority: ["codex"], unknownLimitRetrySeconds: 30, autoResumeOnLimitReset: false },
  };
  const loaded = decodeBundle(Buffer.from(JSON.stringify(file)));
  assert.deepEqual(loaded.accounts, [codex]);
  assert.deepEqual(loaded.preferences, { autoResumeOnLimitReset: false });
});

test("unsupported settings, malformed Autopilot profiles and chat files cannot be imported", () => {
  const value = { accounts: [codex], profiles: [profile], preferences: {} };
  for (const preferences of [{ daemonPath: "x" }, { defaultPermission: "autonomous" }, { fallbackPriority: ["bad"] }, { defaultAgent: 4 }]) {
    assert.throws(() => encodeBundle({ ...value, preferences }), /valid Infinite AI Workflow/);
  }
  for (const profiles of [[profile, profile], [{ ...profile, skip_prompt: "" }], [{ ...profile, max_runs: -1 }]]) {
    assert.throws(() => encodeBundle({ ...value, profiles }), /valid Infinite AI Workflow/);
  }
  assert.throws(() => decodeBundle(Buffer.from('{"format":"octoai-infinite.chat","version":1}')), /valid Infinite AI Workflow/);
});

test("encrypted transfer requires a matching password and rejects modified bytes", async () => {
  const plain = encodeAccountSettings([codex]);
  const password = "тестовый пароль 123";
  const sealed = await encryptSettings(plain, password);
  assert.equal(isEncrypted(sealed), true);
  assert.equal(sealed.includes("codex-work"), false);
  assert.deepEqual(await decryptSettings(sealed, password), plain);
  await assert.rejects(decryptSettings(sealed, "wrong passphrase"), /Incorrect password/);
  sealed[sealed.length - 1] ^= 1;
  await assert.rejects(decryptSettings(sealed, password), /damaged/);
});

test("encrypted dialog flow supports cancelled password prompts and import on a new profile", async () => {
  const { calls, exportAccountSettings, importAccountSettings } = await setup();
  const client = {
    getLimitPolicy: async () => policy,
    setLimitPolicy: async (value: LimitPolicy) => { calls.saved.push(value); return value; },
  };
  calls.protect = true;
  calls.inputs = ["password one", undefined];
  await exportAccountSettings(client);
  assert.equal(calls.data, undefined);
  calls.inputs = ["password one", "password one"];
  await exportAccountSettings(client);
  assert.ok(isEncrypted(calls.data));
  client.getLimitPolicy = async () => ({ ...policy, accounts: [] });
  assert.equal(await importAccountSettings(client), false);
  calls.inputs = ["password one"];
  assert.equal(await importAccountSettings(client), "accounts");
  assert.deepEqual(calls.saved[0].accounts, [codex]);
});

test("groups round-trip without sessions, conflicts preserve existing membership", () => {
  const group = { id: "group-123", name: "Site", accounts: [claude.id, codex.id], reserve: "free" as const, lend: false };
  const bundle = { accounts: [codex, claude], preferences: {}, profiles: [], account_groups: [group] };
  assert.deepEqual(decodeBundle(encodeBundle(bundle)), bundle);
  assert.throws(() => encodeBundle({ ...bundle, accounts: [codex] }));
  assert.throws(() => encodeBundle({ ...bundle, account_groups: [group, { ...group, name: "Other", id: "another1" }] }));
  const plan = mergeAccountSettings(policy, bundle.accounts, [group]);
  assert.deepEqual(plan.merged.account_groups, [group]);
  assert.deepEqual(mergeAccountSettings(plan.merged, bundle.accounts, [group]).addedGroups, []);
});

test("exporting provider preferences alone omits both empty and populated groups", async () => {
  const { calls, exportAccountSettings } = await setup();
  calls.settings = { defaultAgent: "codex" };
  calls.select = (i: { label: string }) => i.label === "Provider and model defaults";
  const empty = { id: "group-123", name: "Private", accounts: [], reserve: "none", lend: false };
  await exportAccountSettings({ getLimitPolicy: async () => ({ ...policy,
    account_groups: [empty, { ...empty, id: "group-456", name: "Team", accounts: [codex.id] }] }) });
  assert.deepEqual(decodeBundle(calls.data), { accounts: [], profiles: [], preferences: { defaultAgent: "codex" } });
  assert.doesNotMatch(calls.data.toString(), /Private|Team/);
});

test("moving an account retains the saved order and leaves the original groups available for undo", () => {
  const a = { id: "group-123", name: "A", accounts: ["Z", "C", "A"], reserve: "none" as const, lend: false };
  const b = { ...a, id: "group-456", name: "B", accounts: ["D", "B"] };
  const before = [a, b];
  const moved = moveGroupAccount(before, "C", b.id);
  assert.deepEqual(moved.map(g => g.accounts), [["Z", "A"], ["D", "B", "C"]]);
  assert.deepEqual(moveGroupAccount(moved, "C", b.id), moved);
  assert.equal(moveGroupAccount(moved, "C", "missing"), moved);
  assert.deepEqual(moveGroupAccount(moved, "C")[1].accounts, ["D", "B"]);
  assert.deepEqual(before.map(g => g.accounts), [["Z", "C", "A"], ["D", "B"]]);
  assert.deepEqual(moveGroupAccount([{ ...a, accounts: ["C"] }], "C"), [{ ...a, accounts: [] }]);
});

test("confirming a deletion rebases pending edits and never saves a new draft", () => {
  const a = { id: "group-123", name: "A", accounts: [], reserve: "none" as const, lend: false };
  const b = { ...a, id: "group-456", name: "B" };
  const draft = { ...a, allow_multiple: true };
  const rebased = { before: [a], after: [draft] };
  assert.deepEqual(removeGroup([a, b], [draft, b], b.id), { persist: true, saved: [a], edit: rebased });
  assert.deepEqual(removeGroup([a], [draft, b], b.id), { persist: false, saved: [a], edit: rebased });
  assert.equal(removeGroup([a], [a, b], b.id).edit, undefined);
});

test("queue submissions preserve the active route and explicit account", () => {
  const active = { account_route: "team@codex", pinned_account_id: "A" };
  assert.equal(changesQueueTarget(active, "other", null), true);
  assert.equal(changesQueueTarget(active, "team@codex", "B"), true);
  assert.equal(changesQueueTarget(active, "team@codex", "A"), false);
  assert.equal(changesQueueTarget(active, undefined), false);
  assert.equal(changesQueueTarget(active, ""), true);
});

test("ordinary mode overrides stored restrictions without changing older groups", () => {
  const g = { id: "group-123", name: "A", accounts: [], reserve: "none" as const, lend: false };
  assert.equal(groupRules(g).multiple, false);
  assert.equal(groupRules({ ...g, allow_parallel: true }).multiple, true);
  const serial = { ...g, allow_multiple: true, allow_parallel: false };
  assert.deepEqual(groupRules({ ...serial, advanced: false }),
    { advanced: false, multiple: true, parallel: true, lend: true, priority: false });
  assert.deepEqual(groupRules({ ...serial, advanced: true }),
    { advanced: true, multiple: true, parallel: false, lend: false, priority: false });
  assert.equal(groupRules({ ...g, allow_parallel: true, allow_multiple: false }).parallel, false);
});

test("empty groups, independent strategies and both reserve selections survive a settings transfer", () => {
  const bundle = {
    accounts: [codex, claude], preferences: {}, profiles: [], ungrouped_strategy: "off" as const,
    account_groups: [
      { id: "group-123", name: "Site", accounts: [], strategy: "in_order" as const,
        reserve: "other" as const, reserve_account_id: codex.id, reserve_group_id: "group-456", lend: false, own_first: false, allow_parallel: true },
      { id: "group-456", name: "Design", accounts: [claude.id], strategy: "weekly_balance" as const,
        reserve: "none" as const, lend: true, advanced: false, allow_multiple: true, allow_parallel: false },
    ],
  };
  assert.deepEqual(decodeBundle(encodeBundle(bundle)), bundle);
});
