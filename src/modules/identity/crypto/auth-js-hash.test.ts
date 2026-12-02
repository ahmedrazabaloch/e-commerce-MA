import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { hashAuthJsVerificationToken } from "@/modules/identity/crypto/auth-js-hash";
import { verificationAdvisoryLockKeys } from "@/modules/identity/crypto/advisory-lock";
import {
  decryptAesGcm,
  encryptAesGcm,
  parseStaffMfaEncryptionKey,
} from "@/modules/identity/crypto/aes-gcm";
import { timingSafeEqualString } from "@/modules/identity/crypto/password";

describe("auth.js verification token hash", () => {
  it("matches Auth.js SHA-256 hex of rawToken + secret", () => {
    const raw = "raw-token-value";
    const secret = "test-secret";
    const expected = createHash("sha256")
      .update(`${raw}${secret}`, "utf8")
      .digest("hex");

    expect(hashAuthJsVerificationToken(raw, secret)).toBe(expected);
  });
});

describe("verification advisory lock keys", () => {
  it("is deterministic for the same identifier and tokenHash", () => {
    const a = verificationAdvisoryLockKeys("a@example.com", "abc123");
    const b = verificationAdvisoryLockKeys("a@example.com", "abc123");
    expect(a).toEqual(b);
  });

  it("differs across identifier or tokenHash", () => {
    const base = verificationAdvisoryLockKeys("a@example.com", "abc123");
    const otherId = verificationAdvisoryLockKeys("b@example.com", "abc123");
    const otherHash = verificationAdvisoryLockKeys("a@example.com", "zzz");
    expect(base).not.toEqual(otherId);
    expect(base).not.toEqual(otherHash);
  });
});

describe("AES-GCM staff MFA envelope", () => {
  it("round-trips plaintext with a 32-byte key", () => {
    const key = parseStaffMfaEncryptionKey(
      Buffer.alloc(32, 7).toString("base64"),
    );
    const sealed = encryptAesGcm("otp-secret", key);
    expect(decryptAesGcm(sealed, key)).toBe("otp-secret");
  });
});

describe("timingSafeEqualString", () => {
  it("returns true for equal secrets and false otherwise", () => {
    expect(timingSafeEqualString("secret-a", "secret-a")).toBe(true);
    expect(timingSafeEqualString("secret-a", "secret-b")).toBe(false);
    expect(timingSafeEqualString("short", "longer-secret")).toBe(false);
  });
});
