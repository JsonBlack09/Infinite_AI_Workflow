import { spawn } from "node:child_process";
import { homedir } from "node:os";
import { createInterface } from "node:readline";
import type { ProviderAccountAuthLaunch } from "./types";

/** The app-server owns OAuth state, the callback listener and the credentials.
 * Never forward its output, URL or errors to the webview or logs. */
export function codexLoginLink(launch: ProviderAccountAuthLaunch) {
  if (launch.agent !== "codex") throw new Error("Unsupported sign-in");
  const child = spawn(launch.binary, ["app-server"], {
    env: { ...process.env, ...Object.fromEntries(launch.env) },
    cwd: homedir(), windowsHide: true, stdio: ["pipe", "pipe", "ignore"],
  });
  let loginId: string | undefined;
  let finished = false;
  let ready!: (url: string | null) => void;
  let complete!: (success: boolean) => void;
  const link = new Promise<string | null>(resolve => { ready = resolve; });
  const done = new Promise<boolean>(resolve => { complete = resolve; });
  // Cancellation ends the login before the app-server releases its profile files.
  const closed = new Promise<void>(resolve => child.once("close", () => resolve()));
  const lines = createInterface({ input: child.stdout });
  let timeout = setTimeout(() => finish(false), 20_000);
  function send(method: string, params: object, id?: number) {
    child.stdin.write(JSON.stringify({ method, params, id }) + "\n");
  }
  function finish(success: boolean) {
    if (finished) return;
    finished = true;
    clearTimeout(timeout);
    ready(null);
    complete(success);
    lines.close();
    if (!success && loginId && child.stdin.writable) send("account/login/cancel", { loginId }, 3);
    child.stdin.end();
    if (child.exitCode === null) {
      const kill = setTimeout(() => child.kill(), 1500);
      child.once("close", () => clearTimeout(kill));
    }
  }
  child.once("error", () => finish(false));
  child.once("close", () => finish(false));
  child.stdin.on("error", () => finish(false));
  lines.on("error", () => finish(false));
  lines.on("line", line => {
    if (finished) return;
    try {
      const msg = JSON.parse(line);
      if (msg.id === 1 && !msg.method) {
        if (!msg.result) return finish(false);
        send("initialized", {});
        send("account/login/start", { type: "chatgpt" }, 2);
      } else if (msg.id === 2 && !msg.method && !loginId) {
        const result = msg.result;
        if (result?.type !== "chatgpt" || typeof result.loginId !== "string" || !result.loginId ||
            typeof result.authUrl !== "string") return finish(false);
        loginId = result.loginId;
        const url = new URL(result.authUrl);
        if (url.origin !== "https://auth.openai.com" || url.pathname !== "/oauth/authorize" ||
            url.username || url.password || !url.searchParams.get("state") || !url.searchParams.get("code_challenge")) {
          return finish(false);
        }
        clearTimeout(timeout);
        timeout = setTimeout(() => finish(false), 10 * 60_000);
        ready(result.authUrl);
      } else if (msg.method === "account/login/completed" && loginId && msg.params?.loginId === loginId) {
        finish(msg.params.success === true);
      }
    } catch { finish(false); }
  });
  send("initialize", { clientInfo: { name: "infinite_ai_workflow", title: "Infinite AI Workflow", version: "1" } }, 1);
  return { link, done, closed, cancel: () => finish(false) };
}
