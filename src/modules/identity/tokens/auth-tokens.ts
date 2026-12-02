import { createHash, randomBytes } from "node:crypto";
import type { PrismaClient } from "@/generated/prisma/client";
import { VerificationPurpose } from "@/generated/prisma/client";
import { APP_TOKEN_MAX_AGE_MS } from "@/modules/identity/constants";
import { withVerificationTokenLock } from "@/modules/identity/crypto/advisory-lock";

export type AppTokenPurpose =
  | typeof VerificationPurpose.PASSWORD_RESET
  | typeof VerificationPurpose.EMAIL_VERIFICATION
  | typeof VerificationPurpose.STAFF_INVITE;

/** Application-owned token hashing (password reset / invite) — not Auth.js. */
export function hashAppToken(rawToken: string): string {
  return createHash("sha256").update(rawToken, "utf8").digest("hex");
}

export function generateRawAppToken(): string {
  return randomBytes(32).toString("base64url");
}

export async function createAppVerificationToken(
  prisma: PrismaClient,
  params: {
    identifier: string;
    purpose: AppTokenPurpose;
    maxAgeMs?: number;
  },
): Promise<{ rawToken: string; expires: Date }> {
  const rawToken = generateRawAppToken();
  const tokenHash = hashAppToken(rawToken);
  const expires = new Date(
    Date.now() + (params.maxAgeMs ?? APP_TOKEN_MAX_AGE_MS),
  );

  await withVerificationTokenLock(
    prisma,
    params.identifier,
    tokenHash,
    async (tx) => {
      const tombstone = await tx.authVerificationDeliveryFailure.findUnique({
        where: {
          identifier_tokenHash: {
            identifier: params.identifier,
            tokenHash,
          },
        },
      });

      await tx.verificationToken.create({
        data: {
          identifier: params.identifier,
          tokenHash,
          purpose: params.purpose,
          expires,
          consumedAt: tombstone ? new Date() : null,
        },
      });
    },
  );

  return { rawToken, expires };
}

export async function consumeAppVerificationToken(
  prisma: PrismaClient,
  params: {
    identifier: string;
    rawToken: string;
    purpose: AppTokenPurpose;
  },
): Promise<boolean> {
  const tokenHash = hashAppToken(params.rawToken);

  return withVerificationTokenLock(
    prisma,
    params.identifier,
    tokenHash,
    async (tx) => {
      const tombstone = await tx.authVerificationDeliveryFailure.findUnique({
        where: {
          identifier_tokenHash: {
            identifier: params.identifier,
            tokenHash,
          },
        },
      });
      if (tombstone) {
        return false;
      }

      const existing = await tx.verificationToken.findUnique({
        where: {
          identifier_tokenHash: {
            identifier: params.identifier,
            tokenHash,
          },
        },
      });

      if (
        !existing ||
        existing.purpose !== params.purpose ||
        existing.consumedAt !== null ||
        existing.expires.getTime() <= Date.now()
      ) {
        return false;
      }

      const updated = await tx.verificationToken.updateMany({
        where: {
          identifier: params.identifier,
          tokenHash,
          purpose: params.purpose,
          consumedAt: null,
          expires: { gt: new Date() },
        },
        data: { consumedAt: new Date() },
      });

      return updated.count === 1;
    },
  );
}

export async function recordAppTokenDeliveryFailure(
  prisma: PrismaClient,
  params: { identifier: string; tokenHash: string; reason?: string },
): Promise<void> {
  await withVerificationTokenLock(
    prisma,
    params.identifier,
    params.tokenHash,
    async (tx) => {
      await tx.authVerificationDeliveryFailure.upsert({
        where: {
          identifier_tokenHash: {
            identifier: params.identifier,
            tokenHash: params.tokenHash,
          },
        },
        create: {
          identifier: params.identifier,
          tokenHash: params.tokenHash,
          reason: params.reason ?? "smtp_delivery_failed",
        },
        update: {
          reason: params.reason ?? "smtp_delivery_failed",
          failedAt: new Date(),
        },
      });

      await tx.verificationToken.updateMany({
        where: {
          identifier: params.identifier,
          tokenHash: params.tokenHash,
          consumedAt: null,
        },
        data: { consumedAt: new Date() },
      });
    },
  );
}
