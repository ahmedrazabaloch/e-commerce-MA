import type { VerificationToken as AuthJsVerificationToken } from "@auth/core/adapters";
import { VerificationPurpose } from "@/generated/prisma/client";
import type { PrismaClient } from "@/generated/prisma/client";
import {
  withVerificationTokenLock,
  type PrismaTransactionClient,
} from "@/modules/identity/crypto/advisory-lock";

function toAuthJsToken(row: {
  identifier: string;
  tokenHash: string;
  expires: Date;
}): AuthJsVerificationToken {
  return {
    identifier: row.identifier,
    token: row.tokenHash,
    expires: row.expires,
  };
}

async function findTombstone(
  tx: PrismaTransactionClient,
  identifier: string,
  tokenHash: string,
) {
  return tx.authVerificationDeliveryFailure.findUnique({
    where: {
      identifier_tokenHash: { identifier, tokenHash },
    },
  });
}

/**
 * Creates a Magic Link verification row under the shared advisory lock.
 * If a failed-delivery tombstone already exists, the row is inserted as
 * already consumed so it can never be redeemed.
 */
export async function createVerificationToken(
  prisma: PrismaClient,
  data: AuthJsVerificationToken,
): Promise<AuthJsVerificationToken> {
  const tokenHash = data.token;

  return withVerificationTokenLock(
    prisma,
    data.identifier,
    tokenHash,
    async (tx) => {
      const tombstone = await findTombstone(tx, data.identifier, tokenHash);
      const now = new Date();

      const created = await tx.verificationToken.create({
        data: {
          identifier: data.identifier,
          tokenHash,
          purpose: VerificationPurpose.MAGIC_LINK,
          expires: data.expires,
          consumedAt: tombstone ? now : null,
        },
      });

      return toAuthJsToken(created);
    },
  );
}

/**
 * Redeems a verification token under the shared advisory lock.
 * Used by the Auth.js adapter `useVerificationToken` method.
 * Returns null when a tombstone exists, the token is missing/expired/consumed,
 * or a concurrent redeemer already consumed it.
 */
export async function redeemVerificationToken(
  prisma: PrismaClient,
  params: { identifier: string; token: string },
): Promise<AuthJsVerificationToken | null> {
  const tokenHash = params.token;

  return withVerificationTokenLock(
    prisma,
    params.identifier,
    tokenHash,
    async (tx) => {
      const tombstone = await findTombstone(tx, params.identifier, tokenHash);
      if (tombstone) {
        return null;
      }

      const existing = await tx.verificationToken.findUnique({
        where: {
          identifier_tokenHash: {
            identifier: params.identifier,
            tokenHash,
          },
        },
      });

      if (!existing) {
        return null;
      }

      if (existing.consumedAt !== null) {
        return null;
      }

      if (existing.expires.getTime() <= Date.now()) {
        return null;
      }

      const updated = await tx.verificationToken.updateMany({
        where: {
          identifier: params.identifier,
          tokenHash,
          consumedAt: null,
          expires: { gt: new Date() },
        },
        data: { consumedAt: new Date() },
      });

      if (updated.count !== 1) {
        return null;
      }

      return toAuthJsToken(existing);
    },
  );
}

/**
 * Records a failed-delivery tombstone under the same advisory lock and
 * best-effort consumes any matching redeemable verification row.
 */
export async function recordVerificationDeliveryFailure(
  prisma: PrismaClient,
  params: {
    identifier: string;
    tokenHash: string;
    reason?: string;
  },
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
