import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import {
  BootstrapError,
  bootstrapSuperAdmin,
} from "@/modules/identity/bootstrap/super-admin";
import { ROLE_SUPER_ADMIN } from "@/modules/identity/constants";
import {
  createIntegrationTestPrismaClient,
  resetIdentityIntegrationFixtures,
} from "@/modules/identity/testing/integration-test-database";

describe("bootstrapSuperAdmin concurrency (PostgreSQL)", () => {
  let prisma: PrismaClient;
  const previousBootstrapSecret = process.env.BOOTSTRAP_SECRET;
  const bootstrapSecret = "test-bootstrap-secret-value";

  beforeAll(async () => {
    process.env.BOOTSTRAP_SECRET = bootstrapSecret;
    const client = await createIntegrationTestPrismaClient();
    prisma = client.prisma;
  }, 120_000);

  beforeEach(async () => {
    await resetIdentityIntegrationFixtures(prisma);
    await prisma.role.upsert({
      where: { name: ROLE_SUPER_ADMIN },
      create: {
        name: ROLE_SUPER_ADMIN,
        description: "Full operational control.",
      },
      update: {},
    });
  });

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

  it("allows at most one successful Super Admin bootstrap under concurrency", async () => {
    const email = `bootstrap-race-${randomBytes(6).toString("hex")}@example.com`;
    const user = await prisma.user.create({
      data: {
        email,
        emailVerified: new Date(),
        name: "Bootstrap Race Candidate",
      },
    });

    const outcomes = await Promise.allSettled(
      Array.from({ length: 8 }, () =>
        bootstrapSuperAdmin(prisma, {
          targetEmail: email,
          bootstrapSecret,
          actorNote: "concurrency_test",
        }),
      ),
    );

    const fulfilled = outcomes.filter((o) => o.status === "fulfilled");
    const rejected = outcomes.filter((o) => o.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(7);

    for (const outcome of rejected) {
      if (outcome.status === "rejected") {
        expect(outcome.reason).toBeInstanceOf(BootstrapError);
      }
    }

    const superAdminCount = await prisma.userRole.count({
      where: {
        userId: user.id,
        role: { name: ROLE_SUPER_ADMIN },
      },
    });
    expect(superAdminCount).toBe(1);

    const state = await prisma.bootstrapState.findUnique({
      where: { id: "super_admin_bootstrap" },
    });
    expect(state).not.toBeNull();
  });

  it("rejects bootstrap when BootstrapState already exists", async () => {
    const firstEmail = `bootstrap-first-${randomBytes(6).toString("hex")}@example.com`;
    const firstUser = await prisma.user.create({
      data: {
        email: firstEmail,
        emailVerified: new Date(),
        name: "Bootstrap First",
      },
    });

    await bootstrapSuperAdmin(prisma, {
      targetEmail: firstEmail,
      bootstrapSecret,
      actorNote: "concurrency_preseed",
    });

    const secondEmail = `bootstrap-second-${randomBytes(6).toString("hex")}@example.com`;
    await prisma.user.create({
      data: {
        email: secondEmail,
        emailVerified: new Date(),
        name: "Bootstrap Second",
      },
    });

    await expect(
      bootstrapSuperAdmin(prisma, {
        targetEmail: secondEmail,
        bootstrapSecret,
        actorNote: "should_fail_already_complete",
      }),
    ).rejects.toBeInstanceOf(BootstrapError);

    const superAdminCount = await prisma.userRole.count({
      where: { role: { name: ROLE_SUPER_ADMIN } },
    });
    expect(superAdminCount).toBe(1);

    const assignment = await prisma.userRole.findFirst({
      where: { role: { name: ROLE_SUPER_ADMIN } },
    });
    expect(assignment?.userId).toBe(firstUser.id);
  });

  it("leaves no bootstrap residue after suite fixture reset", async () => {
    const email = `bootstrap-cleanup-${randomBytes(6).toString("hex")}@example.com`;
    await prisma.user.create({
      data: {
        email,
        emailVerified: new Date(),
        name: "Bootstrap Cleanup Candidate",
      },
    });

    await bootstrapSuperAdmin(prisma, {
      targetEmail: email,
      bootstrapSecret,
      actorNote: "cleanup_probe",
    });

    await resetIdentityIntegrationFixtures(prisma);

    expect(await prisma.bootstrapState.count()).toBe(0);
    expect(
      await prisma.userRole.count({
        where: { role: { name: ROLE_SUPER_ADMIN } },
      }),
    ).toBe(0);
    expect(await prisma.user.count()).toBe(0);
    expect(
      await prisma.auditEvent.count({
        where: { type: "SUPER_ADMIN_BOOTSTRAP" },
      }),
    ).toBe(0);
  });
});
