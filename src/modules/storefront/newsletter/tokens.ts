import { createHash, randomBytes } from "node:crypto";
import { timingSafeEqualString } from "@/modules/identity/crypto/password";

const TOKEN_BYTES = 32;

/** Cryptographically strong unsubscribe token for email links (never persist raw). */
export function generateNewsletterUnsubscribeToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

/** One-way hex digest stored on NewsletterSubscriber.unsubscribeTokenHash. */
export function hashNewsletterUnsubscribeToken(rawToken: string): string {
  return createHash("sha256").update(rawToken, "utf8").digest("hex");
}

export function newsletterUnsubscribeTokensMatch(
  rawToken: string,
  storedHash: string,
): boolean {
  const candidate = hashNewsletterUnsubscribeToken(rawToken);
  return timingSafeEqualString(candidate, storedHash);
}

/**
 * Produces a new hash with no corresponding disclosed raw token.
 * Used to invalidate previously emailed unsubscribe links after success.
 * The ephemeral raw token is discarded immediately (never persisted or logged).
 */
export function burnNewsletterUnsubscribeTokenHash(): string {
  const disposable = generateNewsletterUnsubscribeToken();
  return hashNewsletterUnsubscribeToken(disposable);
}
