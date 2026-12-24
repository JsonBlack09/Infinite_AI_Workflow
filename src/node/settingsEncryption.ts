import { t } from "../i18n";
import { createCipheriv, createDecipheriv, randomBytes, scrypt } from "node:crypto";
import { MAX_BUNDLE_BYTES } from "./accountSettings";

// v1: magic, salt, nonce, ciphertext, authentication tag. KDF parameters
// are fixed by the version and never taken from an untrusted file.
const MAGIC = Buffer.from("OctoAI-settings-v1\0");
const SALT = 16, NONCE = 12, TAG = 16;
const HEADER = MAGIC.length + SALT + NONCE;
export const MAX_FILE_BYTES = MAX_BUNDLE_BYTES + HEADER + TAG;

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 32, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 },
      (error, key) => error ? reject(error) : resolve(key));
  });
}

export function isEncrypted(data: Uint8Array) {
  return MAGIC.equals(data.subarray(0, MAGIC.length));
}

export async function encryptSettings(data: Uint8Array, password: string): Promise<Buffer> {
  const salt = randomBytes(SALT);
  const nonce = randomBytes(NONCE);
  const key = await derive(password, salt);
  try {
    const cipher = createCipheriv("aes-256-gcm", key, nonce);
    cipher.setAAD(MAGIC);
    return Buffer.concat([MAGIC, salt, nonce, cipher.update(data), cipher.final(), cipher.getAuthTag()]);
  } finally {
    key.fill(0);
  }
}

export async function decryptSettings(data: Uint8Array, password: string): Promise<Buffer> {
  if (!isEncrypted(data) || data.length <= HEADER + TAG || data.length > MAX_FILE_BYTES) {
    throw new Error(t("Invalid encrypted settings file."));
  }
  const key = await derive(password, Buffer.from(data.subarray(MAGIC.length, MAGIC.length + SALT)));
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, data.subarray(HEADER - NONCE, HEADER));
    decipher.setAAD(MAGIC);
    decipher.setAuthTag(data.subarray(-TAG));
    return Buffer.concat([decipher.update(data.subarray(HEADER, -TAG)), decipher.final()]);
  } catch {
    throw new Error(t("Incorrect password or damaged settings file. Nothing was imported."));
  } finally {
    key.fill(0);
  }
}
