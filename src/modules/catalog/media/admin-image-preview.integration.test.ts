import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import sharp from "sharp";
import { SessionKind, type PrismaClient } from "@/generated/prisma/client";
import {
  adminCreateCategory,
  adminCreateProduct,
} from "@/modules/catalog/admin/operations";
import { adminUploadProductImage } from "@/modules/catalog/admin/image-operations";
import { ROLE_STAFF } from "@/modules/identity/constants";
import { seedRolesAndPermissions } from "@/modules/identity/rbac/seed-roles-and-permissions";
import { createAuthSessionControl } from "@/modules/identity/session/session-control";
import {
  createIntegrationTestPrismaClient,
  resetIdentityIntegrationFixtures,
} from "@/modules/identity/testing/integration-test-database";
import { resetCatalogIntegrationFixtures } from "@/modules/catalog/testing/reset-catalog-fixtures";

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

describe("admin product image preview HTTP authorization", () => {
  let prisma: PrismaClient;
  let mediaRoot: string;
  let previousMediaRoot: string | undefined;
  let GET: typeof import("@/app/api/admin/catalog/products/[productId]/images/[imageId]/[variant]/route").GET;

  beforeAll(async () => {
    previousMediaRoot = process.env.MEDIA_ROOT;
    mediaRoot = await mkdtemp(path.join(os.tmpdir(), "ma-admin-preview-"));
    process.env.MEDIA_ROOT = mediaRoot;

    const client = await createIntegrationTestPrismaClient();
    prisma = client.prisma;
    await seedRolesAndPermissions(prisma);
    ({ GET } =
      await import("@/app/api/admin/catalog/products/[productId]/images/[imageId]/[variant]/route"));
  }, 120_000);

  afterAll(async () => {
    if (previousMediaRoot === undefined) {
      delete process.env.MEDIA_ROOT;
    } else {
      process.env.MEDIA_ROOT = previousMediaRoot;
    }
    await rm(mediaRoot, { recursive: true, force: true });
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

  async function authorizeStaff() {
    const user = await prisma.user.create({
      data: {
        email: `preview-staff-${randomBytes(4).toString("hex")}@media.test`,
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
    return {
      user,
      claims: { sub: user.id, sid: control.id, typ: "session" as const },
    };
  }

  async function makeJpeg(): Promise<Buffer> {
    return sharp({
      create: {
        width: 64,
        height: 64,
        channels: 3,
        background: { r: 10, g: 20, b: 30 },
      },
    })
      .jpeg()
      .toBuffer();
  }

  it("rejects unauthenticated admin preview requests", async () => {
    authMock.mockResolvedValue(null);
    const response = await GET(
      new Request(
        "http://localhost:3000/api/admin/catalog/products/x/images/y/webp",
      ),
      {
        params: Promise.resolve({
          productId: "productid01",
          imageId: "imageid01xxxx",
          variant: "webp",
        }),
      },
    );
    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("serves authenticated admin webp previews", async () => {
    const { claims } = await authorizeStaff();
    const category = await adminCreateCategory(prisma, claims, {
      slug: `cat-${randomBytes(3).toString("hex")}`,
      name: "Preview Cat",
    });
    const product = await adminCreateProduct(prisma, claims, {
      slug: `prod-${randomBytes(3).toString("hex")}`,
      name: "Preview Product",
      description: "preview",
      categoryId: category.id,
      pricingKind: "QUOTATION",
      availability: "MADE_TO_ORDER",
      sizes: ["M"],
    });
    const image = await adminUploadProductImage(prisma, claims, {
      productId: product.id,
      bytes: await makeJpeg(),
    });

    const response = await GET(
      new Request(
        `http://localhost:3000/api/admin/catalog/products/${product.id}/images/${image.id}/webp`,
      ),
      {
        params: Promise.resolve({
          productId: product.id,
          imageId: image.id,
          variant: "webp",
        }),
      },
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/webp");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });
});
