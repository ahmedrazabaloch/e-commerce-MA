import { randomBytes } from "node:crypto";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { withBootstrapLock } from "@/modules/identity/crypto/advisory-lock";
import {
  BootstrapError,
  bootstrapSuperAdmin,
} from "@/modules/identity/bootstrap/super-admin";
import {
  createVerificationToken,
  recordVerificationDeliveryFailure,
  redeemVerificationToken,
} from "@/modules/identity/tokens/verification-tokens";
import {
  createIntegrationTestPrismaClient,
  resetIdentityIntegrationFixtures,
} from "@/modules/identity/testing/integration-test-database";

describe("verification token concurrency (PostgreSQL)", () => {
  let prisma: PrismaClient;
  const trackedIdentifiers: string[] = [];

  beforeAll(async () => {
    const client = await createIntegrationTestPrismaClient();
    prisma = client.prisma;
    await resetIdentityIntegrationFixtures(prisma);
  }, 120_000);

  afterEach(async () => {
    if (trackedIdentifiers.length === 0) {
      return;
    }
    const identifiers = [...trackedIdentifiers];
    trackedIdentifiers.length = 0;
    await prisma.verificationToken.deleteMany({
      where: { identifier: { in: identifiers } },
    });
    await prisma.authVerificationDeliveryFailure.deleteMany({
      where: { identifier: { in: identifiers } },
    });
  });

  afterAll(async () => {
    if (prisma) {
      await resetIdentityIntegrationFixtures(prisma);
      await prisma.$disconnect();
    }
  });

  function trackIdentifier(identifier: string): string {
    trackedIdentifiers.push(identifier);
    return identifier;
  }

  it("fail-then-create: tombstone first makes later create non-redeemable", async () => {
    const identifier = trackIdentifier(
      `fail-then-create-${randomBytes(8).toString("hex")}@example.com`,
    );
    const tokenHash = randomBytes(32).toString("hex");
    const expires = new Date(Date.now() + 15 * 60 * 1000);

    await recordVerificationDeliveryFailure(prisma, {
      identifier,
      tokenHash,
      reason: "test_fail_then_create",
    });

    await createVerificationToken(prisma, {
      identifier,
      token: tokenHash,
      expires,
    });

    const redeemed = await redeemVerificationToken(prisma, {
      identifier,
      token: tokenHash,
    });
    expect(redeemed).toBeNull();
  });

  it("create-then-fail: tombstone after create makes token non-redeemable", async () => {
    const identifier = trackIdentifier(
      `create-then-fail-${randomBytes(8).toString("hex")}@example.com`,
    );
    const tokenHash = randomBytes(32).toString("hex");
    const expires = new Date(Date.now() + 15 * 60 * 1000);

    await createVerificationToken(prisma, {
      identifier,
      token: tokenHash,
      expires,
    });

    await recordVerificationDeliveryFailure(prisma, {
      identifier,
      tokenHash,
      reason: "test_create_then_fail",
    });

    const redeemed = await redeemVerificationToken(prisma, {
      identifier,
      token: tokenHash,
    });
    expect(redeemed).toBeNull();
  });

  it("concurrent create + tombstone interleavings never leave a redeemable failed token", async () => {
    const runs = 12;
    const results: Array<Awaited<ReturnType<typeof redeemVerificationToken>>> =
      [];

    for (let i = 0; i < runs; i += 1) {
      const identifier = trackIdentifier(
        `race-${i}-${randomBytes(6).toString("hex")}@example.com`,
      );
      const tokenHash = randomBytes(32).toString("hex");
      const expires = new Date(Date.now() + 15 * 60 * 1000);

      await Promise.all([
        createVerificationToken(prisma, {
          identifier,
          token: tokenHash,
          expires,
        }),
        recordVerificationDeliveryFailure(prisma, {
          identifier,
          tokenHash,
          reason: "test_concurrent_interleave",
        }),
      ]);

      results.push(
        await redeemVerificationToken(prisma, {
          identifier,
          token: tokenHash,
        }),
      );
    }

    expect(results.every((value) => value === null)).toBe(true);
  });

  it("concurrent redeemVerificationToken yields at most one success without tombstone", async () => {
    const identifier = trackIdentifier(
      `concurrent-use-${randomBytes(8).toString("hex")}@example.com`,
    );
    const tokenHash = randomBytes(32).toString("hex");
    const expires = new Date(Date.now() + 15 * 60 * 1000);

    await createVerificationToken(prisma, {
      identifier,
      token: tokenHash,
      expires,
    });

    const attempts = await Promise.all(
      Array.from({ length: 16 }, () =>
        redeemVerificationToken(prisma, { identifier, token: tokenHash }),
      ),
    );

    const successes = attempts.filter((value) => value !== null);
    expect(successes).toHaveLength(1);
  });

  it("concurrent redeemVerificationToken with tombstone yields zero successes", async () => {
    const identifier = trackIdentifier(
      `tombstone-use-${randomBytes(8).toString("hex")}@example.com`,
    );
    const tokenHash = randomBytes(32).toString("hex");
    const expires = new Date(Date.now() + 15 * 60 * 1000);

    await Promise.all([
      createVerificationToken(prisma, {
        identifier,
        token: tokenHash,
        expires,
      }),
      recordVerificationDeliveryFailure(prisma, {
        identifier,
        tokenHash,
        reason: "test_tombstone_use",
      }),
    ]);

    const attempts = await Promise.all(
      Array.from({ length: 16 }, () =>
        redeemVerificationToken(prisma, { identifier, token: tokenHash }),
      ),
    );

    expect(attempts.every((value) => value === null)).toBe(true);
  });

  it("cleans verification fixtures for tracked identifiers", async () => {
    const identifier = trackIdentifier(
      `cleanup-check-${randomBytes(8).toString("hex")}@example.com`,
    );
    const tokenHash = randomBytes(32).toString("hex");
    await createVerificationToken(prisma, {
      identifier,
      token: tokenHash,
      expires: new Date(Date.now() + 15 * 60 * 1000),
    });

    await prisma.verificationToken.deleteMany({
      where: { identifier: { in: [identifier] } },
    });
    await prisma.authVerificationDeliveryFailure.deleteMany({
      where: { identifier: { in: [identifier] } },
    });
    trackedIdentifiers.length = 0;

    expect(
      await prisma.verificationToken.count({ where: { identifier } }),
    ).toBe(0);
  });
});

describe("bootstrap advisory lock concurrency (PostgreSQL)", () => {
  let prisma: PrismaClient;
  const previousBootstrapSecret = process.env.BOOTSTRAP_SECRET;
  const bootstrapSecret = "test-bootstrap-secret-value";

  beforeAll(async () => {
    process.env.BOOTSTRAP_SECRET = bootstrapSecret;
    const client = await createIntegrationTestPrismaClient();
    prisma = client.prisma;
    await resetIdentityIntegrationFixtures(prisma);
  }, 120_000);

  afterAll(async () => {
    if (prisma) {
      await resetIdentityIntegrationFixtures(prisma);
      await prisma.$disconnect();
    }
    if (previousBootstrapSecret === undefined) {
      delete process.env.BOOTSTRAP_SECRET;
    } else {
      process.env.BOOTSTRAP_SECRET = previousBootstrapSecret;
    }
  });

  it("withBootstrapLock serializes concurrent critical sections", async () => {
    let concurrentInside = 0;
    let maxConcurrentInside = 0;

    await Promise.all(
      Array.from({ length: 8 }, async () => {
        await withBootstrapLock(prisma, async (tx) => {
          concurrentInside += 1;
          maxConcurrentInside = Math.max(maxConcurrentInside, concurrentInside);
          await tx.$executeRaw`SELECT pg_sleep(0.05)`;
          concurrentInside -= 1;
        });
      }),
    );

    expect(maxConcurrentInside).toBe(1);
  });

  it("rejects bootstrap with invalid secret without mutating BootstrapState", async () => {
    const before = await prisma.bootstrapState.findUnique({
      where: { id: "super_admin_bootstrap" },
    });

    await expect(
      bootstrapSuperAdmin(prisma, {
        targetEmail: "nobody@example.com",
        bootstrapSecret: "wrong-secret",
      }),
    ).rejects.toBeInstanceOf(BootstrapError);

    const after = await prisma.bootstrapState.findUnique({
      where: { id: "super_admin_bootstrap" },
    });
    expect(after).toEqual(before);
  });
});
