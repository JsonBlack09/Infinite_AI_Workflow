import { t } from "../../src/i18n";
import { type Attachment, MAX_BYTES } from "../../src/chatMessage";
export * from "../../src/chatMessage";

export async function readAttachments(files: File[]): Promise<Attachment[]> {
  if (files.some(f => f.size > MAX_BYTES) || files.reduce((n,f) => n + f.size, 0) > MAX_BYTES) throw new Error(t("Attachments must total 20 MB or less."));
  if (files.some(f => f.type.startsWith('image/') && f.size > 5 * 1024 * 1024)) throw new Error(t("Images must be 5 MB or less."));
  return Promise.all(files.map(file => new Promise<Attachment>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(t("Could not read {0}", file.name)));
    reader.onload = () => resolve({ id: crypto.randomUUID(), name: file.name || 'Clipboard image.png', mime: file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream'), data: String(reader.result).split(',')[1] });
    reader.readAsDataURL(file);
  })));
}
