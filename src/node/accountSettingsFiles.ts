import { groupLabel, groupRules } from "../accountGroups";
import type { AskDialog, ExportChoice } from "../dialogs";
import { t } from "../i18n";
import { preferences } from "./preferences";
import { homedir } from "node:os";
import { isDeepStrictEqual } from "node:util";
import * as vscode from "vscode";
import { decodeBundle, encodeBundle, mergeAccountSettings, preferenceGroups, rotationDefaults, type SettingsBundle } from "./accountSettings";
import { writeVerifiedExport } from "./exportFile";
import type { DaemonApi } from "./protocol";
import { decryptSettings, encryptSettings, isEncrypted, MAX_FILE_BYTES } from "./settingsEncryption";
import type { AutopilotConfig, ProviderAccount } from "./types";

type AccountClient = Pick<DaemonApi, "getLimitPolicy" | "setLimitPolicy">;
const profilesKey = "multiagent.autopilotProfiles";
const preferenceNames: Record<string, string> = {
  defaultAgent: "Default provider",
  "claude.model": "Default Claude model", "codex.model": "Default Codex model",
  "claude.reasoning": "Claude reasoning", "codex.reasoning": "Codex reasoning",
  autoResumeOnLimitReset: "Resume after reset",
};

function showValue(value: unknown): string {
  if (Array.isArray(value)) return value.map(showValue).join(" → ");
  if (typeof value === "boolean") return t(value ? "Enabled" : "Disabled");
  if (value === "codex") return "Codex";
  if (value === "claude_code") return "Claude Code";
  return value === "" ? t("Default") : String(value);
}

type Choice = ExportChoice & {
  account?: ProviderAccount;
  group?: typeof preferenceGroups[number];
  profile?: AutopilotConfig;
};

function userValue(config: ReturnType<typeof preferences>, key: string) {
  const inspected = config.inspect(key);
  return inspected?.globalValue ?? inspected?.defaultValue;
}

export async function exportAccountSettings(client: AccountClient, state: vscode.Memento, ask: AskDialog): Promise<void> {
  const { accounts = [], account_groups = [], ungrouped_strategy } = await client.getLimitPolicy();
  const profiles = state.get<AutopilotConfig[]>(profilesKey, []);
  const items: Choice[] = [];
  for (const account of accounts) {
    const provider = account.agent === "model_api" ? "Model API" : account.agent === "codex" ? "Codex" : "Claude Code";
    items.push({
      section: "Accounts", label: account.label, custom: true, account,
      description: [provider, account.auth_mode === "system" && t("System"), !account.enabled && t("Disabled"), account.use_credits && t("Uses credits")].filter(Boolean).join(", "),
    });
  }
  for (const group of preferenceGroups) items.push({ section: "User settings", label: group.label, description: group.description, group });
  for (const profile of profiles) items.push({ section: "Autopilot profiles", label: profile.profile, custom: true, profile });
  const result = await ask({ kind: "export", items: items.map(({ section, label, description, custom }) => ({ section, label, description, custom })) });
  if (result?.kind !== "export" || !Array.isArray(result.selected) || !result.selected.length) return;
  if (result.format !== "encrypted" && result.format !== "json") throw new Error(t("Select a file format."));
  const password = result.format === "encrypted" ? result.password : undefined;
  if (result.format === "encrypted" && (typeof password !== "string" || password.trim().length < 10)) throw new Error(t("Use at least 10 characters."));
  const config = preferences();
  const bundle: SettingsBundle = { accounts: [], profiles: [], preferences: {} };
  const selected = new Set(result.selected);
  items.forEach((item, index) => {
    if (!selected.has(index)) return;
    if (item.account) bundle.accounts.push(item.account);
    if (item.profile) bundle.profiles.push(item.profile);
    if (item.group) for (const key of Object.keys(item.group.fields)) {
      if (["defaultModel", "defaultReasoning", "resumeWithEarliestAgent"].includes(key)) continue;
      const value = userValue(config, key);
      if (value !== undefined) bundle.preferences[key] = value;
    }
  });
  if (bundle.accounts.length && ungrouped_strategy) bundle.ungrouped_strategy = ungrouped_strategy;
  bundle.account_groups = account_groups.filter(g => g.accounts.length > 0 && g.accounts.every(id => bundle.accounts.some(a => a.id === id)));
  const data = encodeBundle(bundle);
  const date = new Date().toISOString().slice(0, 19).replaceAll(":", "-");
  const file = await vscode.window.showSaveDialog({
    title: t("Export selected accounts and settings"),
    defaultUri: vscode.Uri.joinPath(vscode.Uri.file(homedir()), `Infinite-AI-Workflow-settings-${date}.${password ? "octoai" : "json"}`),
    saveLabel: t("Export"), filters: password ? { [t("Infinite AI Workflow encrypted settings")]: ["octoai"] } : { [t("JSON settings")]: ["json"] },
  });
  if (!file) return;
  await writeVerifiedExport(file, password ? await encryptSettings(data, password) : data);
  void vscode.window.showInformationMessage(
    t("Exported and verified {0} accounts, {1} settings and {2} Autopilot profiles. Sign-ins and chats excluded.", bundle.accounts.length, Object.keys(bundle.preferences).length, bundle.profiles.length),
  );
}

function preferenceChanges(incoming: SettingsBundle) {
  const config = preferences();
  return Object.entries(incoming.preferences).flatMap(([key, value]) => {
    const current = userValue(config, key);
    return isDeepStrictEqual(current, value) ? [] : [{ key, current, value }];
  });
}

export async function importAccountSettings(client: AccountClient, state: vscode.Memento, ask: AskDialog): Promise<false | "settings" | "accounts"> {
  const [file] = await vscode.window.showOpenDialog({
    title: t("Import accounts and settings"), openLabel: t("Review Import"),
    canSelectFiles: true, canSelectFolders: false, canSelectMany: false,
    filters: { [t("Infinite AI Workflow settings")]: ["octoai", "json"] },
  }) ?? [];
  if (!file) return false;
  if ((await vscode.workspace.fs.stat(file)).size > MAX_FILE_BYTES) throw new Error(t("Choose a settings file of 8 MB or less."));
  let data = await vscode.workspace.fs.readFile(file);
  if (isEncrypted(data)) {
    const result = await ask({ kind: "unlock" });
    if (result?.kind !== "unlock" || !result.password) return false;
    data = await decryptSettings(data, result.password);
  }
  const incoming = decodeBundle(data);
  const { added, skipped, addedGroups } = mergeAccountSettings(await client.getLimitPolicy(), incoming.accounts, incoming.account_groups);
  const profiles = state.get<AutopilotConfig[]>(profilesKey, []);
  const extra = incoming.profiles.filter(p => !profiles.some(local => local.profile === p.profile));
  if (profiles.length + extra.length > 20) throw new Error(t("Import would exceed 20 workspace Autopilot profiles. Nothing changed."));
  const changes = preferenceChanges(incoming);
  if (!added.length && !addedGroups.length && !extra.length && !changes.length) {
    void vscode.window.showInformationMessage(t("These items are already present. No settings changed."));
    return false;
  }
  const credits = added.filter(a => a.use_credits).length;
  const detail = [
    addedGroups.length ? [groupLabel("groups"), ...addedGroups.map(g => [g.name, groupLabel(g.reserve), groupRules(g).lend && groupLabel("lend")].filter(Boolean).join(", "))].join("\n") : "",
    added.length ? t("New accounts in order\n{0}", added.map(a => a.label).join("\n")) : "",
    skipped ? t("Keeping {0} existing accounts and their order.", skipped) : "",
    credits ? t("Reset credits are enabled for {0} imported Codex accounts.", credits) : "",
    changes.length ? t("User settings to update\n{0}", changes.map(c => t(preferenceNames[c.key]) + " → " + showValue(c.value)).join("\n")) : "",
    extra.length ? t("New Autopilot profiles (off)\n{0}", extra.map(p => p.profile).join("\n")) : "",
    added.length ? t("Sign in to new profiles on this device from Manage Accounts.") : "",
  ].filter(Boolean).join("\n\n");
  const accept = t("Import");
  const choice = await vscode.window.showInformationMessage(
    t("Import the selected Infinite AI Workflow settings?"), { modal: true, detail }, accept,
  );
  if (choice !== accept) return false;

  const plan = mergeAccountSettings(await client.getLimitPolicy(), incoming.accounts, incoming.account_groups);
  if (!isDeepStrictEqual(addedGroups, plan.addedGroups) || !isDeepStrictEqual(added, plan.added) || !isDeepStrictEqual(changes, preferenceChanges(incoming))
    || (extra.length && !isDeepStrictEqual(profiles, state.get(profilesKey, [])))) {
    throw new Error(t("Settings changed during review. Please import again."));
  }
  if (added.length || addedGroups.length) {
    if (added.length && incoming.ungrouped_strategy) plan.merged.ungrouped_strategy ??= incoming.ungrouped_strategy;
    const saved = await client.setLimitPolicy({ ...plan.merged, ...rotationDefaults(plan.merged.accounts) });
    if (!isDeepStrictEqual(saved.accounts, plan.merged.accounts) || !isDeepStrictEqual(saved.account_groups ?? [], plan.merged.account_groups ?? [])) {
      throw new Error(t("The saved account list differs from the preview. Check Manage Accounts."));
    }
  }
  // These stores are separate. Report partial failures and allow a safe retry.
  const failed: string[] = [];
  if (extra.length) {
    try { await state.update(profilesKey, [...profiles, ...extra]); } catch { failed.push(t("Autopilot profiles")); }
  }
  for (const { key, value, current } of changes) {
    try {
      const config = preferences();
      if (!isDeepStrictEqual(userValue(config, key), current)) throw new Error();
      await config.update(key, value, vscode.ConfigurationTarget.Global);
    } catch { failed.push(t(preferenceNames[key])); }
  }
  if (failed.length) {
    void vscode.window.showWarningMessage(t("Import incomplete. Retry to apply the remaining settings. Failed items include {0}.", failed.join(", ")));
  } else {
    void vscode.window.showInformationMessage(t("Imported {0} accounts, {1} user settings and {2} Autopilot profiles.", added.length, changes.length, extra.length));
  }
  return added.length || addedGroups.length ? "accounts" : "settings";
}
