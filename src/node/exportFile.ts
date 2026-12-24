import { t } from "../i18n";
import { randomUUID } from "node:crypto";
import * as vscode from "vscode";

/** Verify the new file before replacing a previous export at the chosen path. */
export async function writeVerifiedExport(file: vscode.Uri, data: Uint8Array): Promise<void> {
  const fs = vscode.workspace.fs;
  const staged = file.with({ path: file.path + "." + randomUUID() + ".tmp" });
  try {
    await fs.writeFile(staged, data);
    if (!Buffer.from(await fs.readFile(staged)).equals(data)) {
      throw new Error(t("Could not verify the export. The previous file is unchanged."));
    }
    await fs.rename(staged, file, { overwrite: true });
  } catch (error) {
    try { await fs.delete(staged); } catch { /* The write may have failed before creating a file. */ }
    throw error;
  }
}
