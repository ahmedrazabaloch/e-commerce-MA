import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { SessionKind, type PrismaClient } from "@/generated/prisma/client";
import { authorizeCatalogAdmin } from "@/modules/catalog/admin/authorize-catalog-admin";
import {
  ROLE_CUSTOMER,
  ROLE_STAFF,
  ROLE_SUPER_ADMIN,
} from "@/modules/identity/constants";
import { AuthorizationError } from "@/modules/identity/rbac/authorize";
import { seedRolesAndPermissions } from "@/modules/identity/rbac/seed-roles-and-permissions";
import { createAuthSessionControl } from "@/modules/identity/session/session-control";
import {
  createIntegrationTestPrismaClient,
  resetIdentityIntegrationFixtures,
} from "@/modules/identity/testing/integration-test-database";
import { authorizeHomepageAdmin } from "@/modules/storefront/hero/authorize-homepage-admin";

describe("authorizeHomepageAdmin (isolated integration)", () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    const created = await createIntegrationTestPrismaClient();
    prisma = created.prisma;
    await seedRolesAndPermissions(prisma);
  }, 120_000);

  afterAll(async () => {
    await resetIdentityIntegrationFixtures(prisma);
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await resetIdentityIntegrationFixtures(prisma);
    await seedRolesAndPermissions(prisma);
    const staffRole = await prisma.role.findUnique({
      where: { name: ROLE_STAFF },
    });
    if (staffRole) {
      await prisma.rolePermission.deleteMany({
        where: { roleId: staffRole.id },
      });
    }
  });

  async function createUser(emailPrefix: string) {
    return prisma.user.create({
      data: {
        email: `${emailPrefix}-${randomBytes(4).toString("hex")}@hero-admin.test`,
        emailVerified: new Date(),
        name: emailPrefix,
      },
    });
  }

  async function assignRole(userId: string, roleName: string) {
    const role = await prisma.role.findUniqueOrThrow({
      where: { name: roleName },
    });
    await prisma.userRole.create({ data: { userId, roleId: role.id } });
  }

  async function createVerifiedStaffMfa(userId: string) {
    await prisma.staffProfile.create({
      data: { userId, isActive: true },
    });
    await prisma.staffMfa.create({
      data: {
        userId,
        secretCiphertext: "ciphertext",
        secretNonce: "nonce",
        secretAuthTag: "tag",
        keyVersion: 1,
        verifiedAt: new Date(),
      },
    });
  }

  async function staffClaims(userId: string) {
    const control = await createAuthSessionControl(prisma, {
      userId,
      kind: SessionKind.STAFF,
    });
    return { sub: userId, sid: control.id, typ: "session" as const };
  }

  it("allows SUPER_ADMIN with seeded admin.homepage.manage", async () => {
    const user = await createUser("super-admin");
    await assignRole(user.id, ROLE_SUPER_ADMIN);
    await createVerifiedStaffMfa(user.id);
    const claims = await staffClaims(user.id);

    await expect(authorizeHomepageAdmin(prisma, claims)).resolves.toMatchObject(
      { actorUserId: user.id },
    );
  });

  it("denies STAFF without homepage permission", async () => {
    const user = await createUser("staff-none");
    await assignRole(user.id, ROLE_STAFF);
    await createVerifiedStaffMfa(user.id);
    const claims = await staffClaims(user.id);

    await expect(authorizeHomepageAdmin(prisma, claims)).rejects.toBeInstanceOf(
      AuthorizationError,
    );
  });

  it("denies customer sessions", async () => {
    const user = await createUser("customer");
    await assignRole(user.id, ROLE_CUSTOMER);
    const control = await createAuthSessionControl(prisma, {
      userId: user.id,
      kind: SessionKind.CUSTOMER,
    });

    await expect(
      authorizeHomepageAdmin(prisma, {
        sub: user.id,
        sid: control.id,
        typ: "session",
      }),
    ).rejects.toBeInstanceOf(AuthorizationError);
  });

  it("does not accept catalog.manage as a substitute for homepage.manage", async () => {
    const user = await createUser("catalog-only");
    await assignRole(user.id, ROLE_STAFF);
    await createVerifiedStaffMfa(user.id);

    const staffRole = await prisma.role.findUniqueOrThrow({
      where: { name: ROLE_STAFF },
    });
    for (const key of ["admin.access", "admin.catalog.manage"] as const) {
      const permission = await prisma.permission.findUniqueOrThrow({
        where: { key },
      });
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId: staffRole.id,
            permissionId: permission.id,
          },
        },
        create: { roleId: staffRole.id, permissionId: permission.id },
        update: {},
      });
    }

    const claims = await staffClaims(user.id);
    await expect(authorizeCatalogAdmin(prisma, claims)).resolves.toBeTruthy();
    await expect(authorizeHomepageAdmin(prisma, claims)).rejects.toBeInstanceOf(
      AuthorizationError,
    );
  });
});
