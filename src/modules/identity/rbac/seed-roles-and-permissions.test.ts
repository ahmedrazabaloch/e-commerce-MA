import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { PERMISSION_CATALOG } from "@/modules/identity/rbac/permissions-catalog";
import {
  APPROVED_PERMISSION_KEYS,
  seedRolesAndPermissions,
} from "@/modules/identity/rbac/seed-roles-and-permissions";
import { createSeedTestPrismaClient } from "@/modules/identity/rbac/seed-test-database";

async function snapshotRbac(prisma: PrismaClient) {
  const roles = await prisma.role.findMany({
    orderBy: { name: "asc" },
    select: { name: true, description: true },
  });
  const permissions = await prisma.permission.findMany({
    orderBy: { key: "asc" },
    select: { key: true, description: true },
  });
  const rolePermissions = await prisma.rolePermission.findMany({
    include: { role: true, permission: true },
  });
  const grants = rolePermissions
    .map((row) => `${row.role.name}:${row.permission.key}`)
    .sort();

  return { roles, permissions, grants };
}

describe("seedRolesAndPermissions (isolated PostgreSQL)", () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    const client = await createSeedTestPrismaClient();
    prisma = client.prisma;
  }, 120_000);

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  beforeEach(async () => {
    await prisma.rolePermission.deleteMany();
    await prisma.userRole.deleteMany();
    await prisma.staffProfile.deleteMany();
    await prisma.user.deleteMany();
    await prisma.permission.deleteMany();
    await prisma.role.deleteMany();
  });

  it("is idempotent across two consecutive runs", async () => {
    const first = await seedRolesAndPermissions(prisma);
    const afterFirst = await snapshotRbac(prisma);
    const second = await seedRolesAndPermissions(prisma);
    const afterSecond = await snapshotRbac(prisma);

    expect(second).toEqual(first);
    expect(afterSecond).toEqual(afterFirst);
  });

  it("grants SUPER_ADMIN exactly the approved catalog permissions", async () => {
    const result = await seedRolesAndPermissions(prisma);

    expect(APPROVED_PERMISSION_KEYS).toHaveLength(11);
    expect(PERMISSION_CATALOG.map((item) => item.key)).toEqual([
      "admin.access",
      "admin.users.read",
      "admin.users.manage",
      "admin.catalog.manage",
      "admin.homepage.manage",
      "admin.appointments.manage",
      "admin.quotations.manage",
      "admin.newsletter.manage",
      "admin.orders.read",
      "admin.orders.manage",
      "admin.audit.read",
    ]);
    expect(result.superAdminPermissionKeys).toEqual(
      [...APPROVED_PERMISSION_KEYS].sort(),
    );

    const grants = await prisma.rolePermission.findMany({
      where: { role: { name: "SUPER_ADMIN" } },
      include: { permission: true },
    });
    expect(grants.map((g) => g.permission.key).sort()).toEqual(
      [...APPROVED_PERMISSION_KEYS].sort(),
    );
  });

  it("does not grant a manually inserted non-catalog permission to SUPER_ADMIN", async () => {
    await seedRolesAndPermissions(prisma);

    await prisma.permission.create({
      data: {
        key: "admin.experimental.danger",
        description: "Should never auto-grant to SUPER_ADMIN",
      },
    });

    await seedRolesAndPermissions(prisma);

    const experimental = await prisma.permission.findUniqueOrThrow({
      where: { key: "admin.experimental.danger" },
    });
    const link = await prisma.rolePermission.findFirst({
      where: {
        permissionId: experimental.id,
        role: { name: "SUPER_ADMIN" },
      },
    });
    expect(link).toBeNull();
    expect(await prisma.permission.count()).toBe(
      APPROVED_PERMISSION_KEYS.length + 1,
    );
  });

  it("removes existing non-catalog SUPER_ADMIN relationships on reconciliation", async () => {
    await seedRolesAndPermissions(prisma);

    const superAdmin = await prisma.role.findUniqueOrThrow({
      where: { name: "SUPER_ADMIN" },
    });
    const orphan = await prisma.permission.create({
      data: {
        key: "admin.legacy.orphan",
        description: "Legacy grant to remove from SUPER_ADMIN only",
      },
    });
    await prisma.rolePermission.create({
      data: {
        roleId: superAdmin.id,
        permissionId: orphan.id,
      },
    });

    expect(
      await prisma.rolePermission.count({
        where: { roleId: superAdmin.id },
      }),
    ).toBe(APPROVED_PERMISSION_KEYS.length + 1);

    await seedRolesAndPermissions(prisma);

    expect(
      await prisma.rolePermission.count({
        where: { roleId: superAdmin.id },
      }),
    ).toBe(APPROVED_PERMISSION_KEYS.length);

    expect(
      await prisma.permission.findUnique({
        where: { key: "admin.legacy.orphan" },
      }),
    ).not.toBeNull();
  });

  it("does not create default RolePermission rows for STAFF or CUSTOMER", async () => {
    await seedRolesAndPermissions(prisma);

    const staffGrants = await prisma.rolePermission.count({
      where: { role: { name: "STAFF" } },
    });
    const customerGrants = await prisma.rolePermission.count({
      where: { role: { name: "CUSTOMER" } },
    });

    expect(staffGrants).toBe(0);
    expect(customerGrants).toBe(0);
  });

  it("grants admin.homepage.manage to SUPER_ADMIN only and never escalates STAFF", async () => {
    await seedRolesAndPermissions(prisma);

    const homepageManage = await prisma.permission.findUniqueOrThrow({
      where: { key: "admin.homepage.manage" },
    });

    const superAdminLink = await prisma.rolePermission.findFirst({
      where: {
        permissionId: homepageManage.id,
        role: { name: "SUPER_ADMIN" },
      },
    });
    const staffLink = await prisma.rolePermission.findFirst({
      where: {
        permissionId: homepageManage.id,
        role: { name: "STAFF" },
      },
    });

    expect(superAdminLink).not.toBeNull();
    expect(staffLink).toBeNull();

    await seedRolesAndPermissions(prisma);

    expect(
      await prisma.rolePermission.count({
        where: {
          permissionId: homepageManage.id,
          role: { name: "SUPER_ADMIN" },
        },
      }),
    ).toBe(1);
    expect(
      await prisma.rolePermission.count({
        where: {
          permissionId: homepageManage.id,
          role: { name: "STAFF" },
        },
      }),
    ).toBe(0);
  });

  it("grants admin.appointments.manage to SUPER_ADMIN only and never escalates STAFF", async () => {
    await seedRolesAndPermissions(prisma);

    const appointmentsManage = await prisma.permission.findUniqueOrThrow({
      where: { key: "admin.appointments.manage" },
    });

    const superAdminLink = await prisma.rolePermission.findFirst({
      where: {
        permissionId: appointmentsManage.id,
        role: { name: "SUPER_ADMIN" },
      },
    });
    const staffLink = await prisma.rolePermission.findFirst({
      where: {
        permissionId: appointmentsManage.id,
        role: { name: "STAFF" },
      },
    });

    expect(superAdminLink).not.toBeNull();
    expect(staffLink).toBeNull();

    await seedRolesAndPermissions(prisma);

    expect(
      await prisma.rolePermission.count({
        where: {
          permissionId: appointmentsManage.id,
          role: { name: "SUPER_ADMIN" },
        },
      }),
    ).toBe(1);
    expect(
      await prisma.rolePermission.count({
        where: {
          permissionId: appointmentsManage.id,
          role: { name: "STAFF" },
        },
      }),
    ).toBe(0);
  });

  it("grants admin.quotations.manage to SUPER_ADMIN only and never escalates STAFF", async () => {
    await seedRolesAndPermissions(prisma);

    const quotationsManage = await prisma.permission.findUniqueOrThrow({
      where: { key: "admin.quotations.manage" },
    });

    const superAdminLink = await prisma.rolePermission.findFirst({
      where: {
        permissionId: quotationsManage.id,
        role: { name: "SUPER_ADMIN" },
      },
    });
    const staffLink = await prisma.rolePermission.findFirst({
      where: {
        permissionId: quotationsManage.id,
        role: { name: "STAFF" },
      },
    });

    expect(superAdminLink).not.toBeNull();
    expect(staffLink).toBeNull();

    await seedRolesAndPermissions(prisma);

    expect(
      await prisma.rolePermission.count({
        where: {
          permissionId: quotationsManage.id,
          role: { name: "SUPER_ADMIN" },
        },
      }),
    ).toBe(1);
    expect(
      await prisma.rolePermission.count({
        where: {
          permissionId: quotationsManage.id,
          role: { name: "STAFF" },
        },
      }),
    ).toBe(0);
  });

  it("grants admin.newsletter.manage to SUPER_ADMIN only and never escalates STAFF", async () => {
    await seedRolesAndPermissions(prisma);

    const newsletterManage = await prisma.permission.findUniqueOrThrow({
      where: { key: "admin.newsletter.manage" },
    });

    const superAdminLink = await prisma.rolePermission.findFirst({
      where: {
        permissionId: newsletterManage.id,
        role: { name: "SUPER_ADMIN" },
      },
    });
    const staffLink = await prisma.rolePermission.findFirst({
      where: {
        permissionId: newsletterManage.id,
        role: { name: "STAFF" },
      },
    });

    expect(superAdminLink).not.toBeNull();
    expect(staffLink).toBeNull();

    await seedRolesAndPermissions(prisma);

    expect(
      await prisma.rolePermission.count({
        where: {
          permissionId: newsletterManage.id,
          role: { name: "SUPER_ADMIN" },
        },
      }),
    ).toBe(1);
    expect(
      await prisma.rolePermission.count({
        where: {
          permissionId: newsletterManage.id,
          role: { name: "STAFF" },
        },
      }),
    ).toBe(0);
  });

  it("preserves manually assigned STAFF and CUSTOMER permissions", async () => {
    await seedRolesAndPermissions(prisma);

    const staff = await prisma.role.findUniqueOrThrow({
      where: { name: "STAFF" },
    });
    const customer = await prisma.role.findUniqueOrThrow({
      where: { name: "CUSTOMER" },
    });
    const access = await prisma.permission.findUniqueOrThrow({
      where: { key: "admin.access" },
    });
    const ordersRead = await prisma.permission.findUniqueOrThrow({
      where: { key: "admin.orders.read" },
    });

    await prisma.rolePermission.create({
      data: { roleId: staff.id, permissionId: access.id },
    });
    await prisma.rolePermission.create({
      data: { roleId: customer.id, permissionId: ordersRead.id },
    });

    await seedRolesAndPermissions(prisma);

    expect(
      await prisma.rolePermission.count({
        where: { roleId: staff.id, permissionId: access.id },
      }),
    ).toBe(1);
    expect(
      await prisma.rolePermission.count({
        where: { roleId: customer.id, permissionId: ordersRead.id },
      }),
    ).toBe(1);
  });

  it("does not create User, UserRole, or StaffProfile records", async () => {
    const before = {
      users: await prisma.user.count(),
      userRoles: await prisma.userRole.count(),
      staffProfiles: await prisma.staffProfile.count(),
    };

    await seedRolesAndPermissions(prisma);

    expect(await prisma.user.count()).toBe(before.users);
    expect(await prisma.userRole.count()).toBe(before.userRoles);
    expect(await prisma.staffProfile.count()).toBe(before.staffProfiles);
    expect(before.users).toBe(0);
    expect(before.userRoles).toBe(0);
    expect(before.staffProfiles).toBe(0);
  });

  it("rolls back the entire seed when a mid-transaction failure is injected", async () => {
    await expect(
      seedRolesAndPermissions(prisma, { injectFailureAfter: "permissions" }),
    ).rejects.toThrow(/Simulated seed failure after permissions upsert/);

    expect(await prisma.role.count()).toBe(0);
    expect(await prisma.permission.count()).toBe(0);
    expect(await prisma.rolePermission.count()).toBe(0);

    await seedRolesAndPermissions(prisma);
    expect(await prisma.role.count()).toBe(3);
    expect(await prisma.permission.count()).toBe(
      APPROVED_PERMISSION_KEYS.length,
    );

    await expect(
      seedRolesAndPermissions(prisma, { injectFailureAfter: "grants" }),
    ).rejects.toThrow(/Simulated seed failure after Super Admin grant/);

    // Prior successful commit remains; failed reconciliation attempt rolled back.
    expect(await prisma.role.count()).toBe(3);
    expect(await prisma.permission.count()).toBe(
      APPROVED_PERMISSION_KEYS.length,
    );
    expect(
      await prisma.rolePermission.count({
        where: { role: { name: "SUPER_ADMIN" } },
      }),
    ).toBe(APPROVED_PERMISSION_KEYS.length);
  });
});
