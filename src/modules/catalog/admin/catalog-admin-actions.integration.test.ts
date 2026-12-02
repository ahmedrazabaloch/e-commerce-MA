import { randomBytes } from "node:crypto";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { SessionKind, type PrismaClient } from "@/generated/prisma/client";
import { resetCatalogIntegrationFixtures } from "@/modules/catalog/testing/reset-catalog-fixtures";
import { MFA_PENDING_TYP, ROLE_STAFF } from "@/modules/identity/constants";
import { seedRolesAndPermissions } from "@/modules/identity/rbac/seed-roles-and-permissions";
import {
  createAuthSessionControl,
  revokeAuthSessionControl,
} from "@/modules/identity/session/session-control";
import {
  createIntegrationTestPrismaClient,
  resetIdentityIntegrationFixtures,
} from "@/modules/identity/testing/integration-test-database";

const authMock = vi.fn();
const getPrismaClientMock = vi.fn();

vi.mock("@/modules/identity/auth", () => ({
  auth: (...args: unknown[]) => authMock(...args),
}));

vi.mock("@/lib/db", async () => {
  const actual = await vi.importActual<typeof import("@/lib/db")>("@/lib/db");
  return {
    ...actual,
    getPrismaClient: (...args: unknown[]) => getPrismaClientMock(...args),
  };
});

describe("catalog admin Server Actions (Auth.js session resolution)", () => {
  let prisma: PrismaClient;
  let listProductsAdminAction: typeof import("./actions").listProductsAdminAction;
  let createCategoryAdminAction: typeof import("./actions").createCategoryAdminAction;

  beforeAll(async () => {
    const client = await createIntegrationTestPrismaClient();
    prisma = client.prisma;
    await seedRolesAndPermissions(prisma);
    ({ listProductsAdminAction, createCategoryAdminAction } =
      await import("@/modules/catalog/admin/actions"));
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
    const staffRole = await prisma.role.findUnique({
      where: { name: ROLE_STAFF },
    });
    if (staffRole) {
      await prisma.rolePermission.deleteMany({
        where: { roleId: staffRole.id },
      });
    }
    authMock.mockReset();
    getPrismaClientMock.mockReset();
    getPrismaClientMock.mockReturnValue(prisma);
  });

  async function authorizedStaffSession() {
    const user = await prisma.user.create({
      data: {
        email: `action-staff-${randomBytes(4).toString("hex")}@catalog-admin.test`,
        emailVerified: new Date(),
        name: "Action Staff",
      },
    });
    const staffRole = await prisma.role.findUniqueOrThrow({
      where: { name: ROLE_STAFF },
    });
    const permission = await prisma.permission.findUniqueOrThrow({
      where: { key: "admin.catalog.manage" },
    });
    await prisma.userRole.create({
      data: { userId: user.id, roleId: staffRole.id },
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
        verifiedAt: new Date(),
      },
    });
    const control = await createAuthSessionControl(prisma, {
      userId: user.id,
      kind: SessionKind.STAFF,
    });
    authMock.mockResolvedValue({
      user: { id: user.id, email: user.email },
      sid: control.id,
      typ: "session",
      expires: new Date(Date.now() + 60_000).toISOString(),
    });
    return { user, control };
  }

  it("rejects unauthenticated Auth.js sessions", async () => {
    authMock.mockResolvedValue(null);
    const result = await listProductsAdminAction();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("UNAUTHORIZED");
      expect(result.httpStatus).toBe(401);
    }
  });

  it("rejects MFA-pending Auth.js sessions from Server Actions", async () => {
    const user = await prisma.user.create({
      data: {
        email: `mfa-pending-${randomBytes(4).toString("hex")}@catalog-admin.test`,
        emailVerified: new Date(),
      },
    });
    authMock.mockResolvedValue({
      user: { id: user.id },
      typ: MFA_PENDING_TYP,
      challengeId: "challenge",
      expires: new Date(Date.now() + 60_000).toISOString(),
    });

    const result = await listProductsAdminAction();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("UNAUTHORIZED");
    }
  });

  it("rejects revoked Auth.js-backed staff sessions", async () => {
    const { control } = await authorizedStaffSession();
    await revokeAuthSessionControl(prisma, control.id, "action-test-revoke");

    const result = await listProductsAdminAction();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("UNAUTHORIZED");
      expect(result.error).toMatch(/revoked|authentication/i);
    }
  });

  it("rejects expired Auth.js-backed staff sessions", async () => {
    const { control } = await authorizedStaffSession();
    await prisma.authSessionControl.update({
      where: { id: control.id },
      data: { absoluteExpiresAt: new Date(Date.now() - 5_000) },
    });

    const result = await listProductsAdminAction();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("UNAUTHORIZED");
      expect(result.error).toMatch(/expired|authentication/i);
    }
  });

  it("allows authorized staff mutations through Server Actions", async () => {
    await authorizedStaffSession();
    const slug = `action-cat-${randomBytes(3).toString("hex")}`;
    const result = await createCategoryAdminAction({
      slug,
      name: "Action Category",
      sortOrder: 3,
      actorUserId: "forged-actor",
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.slug).toBe(slug);
      expect(result.data.sortOrder).toBe(3);
    }
  });
});
