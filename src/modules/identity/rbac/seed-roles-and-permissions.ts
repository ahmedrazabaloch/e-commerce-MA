import type { PrismaClient, Prisma } from "@/generated/prisma/client";
import { PERMISSION_CATALOG } from "@/modules/identity/rbac/permissions-catalog";

export type SeedTransactionClient = Prisma.TransactionClient;

export const SEED_ROLE_DEFINITIONS = [
  {
    name: "SUPER_ADMIN",
    description:
      "Full operational control. Assigned only via invite/provisioning.",
  },
  {
    name: "STAFF",
    description: "Least-privilege staff access. Assigned only via invite.",
  },
  {
    name: "CUSTOMER",
    description: "Registered customer account.",
  },
] as const;

export const APPROVED_PERMISSION_KEYS = PERMISSION_CATALOG.map(
  (permission) => permission.key,
);

export interface SeedRolesAndPermissionsOptions {
  /**
   * Test-only fault injection point. Production seed never sets this.
   * Throws after the named stage to verify transactional rollback.
   */
  injectFailureAfter?: "roles" | "permissions" | "grants";
}

export interface SeedRolesAndPermissionsResult {
  roleNames: string[];
  permissionKeys: string[];
  superAdminPermissionKeys: string[];
}

async function seedRolesAndPermissionsInTransaction(
  tx: SeedTransactionClient,
  options?: SeedRolesAndPermissionsOptions,
): Promise<SeedRolesAndPermissionsResult> {
  for (const role of SEED_ROLE_DEFINITIONS) {
    await tx.role.upsert({
      where: { name: role.name },
      create: {
        name: role.name,
        description: role.description,
      },
      update: { description: role.description },
    });
  }

  if (options?.injectFailureAfter === "roles") {
    throw new Error("Simulated seed failure after roles upsert.");
  }

  for (const permission of PERMISSION_CATALOG) {
    await tx.permission.upsert({
      where: { key: permission.key },
      create: {
        key: permission.key,
        description: permission.description,
      },
      update: { description: permission.description },
    });
  }

  if (options?.injectFailureAfter === "permissions") {
    throw new Error("Simulated seed failure after permissions upsert.");
  }

  const superAdmin = await tx.role.findUniqueOrThrow({
    where: { name: "SUPER_ADMIN" },
  });

  const catalogPermissions = await tx.permission.findMany({
    where: { key: { in: [...APPROVED_PERMISSION_KEYS] } },
  });

  if (catalogPermissions.length !== APPROVED_PERMISSION_KEYS.length) {
    throw new Error(
      "Seed integrity error: approved catalog permissions were not fully upserted.",
    );
  }

  for (const permission of catalogPermissions) {
    await tx.rolePermission.upsert({
      where: {
        roleId_permissionId: {
          roleId: superAdmin.id,
          permissionId: permission.id,
        },
      },
      create: {
        roleId: superAdmin.id,
        permissionId: permission.id,
      },
      update: {},
    });
  }

  // Reconcile: drop SUPER_ADMIN links outside the approved catalog only.
  // Permission rows themselves are retained. STAFF/CUSTOMER grants are untouched.
  await tx.rolePermission.deleteMany({
    where: {
      roleId: superAdmin.id,
      permission: {
        key: { notIn: [...APPROVED_PERMISSION_KEYS] },
      },
    },
  });

  if (options?.injectFailureAfter === "grants") {
    throw new Error(
      "Simulated seed failure after Super Admin grant reconciliation.",
    );
  }

  const superAdminGrants = await tx.rolePermission.findMany({
    where: { roleId: superAdmin.id },
    include: { permission: true },
  });

  const superAdminPermissionKeys = superAdminGrants
    .map((grant) => grant.permission.key)
    .sort();

  return {
    roleNames: SEED_ROLE_DEFINITIONS.map((role) => role.name),
    permissionKeys: [...APPROVED_PERMISSION_KEYS],
    superAdminPermissionKeys,
  };
}

/**
 * Idempotent RBAC taxonomy seed.
 * - SUPER_ADMIN receives exactly PERMISSION_CATALOG keys
 * - STAFF / CUSTOMER receive no default RolePermission rows
 * - Never creates users, passwords, StaffProfile, or UserRole assignments
 */
export async function seedRolesAndPermissions(
  prisma: PrismaClient,
  options?: SeedRolesAndPermissionsOptions,
): Promise<SeedRolesAndPermissionsResult> {
  return prisma.$transaction(async (tx) =>
    seedRolesAndPermissionsInTransaction(tx, options),
  );
}
