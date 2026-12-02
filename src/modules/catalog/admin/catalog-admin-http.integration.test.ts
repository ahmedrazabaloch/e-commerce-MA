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
import { ROLE_STAFF } from "@/modules/identity/constants";
import { seedRolesAndPermissions } from "@/modules/identity/rbac/seed-roles-and-permissions";
import { createAuthSessionControl } from "@/modules/identity/session/session-control";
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

describe("catalog admin HTTP route authorization", () => {
  let prisma: PrismaClient;
  let GET: typeof import("@/app/api/admin/catalog/products/route").GET;
  let POST: typeof import("@/app/api/admin/catalog/products/route").POST;

  beforeAll(async () => {
    const client = await createIntegrationTestPrismaClient();
    prisma = client.prisma;
    await seedRolesAndPermissions(prisma);
    ({ GET, POST } = await import("@/app/api/admin/catalog/products/route"));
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
    process.env.ADMIN_CATALOG_ALLOWED_ORIGINS = "http://localhost:3000";
  });

  async function authorizeStaff() {
    const user = await prisma.user.create({
      data: {
        email: `http-staff-${randomBytes(4).toString("hex")}@catalog-admin.test`,
        emailVerified: new Date(),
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
      user: { id: user.id },
      sid: control.id,
      typ: "session",
      expires: new Date(Date.now() + 60_000).toISOString(),
    });
    return user;
  }

  it("returns private no-store cache headers and authorizes GET listing", async () => {
    await authorizeStaff();
    const response = await GET(
      new Request("http://localhost:3000/api/admin/catalog/products"),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const body = (await response.json()) as { ok: boolean; data: unknown[] };
    expect(body.ok).toBe(true);
    expect(body.data).toEqual([]);
  });

  it("rejects unauthenticated GET requests", async () => {
    authMock.mockResolvedValue(null);
    const response = await GET(
      new Request("http://localhost:3000/api/admin/catalog/products"),
    );
    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("rejects cookie mutations without an allowlisted Origin", async () => {
    await authorizeStaff();
    const response = await POST(
      new Request("http://localhost:3000/api/admin/catalog/products", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          slug: "blocked",
          name: "Blocked",
          description: "desc",
          categoryId: "x",
          pricingKind: "QUOTATION",
          availability: "AVAILABLE",
        }),
      }),
    );
    expect(response.status).toBe(403);
    const body = (await response.json()) as { ok: boolean; error: string };
    expect(body.ok).toBe(false);
    expect(body.error).toMatch(/origin/i);
  });

  it("validates status query parameters with Zod", async () => {
    await authorizeStaff();
    const response = await GET(
      new Request(
        "http://localhost:3000/api/admin/catalog/products?status=NOT_A_STATUS",
      ),
    );
    expect(response.status).toBe(400);
    const body = (await response.json()) as { ok: boolean; error: string };
    expect(body.ok).toBe(false);
    expect(body.error).toMatch(/status/i);
  });
});
