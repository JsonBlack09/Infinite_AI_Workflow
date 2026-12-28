export type ModelApi = "openai" | "anthropic" | "responses";
export type BrowserProvider = "openrouter" | "huggingface";
export const codingProviders = {
  google: { name: "Google Antigravity", command: "agy", install: "https://antigravity.google/docs/ide/extensions/acp/" },
  mistral: { name: "Mistral Vibe", command: "vibe-acp", install: "https://docs.mistral.ai/getting-started/quickstarts/vibe-code/install-cli" },
  kimi: { name: "Kimi Code", command: "kimi", install: "https://www.kimi.com/code/docs/en/kimi-code-cli/guides/ides.html" },
} as const;
export type CodingProvider = keyof typeof codingProviders;
export interface AgentPrompt {
  id: string;
  title: string;
  details?: string;
  options?: { optionId: string; name: string; kind: string }[];
  fields?: { id: string; label: string; choices?: string[]; required: boolean; type: string }[];
}

export interface ModelConnection {
  id: string;
  name: string;
  model: string;
  endpoint: string;
  protocol: ModelApi | "vscode";
  location: "cloud" | "local";
  oauth?: BrowserProvider;
}

export interface ApiAccess {
  rotation: boolean;
  files: boolean;
  commands: boolean;
}

// A saved text connection can also serve agent chats after explicit opt-in.
// Its original ID stays valid for all existing text threads.
export const linkedAccountId = (id: string) => "linked-" + id;

export interface ApiSettings {
  contextWindow?: number;
  name: string;
  model: string;
  endpoint: string;
  protocol: ModelApi;
  key: string;
}

export type ModelAction =
  | { type: "browserSignIn"; provider: BrowserProvider; clientId?: string; attempt: string }
  | { type: "cancelSignIn"; attempt: string }
  | { type: "saveBrowserModel"; loginId: string; model: string; replace?: string }
  | { type: "codingStatus" }
  | { type: "codingLogin" | "codingChat"; provider: CodingProvider }
  | { type: "agentAnswer"; threadId: string; promptId: string; option?: string; answers?: Record<string,string> }
  | { type: "detectTextModels" }
  | { type: "providerModels"; settings: ApiSettings }
  | { type: "vscodeModels" }
  | { type: "listClaudeCloud" }
  | { type: "readClaudeCloud"; threadId: string }
  | { type: "addModelConnection"; settings: ApiSettings }
  | { type: "removeModelConnection"; id: string }
  | { type: "replaceModelKey"; id: string; key: string }
  | { type: "newModelChat"; id: string }
  | { type: "sendModelChat"; threadId: string; text: string };

export const modelActions: ReadonlySet<string> = new Set([
  "browserSignIn", "cancelSignIn", "saveBrowserModel", "codingStatus", "codingLogin", "codingChat", "agentAnswer", "detectTextModels",
  "providerModels", "vscodeModels", "addModelConnection", "removeModelConnection",
  "replaceModelKey", "newModelChat", "sendModelChat", "listClaudeCloud", "readClaudeCloud",
]);

export interface ChatModelInfo {
  statistics?: import("./chatStatistics").ChatStatistics;
  coding?: CodingProvider;
  cwd?: string;
  prompts?: AgentPrompt[];
  activity?: string;
  disconnected?: boolean;
  cloudSession?: boolean;
  loading?: boolean;
  name: string;
  connection: string;
  location: ModelConnection["location"];
  error?: string;
}
