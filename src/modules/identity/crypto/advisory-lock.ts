import { createHash } from "node:crypto";
import type { PrismaClient, Prisma } from "@/generated/prisma/client";

export type PrismaTransactionClient = Prisma.TransactionClient;

/**
 * Deterministic PostgreSQL advisory-lock key pair for
 * (identifier, tokenHash) Magic Link / verification concurrency.
 */
export function verificationAdvisoryLockKeys(
  identifier: string,
  tokenHash: string,
): { key1: number; key2: number } {
  const digest = createHash("sha256")
    .update("ma.verification-token.lock.v1\0", "utf8")
    .update(identifier, "utf8")
    .update("\0", "utf8")
    .update(tokenHash, "utf8")
    .digest();

  return {
    key1: digest.readInt32BE(0),
    key2: digest.readInt32BE(4),
  };
}

/** Fixed advisory-lock keys for one-time Super Admin bootstrap. */
export function bootstrapAdvisoryLockKeys(): { key1: number; key2: number } {
  const digest = createHash("sha256")
    .update("ma.super-admin.bootstrap.lock.v1", "utf8")
    .digest();

  return {
    key1: digest.readInt32BE(0),
    key2: digest.readInt32BE(4),
  };
}

/** Per-user advisory-lock keys for staff MFA enrollment concurrency. */
export function mfaEnrollmentAdvisoryLockKeys(userId: string): {
  key1: number;
  key2: number;
} {
  const digest = createHash("sha256")
    .update("ma.staff-mfa.enrollment.lock.v1\0", "utf8")
    .update(userId, "utf8")
    .digest();

  return {
    key1: digest.readInt32BE(0),
    key2: digest.readInt32BE(4),
  };
}

/** Per-product advisory-lock keys for concurrent image upload/mutation. */
export function productImageAdvisoryLockKeys(productId: string): {
  key1: number;
  key2: number;
} {
  const digest = createHash("sha256")
    .update("ma.catalog.product-image.lock.v1\0", "utf8")
    .update(productId, "utf8")
    .digest();

  return {
    key1: digest.readInt32BE(0),
    key2: digest.readInt32BE(4),
  };
}

export async function withVerificationTokenLock<T>(
  prisma: PrismaClient,
  identifier: string,
  tokenHash: string,
  fn: (tx: PrismaTransactionClient) => Promise<T>,
): Promise<T> {
  const { key1, key2 } = verificationAdvisoryLockKeys(identifier, tokenHash);

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${key1}::int4, ${key2}::int4)`;
    return fn(tx);
  });
}

export async function withBootstrapLock<T>(
  prisma: PrismaClient,
  fn: (tx: PrismaTransactionClient) => Promise<T>,
): Promise<T> {
  const { key1, key2 } = bootstrapAdvisoryLockKeys();

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${key1}::int4, ${key2}::int4)`;
    return fn(tx);
  });
}

export async function withMfaEnrollmentLock<T>(
  prisma: PrismaClient,
  userId: string,
  fn: (tx: PrismaTransactionClient) => Promise<T>,
): Promise<T> {
  const { key1, key2 } = mfaEnrollmentAdvisoryLockKeys(userId);

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${key1}::int4, ${key2}::int4)`;
    return fn(tx);
  });
}

export async function withProductImageLock<T>(
  prisma: PrismaClient,
  productId: string,
  fn: (tx: PrismaTransactionClient) => Promise<T>,
): Promise<T> {
  const { key1, key2 } = productImageAdvisoryLockKeys(productId);

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${key1}::int4, ${key2}::int4)`;
    return fn(tx);
  });
}
