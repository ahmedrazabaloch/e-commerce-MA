import { createHash } from "node:crypto";

/**
 * Matches Auth.js `@auth/core` verification-token hashing:
 * SHA-256 hex of `${rawToken}${secret}` (see send-token.js createHash).
 */
export function hashAuthJsVerificationToken(
  rawToken: string,
  secret: string,
): string {
  return createHash("sha256")
    .update(`${rawToken}${secret}`, "utf8")
    .digest("hex");
}
