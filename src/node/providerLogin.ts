import { createHash, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { t } from "../i18n";
import type { BrowserProvider } from "../modelChat";

export const browserHosts = {
  openrouter: { name: "OpenRouter", endpoint: "https://openrouter.ai/api/v1" },
  huggingface: { name: "Hugging Face", endpoint: "https://router.huggingface.co/v1" },
} as const;
export type Credential = { key: string; refresh?: string; expires?: number; clientId?: string };
const random = () => randomBytes(32).toString("base64url");
const callback = "http://127.0.0.1/callback";

async function post(url: string, data: Record<string, unknown>, json: boolean, signal: AbortSignal) {
  const response = await fetch(url, {
    method: "POST", redirect: "error", credentials: "omit", signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
    headers: { "Content-Type": json ? "application/json" : "application/x-www-form-urlencoded" },
    body: json ? JSON.stringify(data) : new URLSearchParams(data as Record<string, string>),
  });
  if (!response.ok) { await response.body?.cancel(); throw new Error(t("Sign-in failed. Try signing in again.")); }
  return await response.json() as Record<string, unknown>;
}

// Register a public client once per installation when the service allows it.
// A developer can supply an existing public app ID instead.
export async function registerHuggingFace(signal: AbortSignal) {
  try {
    const data = await post("https://huggingface.co/oauth/register", {
      client_name: "Infinite AI Workflow", redirect_uris: [callback], token_endpoint_auth_method: "none",
      grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], scope: "inference-api",
    }, true, signal);
    if (typeof data.client_id === "string" && data.client_id && !data.client_secret) return data.client_id;
  } catch { signal.throwIfAborted(); }
  throw new Error(t("Hugging Face needs a public OAuth client ID. Enter it under the sign-in button."));
}

async function hfToken(clientId: string, params: Record<string, string>, signal: AbortSignal): Promise<Credential> {
  const data = await post("https://huggingface.co/oauth/token", { client_id: clientId, ...params }, false, signal);
  if (typeof data.access_token !== "string" || !data.access_token ||
      (typeof data.scope === "string" && !data.scope.split(" ").includes("inference-api"))) {
    throw new Error(t("Hugging Face did not grant model access."));
  }
  return { key: data.access_token, clientId,
    refresh: typeof data.refresh_token === "string" ? data.refresh_token : params.refresh_token,
    expires: typeof data.expires_in === "number" ? Date.now() + data.expires_in * 1000 : undefined };
}

export async function refreshLogin(value: Credential, signal: AbortSignal) {
  if (!value.expires || value.expires > Date.now() + 30000) return value;
  if (!value.refresh || !value.clientId) throw new Error(t("Sign in again"));
  return hfToken(value.clientId, { grant_type: "refresh_token", refresh_token: value.refresh }, signal);
}

export async function browserLogin(provider: BrowserProvider, clientId: string, open: (url: string) => PromiseLike<boolean>, signal: AbortSignal): Promise<Credential> {
  const hf = provider === "huggingface";
  if (hf && !clientId) throw new Error(t("Hugging Face needs a public OAuth client ID. Enter it under the sign-in button."));
  const verifier = random(), state = random();
  const server = createServer();
  const timeout = AbortSignal.any([signal, AbortSignal.timeout(180000)]);
  try {
    await new Promise<void>((ok, fail) => {
      server.once("error", fail);
      server.listen(0, "127.0.0.1", ok);
    });
    const port = (server.address() as AddressInfo).port;
    const base = (hf ? "http://127.0.0.1:" : "http://localhost:") + port;
    // OpenRouter does not echo state on denial. Use a single-use path as well.
    const route = hf ? "/callback" : "/callback/" + random();
    const redirect = base + route;
    const auth = new URL(hf ? "https://huggingface.co/oauth/authorize" : "https://openrouter.ai/auth");
    auth.search = new URLSearchParams({
      ...(hf ? { response_type: "code", client_id: clientId, redirect_uri: redirect, scope: "inference-api" } : { callback_url: redirect }),
      code_challenge_method: "S256", code_challenge: createHash("sha256").update(verifier).digest("base64url"), state,
    }).toString();
    const code = await new Promise<string>((resolve, reject) => {
      const stop = () => reject(new Error(t("Sign-in cancelled or timed out.")));
      timeout.throwIfAborted();
      timeout.addEventListener("abort", stop, {once:true});
      server.on("request", (req, res) => {
        res.setHeader("Content-Type","text/plain; charset=utf-8");
        res.setHeader("Cache-Control","no-store");
        res.setHeader("Referrer-Policy","no-referrer");
        res.setHeader("Connection","close");
        if (req.method !== "GET" || req.headers.host !== base.slice(7) || !req.url?.startsWith(route + "?")) {
          res.writeHead(404).end(); return;
        }
        const query = new URL(req.url, base).searchParams;
        if (query.get("state") !== state && (hf || !query.has("error") || query.has("state"))) { res.writeHead(400).end(); return; }
        const value = query.get("code");
        if (!value || query.has("error")) { res.end(t("Sign-in cancelled.")); stop(); return; }
        res.end(t("Return to Infinite AI Workflow to finish connecting."));
        resolve(value);
      });
      open(auth.href).then(ok => { if (!ok) stop(); }, stop);
    });
    if (hf) return await hfToken(clientId, { grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: redirect }, timeout);
    const data = await post("https://openrouter.ai/api/v1/auth/keys", {
      code, code_verifier: verifier, code_challenge_method: "S256",
    }, true, timeout);
    if (typeof data.key !== "string" || !data.key) throw new Error(t("Sign-in failed. Try signing in again."));
    return { key: data.key };
  } finally { server.close(); server.closeAllConnections(); }
}
