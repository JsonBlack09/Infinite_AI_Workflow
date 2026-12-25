/** Profile kinds accepted by both editors. API providers are selected by URL per account. */
export const accountProviders = {
  codex: { name: "Codex", cli: true },
  claude_code: { name: "Claude Code", cli: true },
  model_api: { name: "Model API", cli: false },
} as const;

export type AgentKind = keyof typeof accountProviders;
export const providerKinds = Object.keys(accountProviders) as AgentKind[];
export function isAccountProvider(value: unknown): value is AgentKind {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(accountProviders, value);
}
