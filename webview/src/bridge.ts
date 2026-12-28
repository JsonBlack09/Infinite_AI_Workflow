import { t } from "../../src/i18n";
type Action = { type: string; [key: string]: unknown };
let send: (message: unknown) => void;
let sequence = 0;
const pending = new Map<string, { resolve(value: unknown): void; reject(error: Error): void }>();
let listening = false;

export function configureTransport(postMessage: (message: unknown) => void) {
  send = postMessage;
}

export function post(message: Action) { send(message); }

export function hasPendingRequests(): boolean {
  return pending.size > 0;
}

/** Complete only after the host persisted the action and refreshed its snapshot. */
export function request<T = void>(message: Action): Promise<T> {
  if (!listening) {
    window.addEventListener("message", (event) => {
      if (event.source && event.source !== window && (event.origin === "null" || event.origin !== window.origin)) return;
      const result = event.data;
      if (result?.type !== "operationResult") return;
      const operation = pending.get(result.requestId);
      if (!operation) return;
      pending.delete(result.requestId);
      if (result.error) operation.reject(new Error(result.error));
      else operation.resolve(result.value);
    });
    listening = true;
  }
  const requestId = `action-${Date.now()}-${++sequence}`;
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      pending.delete(requestId);
      reject(new Error(t("This action is taking longer than expected. Refresh to check whether it completed.")));
    }, message.type === "browserSignIn" ? 240_000 : 90_000);
    pending.set(requestId, {
      resolve: value => { clearTimeout(timer); resolve(value as T); },
      reject: (error) => { clearTimeout(timer); reject(error); },
    });
    try { send({ ...message, requestId }); }
    catch (error) {
      const operation = pending.get(requestId);
      pending.delete(requestId);
      operation?.reject(error instanceof Error ? error : new Error(String(error)));
    }
  });
}
