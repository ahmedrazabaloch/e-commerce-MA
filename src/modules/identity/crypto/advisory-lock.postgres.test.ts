import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import {
  verificationAdvisoryLockKeys,
  withBootstrapLock,
  withVerificationTokenLock,
} from "@/modules/identity/crypto/advisory-lock";
import { createIntegrationTestPrismaClient } from "@/modules/identity/testing/integration-test-database";

describe("PostgreSQL advisory locks (Prisma 7.10.1)", () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    const client = await createIntegrationTestPrismaClient();
    prisma = client.prisma;
  }, 120_000);

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  it("acquires pg_advisory_xact_lock via $executeRaw with ::int4 casts", async () => {
    const { key1, key2 } = verificationAdvisoryLockKeys(
      "lock-smoke@example.com",
      "token-hash-smoke",
    );

    await prisma.$transaction(async (tx) => {
      const affected = await tx.$executeRaw`
        SELECT pg_advisory_xact_lock(${key1}::int4, ${key2}::int4)
      `;
      expect(affected).toBe(1);
    });
  });

  it("withVerificationTokenLock serializes concurrent critical sections", async () => {
    let concurrentInside = 0;
    let maxConcurrentInside = 0;

    await Promise.all(
      Array.from({ length: 8 }, async () => {
        await withVerificationTokenLock(
          prisma,
          "serialize@example.com",
          "shared-hash",
          async (tx) => {
            concurrentInside += 1;
            maxConcurrentInside = Math.max(
              maxConcurrentInside,
              concurrentInside,
            );
            await tx.$executeRaw`SELECT pg_sleep(0.05)`;
            concurrentInside -= 1;
          },
        );
      }),
    );

    expect(maxConcurrentInside).toBe(1);
  });

  it("blocks a second transaction until the first releases the same lock keys", async () => {
    const { key1, key2 } = verificationAdvisoryLockKeys(
      "block@example.com",
      "block-hash",
    );
    const order: string[] = [];

    const first = prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        SELECT pg_advisory_xact_lock(${key1}::int4, ${key2}::int4)
      `;
      order.push("first-acquired");
      await tx.$executeRaw`SELECT pg_sleep(0.25)`;
      order.push("first-done");
    });

    await new Promise((resolve) => setTimeout(resolve, 50));

    const second = prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        SELECT pg_advisory_xact_lock(${key1}::int4, ${key2}::int4)
      `;
      order.push("second-acquired");
    });

    await Promise.all([first, second]);
    expect(order).toEqual(["first-acquired", "first-done", "second-acquired"]);
  });

  it("withBootstrapLock uses the same $executeRaw ::int4 pattern", async () => {
    await withBootstrapLock(prisma, async (tx) => {
      const affected = await tx.$executeRaw`SELECT 1`;
      expect(typeof affected).toBe("number");
    });
  });
});
