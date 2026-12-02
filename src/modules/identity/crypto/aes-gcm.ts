import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const KEY_LENGTH = 32;

export class MfaEncryptionConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MfaEncryptionConfigurationError";
  }
}

export interface AesGcmCiphertext {
  ciphertext: string;
  nonce: string;
  authTag: string;
}

export function parseStaffMfaEncryptionKey(rawKey: string): Buffer {
  let key: Buffer;
  try {
    key = Buffer.from(rawKey, "base64");
  } catch {
    throw new MfaEncryptionConfigurationError(
      "STAFF_MFA_ENCRYPTION_KEY must be valid base64.",
    );
  }

  if (key.length !== KEY_LENGTH) {
    throw new MfaEncryptionConfigurationError(
      `STAFF_MFA_ENCRYPTION_KEY must decode to ${KEY_LENGTH} bytes.`,
    );
  }

  return key;
}

export function encryptAesGcm(
  plaintext: string,
  key: Buffer,
): AesGcmCiphertext {
  const nonce = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, nonce);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return {
    ciphertext: encrypted.toString("base64"),
    nonce: nonce.toString("base64"),
    authTag: authTag.toString("base64"),
  };
}

export function decryptAesGcm(payload: AesGcmCiphertext, key: Buffer): string {
  const decipher = createDecipheriv(
    ALGORITHM,
    key,
    Buffer.from(payload.nonce, "base64"),
  );
  decipher.setAuthTag(Buffer.from(payload.authTag, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(payload.ciphertext, "base64")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}
