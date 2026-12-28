import { validMode, type GroupMode, accountGroups, type AccountGroup } from "../accountGroups";
import { isAccountProvider } from "../accountProviders";
import { t } from "../i18n";
import type { AutopilotConfig, LimitPolicy, ProviderAccount } from "./types";

const FORMAT = "octoai-infinite.account-settings";
export const MAX_SETTINGS_BYTES = 1024 * 1024;
export const MAX_BUNDLE_BYTES = 8 * MAX_SETTINGS_BYTES;
const invalidFile = () => new Error(t("Choose a valid Infinite AI Workflow settings export."));

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

// Keep the portable format independent of runtime status and any future fields.
function accountsFrom(value: unknown, allowEmpty = false): ProviderAccount[] {
  if (!Array.isArray(value) || (!allowEmpty && !value.length)) throw invalidFile();
  const ids = new Set<string>();
  return value.map(item => {
    if (!isObject(item)) throw invalidFile();
    const { id, label, agent, enabled, use_credits, auth_mode } = item;
    if (typeof id !== "string" || !/^[A-Za-z0-9_-]{8,128}$/.test(id) || ids.has(id.toLowerCase())
      || typeof label !== "string" || !label.trim() || Array.from(label).length > 80 || /[\x00-\x1f\x7f]/.test(label)
      || !isAccountProvider(agent)
      || typeof enabled !== "boolean" || typeof use_credits !== "boolean"
      || (agent !== "codex" && use_credits)
      || (auth_mode !== "api_key" && auth_mode !== "isolated_cli" && auth_mode !== "system" && !(agent === "claude_code" && auth_mode === "oauth_token"))
      || (agent === "model_api") !== (auth_mode === "api_key")
      || (auth_mode === "system" ? id !== `system-${agent}` : /^system-/i.test(id))) {
      throw invalidFile();
    }
    ids.add(id.toLowerCase());
    return { id, label: label.trim(), agent, enabled, use_credits, auth_mode };
  });
}

export function encodeAccountSettings(accounts: ProviderAccount[]): Uint8Array {
  if (!accounts.length) throw new Error(t("There are no accounts to export."));
  const settings = { format: FORMAT, version: 1, accounts: accountsFrom(accounts) };
  const data = Buffer.from(JSON.stringify(settings, null, 2) + "\n");
  if (data.length > MAX_SETTINGS_BYTES) throw new Error(t("Account settings exceed the 1 MB export limit."));
  return data;
}

export function decodeAccountSettings(data: Uint8Array): ProviderAccount[] {
  const file = parseSettings(data, MAX_SETTINGS_BYTES);
  if (file.version !== 1) throw invalidFile();
  return accountsFrom(file.accounts);
}

function parseSettings(data: Uint8Array, limit: number) {
  if (data.byteLength > limit) throw invalidFile();
  let file: unknown;
  try {
    file = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(data));
  } catch {
    throw invalidFile();
  }
  if (!isObject(file) || file.format !== FORMAT) throw invalidFile();
  return file;
}

// Keep machine paths, service URLs, execution permissions and workspace
// overrides out of the portable user preferences.
const text = (v: unknown) => typeof v === "string" && v.length <= 512 && !/[\x00-\x1f\x7f]/.test(v);
const flag = (v: unknown): v is boolean => typeof v === "boolean";
const integer = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;

export const preferenceGroups = [
  {
    label: "Provider and model defaults",
    description: "Default agent, models and reasoning effort",
    fields: {
      defaultAgent: isAccountProvider, defaultModel: text, defaultReasoning: text,
      "codex.model": text, "codex.reasoning": text, "claude.model": text, "claude.reasoning": text,
    },
  },
  {
    label: "Resume after reset",
    description: undefined,
    fields: {
      resumeWithEarliestAgent: flag, autoResumeOnLimitReset: flag,
    },
  },
] as const;

const validators = new Map(preferenceGroups.flatMap(group => Object.entries(group.fields)));

export interface SettingsBundle {
  account_groups?: AccountGroup[];
  ungrouped_strategy?: GroupMode;
  accounts: ProviderAccount[];
  preferences: Record<string, unknown>;
  profiles: AutopilotConfig[];
}

function profilesFrom(value: unknown): AutopilotConfig[] {
  if (!Array.isArray(value) || value.length > 20) throw invalidFile();
  const names = new Set<string>();
  return value.map(p => {
    if (!isObject(p)) throw invalidFile();
    const { profile, strategy, skip_prompt, continue_prompt, change_prompt, help_prompt, on_blocked, until } = p;
    if (typeof profile !== "string" || !profile.trim() || profile.length > 60 || !text(profile)
      || names.has(profile) || ["Questions only", "Autonomous", "Night"].includes(profile)
      || (strategy !== "smart" && strategy !== "until_done" && strategy !== "always")
      || (on_blocked !== undefined && on_blocked !== "continue" && on_blocked !== "wait")
      || (help_prompt !== undefined && typeof help_prompt !== "string")
      || typeof skip_prompt !== "string" || typeof continue_prompt !== "string" || typeof change_prompt !== "string"
      || (until !== null && (typeof until !== "string" || !Number.isFinite(Date.parse(until))))
      || !flag(p.skip_questions) || !flag(p.follow_up) || !flag(p.keep_awake) || !flag(p.guard)
      || (p.approval_mode !== undefined && !["ask","read","edit","read_edit","deny"].some(v => v === p.approval_mode))
      || !(p.skip_questions || p.follow_up || (p.approval_mode && p.approval_mode !== "ask"))
      || [skip_prompt, continue_prompt, change_prompt, help_prompt].some(s => s !== undefined &&
        (!s.trim() || Buffer.byteLength(s) > 16384 || s.includes("\0") || s.includes("<octoai-attachments>")))
      || !integer(p.delay_secs, 0, 86400) || !integer(p.change_after, 1, 0xffffffff)
      || !integer(p.stop_after, 1, 0xffffffff) || (p.max_runs !== null && !integer(p.max_runs, 1, 0xffffffff))
      || (p.guard && p.change_after >= p.stop_after) || JSON.stringify(p).length > 68000) throw invalidFile();
    names.add(profile);
    return {
      enabled: false, profile, strategy, skip_prompt, continue_prompt, change_prompt, until,
      ...(on_blocked !== undefined && { on_blocked }),
      ...(p.approval_mode !== undefined && { approval_mode: p.approval_mode as AutopilotConfig["approval_mode"] }),
      ...(help_prompt !== undefined && { help_prompt }),
      skip_questions: p.skip_questions, follow_up: p.follow_up,
      keep_awake: p.keep_awake, guard: p.guard, delay_secs: p.delay_secs,
      change_after: p.change_after, stop_after: p.stop_after, max_runs: p.max_runs,
    };
  });
}

function validateBundle(file: Record<string, unknown>): SettingsBundle {
  const accounts = accountsFrom(file.accounts, true);
  const profiles = profilesFrom(file.profiles);
  if (!isObject(file.preferences)) throw invalidFile();
  const preferences: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(file.preferences)) {
    if (!validators.get(key)?.(value)) throw invalidFile();
    preferences[key] = value;
  }
  if (!accounts.length && !profiles.length && !Object.keys(preferences).length) throw invalidFile();
  const groups = accountGroups(file.account_groups ?? [], accounts);
  if (file.ungrouped_strategy !== undefined && !validMode(file.ungrouped_strategy)) throw invalidFile();
  return { accounts, preferences, profiles, ...(file.ungrouped_strategy && { ungrouped_strategy: file.ungrouped_strategy }), ...(groups.length && { account_groups: groups }) };
}

export function encodeBundle(bundle: SettingsBundle): Uint8Array {
  const selected = validateBundle({ ...bundle });
  if (!selected.ungrouped_strategy && !selected.account_groups?.length && !selected.profiles.length && !Object.keys(selected.preferences).length) return encodeAccountSettings(selected.accounts);
  const data = Buffer.from(JSON.stringify({ format: FORMAT, version: 2, ...selected }, null, 2) + "\n");
  if (data.byteLength > MAX_BUNDLE_BYTES) throw new Error(t("Settings exceed the 8 MB export limit."));
  return data;
}

export function decodeBundle(data: Uint8Array): SettingsBundle {
  const file = parseSettings(data, MAX_BUNDLE_BYTES);
  if (file.version === 1 && data.byteLength <= MAX_SETTINGS_BYTES) {
    return { accounts: accountsFrom(file.accounts), preferences: {}, profiles: [] };
  }
  if (file.version !== 2) throw invalidFile();
  // Older version 2 backups contain retired rotation controls. Keep the remaining choices.
  if (isObject(file.preferences)) {
    delete file.preferences.autoSwitchOnLimit;
    delete file.preferences.switchBackOnRecovery;
    delete file.preferences.unknownLimitRetrySeconds;
    delete file.preferences.fallbackPriority;
  }
  const bundle = validateBundle(file);
  // Version 2 files from 0.9.2 can contain both the shared defaults and per-provider overrides.
  const prefs = bundle.preferences;
  for (const [legacy, keys] of Object.entries({
    defaultModel: ["codex.model", "claude.model"],
    defaultReasoning: ["codex.reasoning", "claude.reasoning"],
    resumeWithEarliestAgent: ["autoResumeOnLimitReset"],
  })) {
    if (!(legacy in prefs)) continue;
    for (const key of keys) {
      if (!(key in prefs) || prefs[key] === "") prefs[key] = prefs[legacy];
    }
    delete prefs[legacy];
  }
  return bundle;
}

/** Compatibility fields required by the daemon, including for chats created before per-chat rotation. */
export function rotationDefaults(accounts: readonly ProviderAccount[]) {
  const priority = accounts.filter(account => account.enabled).map(account => account.agent);
  return {
    switch_back: false,
    unknown_reset_retry_secs: 600,
    agent_priority: [...new Set([...priority, "claude_code" as const, "codex" as const])],
  };
}

/** Local identities and their order take precedence, even on another import. */
export function mergeAccountSettings(policy: LimitPolicy, incoming: ProviderAccount[], groups: AccountGroup[] = []) {
  const current = policy.accounts ?? [];
  const ids = new Set(current.map(account => account.id.toLowerCase()));
  const system = new Set(current.filter(a => a.auth_mode === "system").map(a => a.agent));
  const added = incoming.filter(a => !ids.has(a.id.toLowerCase()) && !(a.auth_mode === "system" && system.has(a.agent)));
  const merged = { ...policy, accounts: [...current, ...added] };
  if (policy.dismissed_system_accounts) {
    merged.dismissed_system_accounts = policy.dismissed_system_accounts.filter(agent =>
      !added.some(a => a.agent === agent && a.auth_mode === "system"));
  }
  const local = policy.account_groups ?? [];
  const addedGroups = groups.filter(g => !local.some(other => other.id === g.id ||
    other.name.toLowerCase() === g.name.toLowerCase() || other.accounts.some(id => g.accounts.includes(id)))
    && g.accounts.every(id => merged.accounts.some(a => a.id === id && a.agent === incoming.find(i => i.id === id)?.agent)));
  if (addedGroups.length) merged.account_groups = accountGroups([...local, ...addedGroups], merged.accounts);
  return { merged, addedGroups, added, skipped: incoming.length - added.length };
}
