import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  AuditEventType,
  SessionKind,
  type PrismaClient,
} from "@/generated/prisma/client";
import {
  adminCreateCategory,
  adminCreateProduct,
  adminListProducts,
  adminPublishProduct,
  adminUpdateProduct,
} from "@/modules/catalog/admin/operations";
import { omitClientActorFields } from "@/modules/catalog/admin/authorize-catalog-admin";
import { mapCatalogAdminError } from "@/modules/catalog/admin/result";
import { resetCatalogIntegrationFixtures } from "@/modules/catalog/testing/reset-catalog-fixtures";
import {
  MFA_PENDING_TYP,
  ROLE_CUSTOMER,
  ROLE_STAFF,
  ROLE_SUPER_ADMIN,
} from "@/modules/identity/constants";
import { AuthorizationError } from "@/modules/identity/rbac/authorize";
import { seedRolesAndPermissions } from "@/modules/identity/rbac/seed-roles-and-permissions";
import {
  createAuthSessionControl,
  revokeAuthSessionControl,
} from "@/modules/identity/session/session-control";
import {
  createIntegrationTestPrismaClient,
  resetIdentityIntegrationFixtures,
} from "@/modules/identity/testing/integration-test-database";

describe("catalog admin authorization (isolated PostgreSQL)", () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    const client = await createIntegrationTestPrismaClient();
    prisma = client.prisma;
    await seedRolesAndPermissions(prisma);
  }, 120_000);

  afterAll(async () => {
    if (prisma) {
      await resetCatalogIntegrationFixtures(prisma);
      await resetIdentityIntegrationFixtures(prisma);
      await prisma.$disconnect();
    }
  });

  beforeEach(async () => {
    await resetCatalogIntegrationFixtures(prisma);
    await resetIdentityIntegrationFixtures(prisma);
    await seedRolesAndPermissions(prisma);
    // Keep STAFF least-privilege: clear any prior test grants on STAFF.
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
        email: `${emailPrefix}-${randomBytes(4).toString("hex")}@catalog-admin.test`,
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

  async function grantStaffCatalogPermission(userId: string) {
    await assignRole(userId, ROLE_STAFF);
    const staffRole = await prisma.role.findUniqueOrThrow({
      where: { name: ROLE_STAFF },
    });
    const permission = await prisma.permission.findUniqueOrThrow({
      where: { key: "admin.catalog.manage" },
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

  async function authorizedStaff() {
    const user = await createUser("staff-ok");
    await grantStaffCatalogPermission(user.id);
    await createVerifiedStaffMfa(user.id);
    const claims = await staffClaims(user.id);
    return { user, claims };
  }

  it("denies unauthenticated requests", async () => {
    await expect(adminListProducts(prisma, {})).rejects.toBeInstanceOf(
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
      adminListProducts(prisma, {
        sub: user.id,
        sid: control.id,
        typ: "session",
      }),
    ).rejects.toThrow(/Staff session required/);
  });

  it("denies MFA-pending sessions", async () => {
    const user = await createUser("mfa-pending");
    await grantStaffCatalogPermission(user.id);
    await prisma.staffProfile.create({
      data: { userId: user.id, isActive: true },
    });

    await expect(
      adminListProducts(prisma, {
        sub: user.id,
        typ: MFA_PENDING_TYP,
        challengeId: "challenge",
      }),
    ).rejects.toThrow(/MFA challenge tokens/);
  });

  it("denies inactive staff profiles", async () => {
    const user = await createUser("inactive");
    await grantStaffCatalogPermission(user.id);
    await prisma.staffProfile.create({
      data: { userId: user.id, isActive: false, deactivatedAt: new Date() },
    });
    await prisma.staffMfa.create({
      data: {
        userId: user.id,
        secretCiphertext: "c",
        secretNonce: "n",
        secretAuthTag: "t",
        keyVersion: 1,
        verifiedAt: new Date(),
      },
    });
    const claims = await staffClaims(user.id);

    await expect(adminListProducts(prisma, claims)).rejects.toThrow(
      /Active staff profile/,
    );
  });

  it("denies unverified MFA enrollment", async () => {
    const user = await createUser("unverified-mfa");
    await grantStaffCatalogPermission(user.id);
    await prisma.staffProfile.create({
      data: { userId: user.id, isActive: true },
    });
    await prisma.staffMfa.create({
      data: {
        userId: user.id,
        secretCiphertext: "c",
        secretNonce: "n",
        secretAuthTag: "t",
        keyVersion: 1,
        verifiedAt: null,
      },
    });
    const claims = await staffClaims(user.id);

    await expect(adminListProducts(prisma, claims)).rejects.toThrow(
      /Verified staff MFA/,
    );
  });

  it("denies staff missing admin.catalog.manage", async () => {
    const user = await createUser("no-perm");
    await assignRole(user.id, ROLE_STAFF);
    await createVerifiedStaffMfa(user.id);
    const claims = await staffClaims(user.id);

    await expect(adminListProducts(prisma, claims)).rejects.toThrow(
      /Missing permission: admin.catalog.manage/,
    );
  });

  it("allows authorized staff and Super Admin under RBAC rules", async () => {
    const staff = await authorizedStaff();
    const listed = await adminListProducts(prisma, staff.claims);
    expect(listed).toEqual([]);

    const superUser = await createUser("super");
    await assignRole(superUser.id, ROLE_SUPER_ADMIN);
    await createVerifiedStaffMfa(superUser.id);
    const superClaims = await staffClaims(superUser.id);

    const category = await adminCreateCategory(prisma, superClaims, {
      slug: `cat-${randomBytes(3).toString("hex")}`,
      name: "Admin Cat",
      actorUserId: "forged-should-be-ignored",
    });

    expect(category.name).toBe("Admin Cat");
  });

  it("ignores forged actorUserId and records audit against session actor", async () => {
    const staff = await authorizedStaff();
    const forgedActor = await createUser("forged-actor");

    const category = await adminCreateCategory(prisma, staff.claims, {
      slug: `forge-${randomBytes(3).toString("hex")}`,
      name: "Forge Test",
      actorUserId: forgedActor.id,
      role: ROLE_SUPER_ADMIN,
      userId: forgedActor.id,
    });

    const product = await adminCreateProduct(prisma, staff.claims, {
      slug: `prod-${randomBytes(3).toString("hex")}`,
      name: "Forged Actor Product",
      description: "desc",
      categoryId: category.id,
      pricingKind: "FIXED",
      pricePaisa: "1500",
      availability: "AVAILABLE",
      actorUserId: forgedActor.id,
    });

    expect(product.createdByUserId).toBe(staff.user.id);
    expect(product.createdByUserId).not.toBe(forgedActor.id);
    expect(product.pricePaisa).toBe("1500");
    expect(() => JSON.stringify(product)).not.toThrow();

    const audit = await prisma.auditEvent.findFirst({
      where: {
        type: AuditEventType.CATALOG_PRODUCT_CREATED,
        actorUserId: staff.user.id,
      },
    });
    expect(audit).not.toBeNull();
  });

  it("rejects invalid inputs and invalid lifecycle transitions for authorized staff", async () => {
    const staff = await authorizedStaff();
    const category = await adminCreateCategory(prisma, staff.claims, {
      slug: `life-${randomBytes(3).toString("hex")}`,
      name: "Lifecycle",
    });
    const product = await adminCreateProduct(prisma, staff.claims, {
      slug: `life-prod-${randomBytes(3).toString("hex")}`,
      name: "Lifecycle Product",
      description: "desc",
      categoryId: category.id,
      pricingKind: "QUOTATION",
      availability: "AVAILABLE",
    });

    await expect(
      adminUpdateProduct(prisma, staff.claims, {
        productId: product.id,
        status: "PUBLISHED",
      }),
    ).rejects.toThrow();

    await expect(
      adminPublishProduct(prisma, staff.claims, "missing-id"),
    ).rejects.toThrow(/not found/i);

    const published = await adminPublishProduct(
      prisma,
      staff.claims,
      product.id,
    );
    expect(published.status).toBe("PUBLISHED");
    expect(published.publishedAt).toBeInstanceOf(Date);

    const publishAudit = await prisma.auditEvent.count({
      where: {
        type: AuditEventType.CATALOG_PRODUCT_PUBLISHED,
        actorUserId: staff.user.id,
      },
    });
    expect(publishAudit).toBe(1);
  });

  it("rejects revoked staff sessions", async () => {
    const staff = await authorizedStaff();
    await revokeAuthSessionControl(prisma, staff.claims.sid!, "test-revoke");

    await expect(adminListProducts(prisma, staff.claims)).rejects.toThrow(
      /revoked/i,
    );
  });

  it("rejects expired staff sessions", async () => {
    const staff = await authorizedStaff();
    await prisma.authSessionControl.update({
      where: { id: staff.claims.sid! },
      data: { absoluteExpiresAt: new Date(Date.now() - 1_000) },
    });

    await expect(adminListProducts(prisma, staff.claims)).rejects.toThrow(
      /expired/i,
    );
  });

  it("maps authorization failures without leaking internals", () => {
    const mapped = mapCatalogAdminError(
      new AuthorizationError("Missing permission: admin.catalog.manage"),
    );
    expect(mapped.ok).toBe(false);
    if (!mapped.ok) {
      expect(mapped.httpStatus).toBe(403);
      expect(mapped.error).not.toMatch(/stack|prisma|password/i);
    }
  });

  it("strips client actor forgery fields before domain calls", () => {
    const cleaned = omitClientActorFields({
      name: "Keep",
      actorUserId: "forged",
      role: "SUPER_ADMIN",
      roles: ["SUPER_ADMIN"],
      permissions: ["admin.catalog.manage"],
      userId: "forged-user",
      slug: "keep-slug",
    });
    expect(cleaned).toEqual({ name: "Keep", slug: "keep-slug" });
  });
});
