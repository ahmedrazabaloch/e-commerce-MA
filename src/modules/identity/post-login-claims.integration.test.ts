import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import {
  MFA_PENDING_TYP,
  ROLE_CUSTOMER,
  ROLE_STAFF,
  ROLE_SUPER_ADMIN,
} from "@/modules/identity/constants";
import { establishCustomerOrMfaPendingClaims } from "@/modules/identity/post-login-claims";
import { seedRolesAndPermissions } from "@/modules/identity/rbac/seed-roles-and-permissions";
import {
  createIntegrationTestPrismaClient,
  resetIdentityIntegrationFixtures,
} from "@/modules/identity/testing/integration-test-database";

describe("post-login claims (isolated PostgreSQL)", () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    const client = await createIntegrationTestPrismaClient();
    prisma = client.prisma;
    await seedRolesAndPermissions(prisma);
  }, 120_000);

  afterAll(async () => {
    if (prisma) {
      await resetIdentityIntegrationFixtures(prisma);
      await prisma.$disconnect();
    }
  });

  beforeEach(async () => {
    await resetIdentityIntegrationFixtures(prisma);
    await seedRolesAndPermissions(prisma);
  });

  it("assigns CUSTOMER only for first-time unaffiliated users", async () => {
    const user = await prisma.user.create({
      data: {
        email: `new-${randomBytes(4).toString("hex")}@claims.test`,
        emailVerified: new Date(),
      },
    });

    const claims = await establishCustomerOrMfaPendingClaims(prisma, user.id);
    expect(claims.typ).toBe("session");
    expect(claims.kind).toBe("CUSTOMER");
    expect(claims.sid).toBeTruthy();

    const roles = await prisma.userRole.findMany({
      where: { userId: user.id },
      include: { role: true },
    });
    expect(roles.map((row) => row.role.name)).toEqual([ROLE_CUSTOMER]);
    expect(roles.map((row) => row.role.name)).not.toContain(ROLE_STAFF);
    expect(roles.map((row) => row.role.name)).not.toContain(ROLE_SUPER_ADMIN);
  });

  it("keeps existing customer login without elevating roles", async () => {
    const user = await prisma.user.create({
      data: {
        email: `existing-${randomBytes(4).toString("hex")}@claims.test`,
        emailVerified: new Date(),
      },
    });
    const customer = await prisma.role.findUniqueOrThrow({
      where: { name: ROLE_CUSTOMER },
    });
    await prisma.userRole.create({
      data: { userId: user.id, roleId: customer.id },
    });

    const claims = await establishCustomerOrMfaPendingClaims(prisma, user.id);
    expect(claims.kind).toBe("CUSTOMER");

    const roles = await prisma.userRole.findMany({
      where: { userId: user.id },
      include: { role: true },
    });
    expect(roles).toHaveLength(1);
    expect(roles[0]?.role.name).toBe(ROLE_CUSTOMER);
  });

  it("routes staff into MFA-pending without granting admin session", async () => {
    const user = await prisma.user.create({
      data: {
        email: `staff-${randomBytes(4).toString("hex")}@claims.test`,
        emailVerified: new Date(),
      },
    });
    const staff = await prisma.role.findUniqueOrThrow({
      where: { name: ROLE_STAFF },
    });
    await prisma.userRole.create({
      data: { userId: user.id, roleId: staff.id },
    });
    await prisma.staffProfile.create({
      data: { userId: user.id, isActive: true },
    });

    const claims = await establishCustomerOrMfaPendingClaims(prisma, user.id);
    expect(claims.typ).toBe(MFA_PENDING_TYP);
    expect(claims.challengeId).toBeTruthy();
    expect(claims.sid).toBeUndefined();
    expect(claims.kind).toBeUndefined();
  });
});
