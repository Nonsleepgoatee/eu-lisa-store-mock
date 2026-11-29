import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const VERSION = "v1";

function encryptionKey(): Buffer {
  const encoded = process.env.PII_ENCRYPTION_KEY;
  if (!encoded) throw new Error("PII_ENCRYPTION_KEY is not configured.");

  let key: Buffer;
  if (/^[\da-fA-F]{64}$/.test(encoded)) {
    key = Buffer.from(encoded, "hex");
  } else {
    key = Buffer.from(encoded, "base64");
    if (key.toString("base64").replace(/=+$/, "") !== encoded.replace(/=+$/, "")) {
      throw new Error("PII_ENCRYPTION_KEY must be 32 bytes encoded as hex or base64.");
    }
  }
  if (key.length !== 32) throw new Error("PII_ENCRYPTION_KEY must decode to exactly 32 bytes.");
  return key;
}

/** Encrypts sensitive text into a versioned, authenticated AES-256-GCM envelope. */
export function encryptPII(plaintext: string): string {
  if (typeof plaintext !== "string") throw new TypeError("PII plaintext must be a string.");
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION, iv.toString("base64"), tag.toString("base64"), ciphertext.toString("base64")].join(":");
}

/** Decrypts a value produced by encryptPII; authentication failures throw. */
export function decryptPII(envelope: string): string {
  const [version, ivText, tagText, ciphertextText, ...extra] = envelope.split(":");
  if (version !== VERSION || !ivText || !tagText || ciphertextText === undefined || extra.length > 0) {
    throw new Error("Invalid or unsupported encrypted PII value.");
  }
  const iv = Buffer.from(ivText, "base64");
  const tag = Buffer.from(tagText, "base64");
  const ciphertext = Buffer.from(ciphertextText, "base64");
  if (iv.length !== 12 || tag.length !== 16) throw new Error("Invalid encrypted PII envelope.");

  const decipher = createDecipheriv(ALGORITHM, encryptionKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}
