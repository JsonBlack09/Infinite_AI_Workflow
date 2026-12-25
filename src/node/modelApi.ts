import { t } from "../i18n";
import { reportedTokens, type TokenUsage } from "../chatStatistics";
import type { ApiSettings, ModelConnection } from "../modelChat";

export const CONNECTION = "octoai.modelConnection.";
export const SECRET = "octoai.providerKey.";

export type ChatLine = { role: "user" | "assistant"; content: string };

export function validateEndpoint(raw: string) {
  let url: URL;
  try { url = new URL(raw.trim()); }
  catch { throw new Error(t("Enter a valid API base URL.")); }
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  if ((url.protocol !== "https:" && !(local && url.protocol === "http:")) ||
      url.username || url.password || url.search || url.hash || /[?#]/.test(raw)) {
    throw new Error(t("Use HTTPS without credentials or query parameters. HTTP is allowed on localhost."));
  }
  return { endpoint: url.href.replace(/\/+$/, ""), location: local ? "local" as const : "cloud" as const };
}

export function apiConnection(settings: ApiSettings, id: string): ModelConnection {
  const name = settings.name?.trim();
  const model = settings.model?.trim();
  const protocol = settings.protocol;
  if (!name || name.length > 100 || !model || model.length > 300 || !["openai","anthropic","responses"].includes(protocol)) {
    throw new Error(t("Check the provider name, protocol and model ID."));
  }
  return { id, name, model, protocol, ...validateEndpoint(settings.endpoint) };
}

async function callApi(connection: ModelConnection, key: string, route: string, signal: AbortSignal, body?: unknown) {
  const { endpoint } = validateEndpoint(connection.endpoint);
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (connection.protocol === "anthropic") {
    headers["anthropic-version"] = "2023-06-01";
    if (key) headers["x-api-key"] = key;
  } else if (key) headers.Authorization = "Bearer " + key;
  let res: Response;
  try {
    res = await fetch(endpoint + route, {
      method: body ? "POST" : "GET", headers, body: body ? JSON.stringify(body) : undefined,
      signal, redirect: "error", credentials: "omit",
    });
  } catch {
    throw new Error(t("Could not reach the provider. Check the URL and connection."));
  }
  // Response bodies and transport errors may contain private request data.
  if (!res.ok) {
    await res.body?.cancel().catch(() => {});
    if (res.status === 401 || res.status === 403) throw new Error(connection.oauth ? t("Sign in again") : t("The provider denied access. Check the API key and model access."));
    if (res.status === 429) throw new Error(t("Provider limit reached. Try again later."));
    throw new Error(t("Provider returned HTTP {0}. Check the model ID, API URL and protocol.", res.status));
  }
  try {
    const reader = res.body!.getReader();
    let size = 0;
    const chunks: Buffer[] = [];
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > 16 * 1024 * 1024) { await reader.cancel(); throw new Error(); }
      chunks.push(Buffer.from(part.value));
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch { throw new Error(t("The provider returned an invalid response.")); }
}

export async function listModels(settings: ApiSettings, timeout = 20000, cancel?: AbortSignal) {
  const connection = apiConnection({ ...settings, model: "list" }, "");
  const timer = AbortSignal.timeout(timeout);
  const result = await callApi(connection, settings.key.trim(), "/models", cancel ? AbortSignal.any([timer, cancel]) : timer);
  const models = new Set<string>();
  for (const item of Array.isArray(result?.data) ? result.data : []) {
    if (typeof item?.id === "string" && item.id.trim() && item.id.length <= 300) models.add(item.id.trim());
  }
  if (!models.size) throw new Error(t("No models listed. Enter the model ID manually."));
  return [...models].sort();
}

export async function complete(connection: ModelConnection, key: string, messages: ChatLine[], signal: AbortSignal,
  onUsage?: (counts: TokenUsage) => void) {
  const { model, protocol } = connection;
  const [route, body] = protocol === "anthropic"
    ? ["/messages", { model, messages, max_tokens: 4096 }]
    : protocol === "responses"
      ? ["/responses", { model, input: messages, store: false }]
      : ["/chat/completions", { model, messages }];
  const result = await callApi(connection, key, route, signal, body);
  const parts = protocol === "anthropic" ? result?.content
    : protocol === "responses" ? (Array.isArray(result?.output) ? result.output.flatMap((item: any) => item?.type === "message" ? item.content : []) : [])
    : result?.choices?.[0]?.message?.content;
  const text = Array.isArray(parts) ? parts.flatMap(part =>
    (part?.type === "text" || part?.type === "output_text") && typeof part.text === "string" ? [part.text] : []).join("") : parts;
  if (typeof text !== "string" || !text.trim()) throw new Error(t("The provider returned no text. Check the model and protocol."));
  const usage = result?.usage;
  const counts = protocol === "openai" ? reportedTokens(usage?.prompt_tokens, usage?.completion_tokens)
    : reportedTokens(usage?.input_tokens, usage?.output_tokens);
  if (counts) {
    if (protocol === "anthropic") {
      for (const cached of [usage.cache_read_input_tokens, usage.cache_creation_input_tokens]) {
        if (Number.isSafeInteger(cached) && cached > 0) counts.input += cached;
      }
    }
    onUsage?.(counts);
  }
  return text;
}
