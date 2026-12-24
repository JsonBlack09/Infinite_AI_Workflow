export interface Attachment { id: string; name: string; mime: string; data: string }
const START = '<octoai-attachments>';
const END = '</octoai-attachments>';
export const MAX_BYTES = 20 * 1024 * 1024;
export function unpackMessage(message: string): { text: string; attachments: Attachment[] } {
  const start = message.indexOf(START);
  if (start < 0) return { text: message, attachments: [] };
  const end = message.lastIndexOf(END);
  if (end < 0) return { text: message, attachments: [] };
  try {
    const attachments = JSON.parse(message.slice(start + START.length, end)) as Attachment[];
    if (!Array.isArray(attachments) || !attachments.every(a => typeof a.name === 'string' && typeof a.data === 'string' && typeof a.mime === 'string')) throw new Error();
    // Drop the separator inserted by packMessage when reopening a draft.
    const prefix = message.slice(0, start).replace(/\n\n$/, "");
    return { text: prefix + message.slice(end + END.length), attachments };
  } catch { return { text: message, attachments: [] }; }
}
export function packMessage(text: string, attachments: Attachment[]): string {
  return attachments.length ? text.trim() + '\n\n' + START + JSON.stringify(attachments) + END : text;
}
export function displayMessage(message: string): string {
  const {text, attachments} = unpackMessage(message);
  return [text, ...attachments.map(a => `📎 ${a.name}`)].filter(Boolean).join('\n');
}

export const taskSignals = {
  continue: "[[OCTOAI:CONTINUE]]",
  done: "[[OCTOAI:DONE]]",
  blocked: "[[OCTOAI:BLOCKED]]",
} as const;
const taskStatuses = Object.values(taskSignals);

// Only the matching delimiter can close a Markdown fence. A shorter fence
// inside a longer example is literal text, even while the reply is streaming.
function endsInCodeFence(text: string): boolean {
  let open = "";
  for (const match of text.matchAll(/^ {0,3}(`{3,}|~{3,})(.*)$/gm)) {
    const [, delimiter, rest] = match;
    if (!open) {
      if (delimiter[0] !== "`" || !rest.includes("`")) open = delimiter;
    } else if (delimiter.startsWith(open) && !rest.trim()) {
      open = "";
    }
  }
  return !!open;
}

/** Present assistant replies without the terminal status consumed by Autopilot and Queue.
 * The original event stays intact for stream reconciliation and history updates. */
export function assistantMessageText(event: { text: string | null; data: unknown }): string {
  const text = event.text ?? "";
  const flags = event.data as { streaming?: boolean; incomplete?: boolean } | null;
  const trimmed = text.trimEnd();
  if (!trimmed) return "";
  if (!trimmed.endsWith("]]") && !flags?.streaming && !flags?.incomplete) return text;
  let body = trimmed;
  // Hold a possible prefix for the next chunk. If it turns out to be ordinary
  // Markdown the next cumulative snapshot contains the entire line again.
  while (body) {
    const start = body.lastIndexOf("\n") + 1;
    const line = body.slice(start);
    if (!/^ {0,3}\[/.test(line)) break;
    const candidate = line.trimStart();
    const partial = body === trimmed &&
      (flags?.streaming === true || (flags?.incomplete === true && candidate.startsWith("[[OCTOAI:")));
    if (!taskStatuses.some(status => partial ? status.startsWith(candidate) : status === candidate)) break;
    body = body.slice(0, start).trimEnd();
  }
  return body !== trimmed && !endsInCodeFence(body) ? body : text;
}

export function attachmentBytes(attachments: Attachment[]): number {
  return attachments.reduce((n,a) => n + Math.floor(a.data.length * 3 / 4) - (a.data.endsWith('==') ? 2 : a.data.endsWith('=') ? 1 : 0), 0);
}
