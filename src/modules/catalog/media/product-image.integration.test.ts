import { randomBytes } from "node:crypto";
import { access, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import sharp from "sharp";
import { SessionKind, type PrismaClient } from "@/generated/prisma/client";
import {
  adminArchiveProduct,
  adminCreateCategory,
  adminCreateProduct,
  adminPublishProduct,
  adminUnpublishProduct,
} from "@/modules/catalog/admin/operations";
import {
  adminListProductImages,
  adminRemoveProductImage,
  adminReorderProductImages,
  adminReplaceProductImage,
  adminSetPrimaryProductImage,
  adminUploadProductImage,
} from "@/modules/catalog/admin/image-operations";
import { CatalogDomainError } from "@/modules/catalog/errors";
import { PRODUCT_IMAGE_MAX_COUNT } from "@/modules/catalog/media/constants";
import { resolveProductImageFile } from "@/modules/catalog/media/image-service";
import { processProductImageBuffer } from "@/modules/catalog/media/process";
import { resetCatalogIntegrationFixtures } from "@/modules/catalog/testing/reset-catalog-fixtures";
import {
  MFA_PENDING_TYP,
  ROLE_CUSTOMER,
  ROLE_STAFF,
} from "@/modules/identity/constants";
import { AuthorizationError } from "@/modules/identity/rbac/authorize";
import { seedRolesAndPermissions } from "@/modules/identity/rbac/seed-roles-and-permissions";
import { createAuthSessionControl } from "@/modules/identity/session/session-control";
import {
  createIntegrationTestPrismaClient,
  resetIdentityIntegrationFixtures,
} from "@/modules/identity/testing/integration-test-database";

describe("product image media (isolated PostgreSQL + filesystem)", () => {
  let prisma: PrismaClient;
  let mediaRoot: string;
  let previousMediaRoot: string | undefined;

  beforeAll(async () => {
    previousMediaRoot = process.env.MEDIA_ROOT;
    mediaRoot = await mkdtemp(path.join(os.tmpdir(), "ma-media-test-"));
    process.env.MEDIA_ROOT = mediaRoot;

    const client = await createIntegrationTestPrismaClient();
    prisma = client.prisma;
    await seedRolesAndPermissions(prisma);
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
  });

  async function createUser(prefix: string) {
    return prisma.user.create({
      data: {
        email: `${prefix}-${randomBytes(4).toString("hex")}@media.test`,
        emailVerified: new Date(),
      },
    });
  }

  async function authorizedStaff() {
    const user = await createUser("staff");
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
    return {
      user,
      claims: { sub: user.id, sid: control.id, typ: "session" as const },
    };
  }

  async function seedDraftProduct(claims: {
    sub: string;
    sid: string;
    typ: "session";
  }) {
    const category = await adminCreateCategory(prisma, claims, {
      slug: `cat-${randomBytes(3).toString("hex")}`,
      name: "Media Category",
    });
    return adminCreateProduct(prisma, claims, {
      slug: `prod-${randomBytes(3).toString("hex")}`,
      name: "Media Product",
      description: "For image tests",
      categoryId: category.id,
      pricingKind: "QUOTATION",
      availability: "MADE_TO_ORDER",
      sizes: ["M"],
    });
  }

  async function makeImage(
    format: "jpeg" | "png" | "webp",
    size = 80,
  ): Promise<Buffer> {
    const base = sharp({
      create: {
        width: size,
        height: size,
        channels: 3,
        background: { r: 40, g: 80, b: 120 },
      },
    });
    if (format === "jpeg") return base.jpeg().toBuffer();
    if (format === "png") return base.png().toBuffer();
    return base.webp().toBuffer();
  }

  it("uploads valid JPEG/PNG/WebP and sets the first image primary", async () => {
    const { claims } = await authorizedStaff();
    const product = await seedDraftProduct(claims);

    const jpeg = await adminUploadProductImage(prisma, claims, {
      productId: product.id,
      bytes: await makeImage("jpeg"),
    });
    expect(jpeg.isPrimary).toBe(true);

    const png = await adminUploadProductImage(prisma, claims, {
      productId: product.id,
      bytes: await makeImage("png"),
    });
    expect(png.isPrimary).toBe(false);

    const webp = await adminUploadProductImage(prisma, claims, {
      productId: product.id,
      bytes: await makeImage("webp"),
      makePrimary: true,
    });
    expect(webp.isPrimary).toBe(true);

    const listed = await adminListProductImages(prisma, claims, product.id);
    expect(listed).toHaveLength(3);
    expect(listed.filter((row) => row.isPrimary)).toHaveLength(1);
    expect(listed.every((row) => !("originalPath" in row))).toBe(true);
  });

  it("rejects invalid signature, HEIC, oversize, and malformed images", async () => {
    const { claims } = await authorizedStaff();
    const product = await seedDraftProduct(claims);

    await expect(
      adminUploadProductImage(prisma, claims, {
        productId: product.id,
        bytes: Buffer.from("fake-jpeg-bytes"),
      }),
    ).rejects.toBeInstanceOf(CatalogDomainError);

    const heic = Buffer.from([
      0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63,
      0x00, 0x00, 0x00, 0x00, 0x6d, 0x69, 0x66, 0x31, 0x68, 0x65, 0x69, 0x63,
    ]);
    await expect(
      adminUploadProductImage(prisma, claims, {
        productId: product.id,
        bytes: heic,
      }),
    ).rejects.toThrow(/HEIC|unsupported|Unrecognized/i);

    const huge = Buffer.alloc(15 * 1024 * 1024 + 8, 0xff);
    await expect(
      adminUploadProductImage(prisma, claims, {
        productId: product.id,
        bytes: huge,
      }),
    ).rejects.toThrow(/15 MB/i);

    const truncatedJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    await expect(
      processProductImageBuffer(truncatedJpeg),
    ).rejects.toBeInstanceOf(CatalogDomainError);
  });

  it("rolls back the database row when filesystem writes fail", async () => {
    const { claims } = await authorizedStaff();
    const product = await seedDraftProduct(claims);
    const blocker = path.join(mediaRoot, "products");

    // Block product media directory creation under MEDIA_ROOT.
    await rm(blocker, { recursive: true, force: true });
    await writeFile(blocker, "not-a-directory");
    try {
      await expect(
        adminUploadProductImage(prisma, claims, {
          productId: product.id,
          bytes: await makeImage("jpeg"),
        }),
      ).rejects.toBeTruthy();

      expect(
        await prisma.productImage.count({ where: { productId: product.id } }),
      ).toBe(0);
    } finally {
      await rm(blocker, { force: true });
    }
  });

  it("denies unauthenticated uploads", async () => {
    const { claims } = await authorizedStaff();
    const product = await seedDraftProduct(claims);

    await expect(
      adminUploadProductImage(
        prisma,
        {},
        {
          productId: product.id,
          bytes: await makeImage("jpeg"),
        },
      ),
    ).rejects.toBeInstanceOf(AuthorizationError);
  });

  it("enforces the 12-image maximum under concurrent uploads", async () => {
    const { claims } = await authorizedStaff();
    const product = await seedDraftProduct(claims);
    const bytes = await makeImage("jpeg", 64);

    for (let i = 0; i < PRODUCT_IMAGE_MAX_COUNT; i += 1) {
      await adminUploadProductImage(prisma, claims, {
        productId: product.id,
        bytes,
      });
    }

    const attempts = await Promise.allSettled(
      Array.from({ length: 4 }, () =>
        adminUploadProductImage(prisma, claims, {
          productId: product.id,
          bytes,
        }),
      ),
    );
    expect(attempts.every((row) => row.status === "rejected")).toBe(true);
    const listed = await adminListProductImages(prisma, claims, product.id);
    expect(listed).toHaveLength(PRODUCT_IMAGE_MAX_COUNT);
  }, 120_000);

  it("supports primary selection, replace, remove, and reorder", async () => {
    const { claims } = await authorizedStaff();
    const product = await seedDraftProduct(claims);
    const a = await adminUploadProductImage(prisma, claims, {
      productId: product.id,
      bytes: await makeImage("jpeg"),
    });
    const b = await adminUploadProductImage(prisma, claims, {
      productId: product.id,
      bytes: await makeImage("png"),
    });
    const c = await adminUploadProductImage(prisma, claims, {
      productId: product.id,
      bytes: await makeImage("webp"),
    });

    const primary = await adminSetPrimaryProductImage(prisma, claims, {
      productId: product.id,
      imageId: b.id,
    });
    expect(primary.isPrimary).toBe(true);

    const replaced = await adminReplaceProductImage(prisma, claims, {
      productId: product.id,
      imageId: a.id,
      bytes: await makeImage("jpeg", 96),
    });
    expect(replaced.id).toBe(a.id);
    expect(replaced.width).toBe(96);

    await adminReorderProductImages(prisma, claims, {
      productId: product.id,
      orderedImageIds: [c.id, b.id, a.id],
    });
    const ordered = await adminListProductImages(prisma, claims, product.id);
    expect(ordered.map((row) => row.id)).toEqual([c.id, b.id, a.id]);

    await adminRemoveProductImage(prisma, claims, {
      productId: product.id,
      imageId: b.id,
    });
    const afterRemove = await adminListProductImages(
      prisma,
      claims,
      product.id,
    );
    expect(afterRemove).toHaveLength(2);
    expect(afterRemove.some((row) => row.id === b.id)).toBe(false);
  });

  it("denies customer and MFA-pending staff uploads", async () => {
    const { claims: staffClaims } = await authorizedStaff();
    const product = await seedDraftProduct(staffClaims);

    const customer = await createUser("cust");
    const customerRole = await prisma.role.findUniqueOrThrow({
      where: { name: ROLE_CUSTOMER },
    });
    await prisma.userRole.create({
      data: { userId: customer.id, roleId: customerRole.id },
    });
    const customerControl = await createAuthSessionControl(prisma, {
      userId: customer.id,
      kind: SessionKind.CUSTOMER,
    });

    await expect(
      adminUploadProductImage(
        prisma,
        { sub: customer.id, sid: customerControl.id, typ: "session" },
        { productId: product.id, bytes: await makeImage("jpeg") },
      ),
    ).rejects.toBeInstanceOf(AuthorizationError);

    const pending = await createUser("pending");
    const staffRole = await prisma.role.findUniqueOrThrow({
      where: { name: ROLE_STAFF },
    });
    await prisma.userRole.create({
      data: { userId: pending.id, roleId: staffRole.id },
    });
    await prisma.staffProfile.create({
      data: { userId: pending.id, isActive: true },
    });

    await expect(
      adminUploadProductImage(
        prisma,
        { sub: pending.id, typ: MFA_PENDING_TYP },
        { productId: product.id, bytes: await makeImage("jpeg") },
      ),
    ).rejects.toBeInstanceOf(AuthorizationError);
  });

  it("keeps draft images private and publishes only webp/avif publicly", async () => {
    const { claims } = await authorizedStaff();
    const product = await seedDraftProduct(claims);
    const image = await adminUploadProductImage(prisma, claims, {
      productId: product.id,
      bytes: await makeImage("jpeg"),
    });

    await expect(
      resolveProductImageFile(prisma, {
        productId: product.id,
        imageId: image.id,
        variant: "webp",
        allowPrivate: false,
      }),
    ).rejects.toBeInstanceOf(CatalogDomainError);

    await adminPublishProduct(prisma, claims, product.id);

    const publicWebp = await resolveProductImageFile(prisma, {
      productId: product.id,
      imageId: image.id,
      variant: "webp",
      allowPrivate: false,
    });
    expect(publicWebp.contentType).toBe("image/webp");
    expect(publicWebp.absolutePath.includes(mediaRoot)).toBe(true);
    await access(publicWebp.absolutePath);

    await expect(
      resolveProductImageFile(prisma, {
        productId: product.id,
        imageId: image.id,
        variant: "original",
        allowPrivate: false,
      }),
    ).rejects.toBeInstanceOf(CatalogDomainError);

    const staffOriginal = await resolveProductImageFile(prisma, {
      productId: product.id,
      imageId: image.id,
      variant: "original",
      allowPrivate: true,
    });
    expect(staffOriginal.contentType).toBe("image/jpeg");
    await access(staffOriginal.absolutePath);

    // Client DTOs must never expose private filesystem locators.
    expect(JSON.stringify(image)).not.toMatch(/original\//);
    expect(JSON.stringify(image)).not.toContain(mediaRoot);
  });

  it("denies public access for unpublished and archived products", async () => {
    const { claims } = await authorizedStaff();
    const product = await seedDraftProduct(claims);
    const image = await adminUploadProductImage(prisma, claims, {
      productId: product.id,
      bytes: await makeImage("jpeg"),
    });

    await adminPublishProduct(prisma, claims, product.id);
    await adminUnpublishProduct(prisma, claims, product.id);
    await expect(
      resolveProductImageFile(prisma, {
        productId: product.id,
        imageId: image.id,
        variant: "webp",
        allowPrivate: false,
      }),
    ).rejects.toBeInstanceOf(CatalogDomainError);

    await adminPublishProduct(prisma, claims, product.id);
    await adminArchiveProduct(prisma, claims, product.id);
    await expect(
      resolveProductImageFile(prisma, {
        productId: product.id,
        imageId: image.id,
        variant: "avif",
        allowPrivate: false,
      }),
    ).rejects.toBeInstanceOf(CatalogDomainError);
  });

  it("keeps exactly one primary under concurrent setPrimary and upload races", async () => {
    const { claims } = await authorizedStaff();
    const product = await seedDraftProduct(claims);
    const a = await adminUploadProductImage(prisma, claims, {
      productId: product.id,
      bytes: await makeImage("jpeg"),
    });
    const b = await adminUploadProductImage(prisma, claims, {
      productId: product.id,
      bytes: await makeImage("png"),
    });
    const c = await adminUploadProductImage(prisma, claims, {
      productId: product.id,
      bytes: await makeImage("webp"),
    });

    await Promise.all([
      adminSetPrimaryProductImage(prisma, claims, {
        productId: product.id,
        imageId: a.id,
      }),
      adminSetPrimaryProductImage(prisma, claims, {
        productId: product.id,
        imageId: b.id,
      }),
    ]);
    let listed = await adminListProductImages(prisma, claims, product.id);
    expect(listed.filter((row) => row.isPrimary)).toHaveLength(1);

    await Promise.all([
      adminUploadProductImage(prisma, claims, {
        productId: product.id,
        bytes: await makeImage("jpeg", 72),
        makePrimary: true,
      }),
      adminSetPrimaryProductImage(prisma, claims, {
        productId: product.id,
        imageId: c.id,
      }),
    ]);
    listed = await adminListProductImages(prisma, claims, product.id);
    expect(listed.filter((row) => row.isPrimary)).toHaveLength(1);
  });

  it("preserves primary on replace and reassigns primary on remove", async () => {
    const { claims } = await authorizedStaff();
    const product = await seedDraftProduct(claims);
    const primary = await adminUploadProductImage(prisma, claims, {
      productId: product.id,
      bytes: await makeImage("jpeg"),
    });
    const secondary = await adminUploadProductImage(prisma, claims, {
      productId: product.id,
      bytes: await makeImage("png"),
    });

    const replaced = await adminReplaceProductImage(prisma, claims, {
      productId: product.id,
      imageId: primary.id,
      bytes: await makeImage("jpeg", 96),
    });
    expect(replaced.isPrimary).toBe(true);
    let listed = await adminListProductImages(prisma, claims, product.id);
    expect(listed.filter((row) => row.isPrimary)).toHaveLength(1);

    await adminRemoveProductImage(prisma, claims, {
      productId: product.id,
      imageId: primary.id,
    });
    listed = await adminListProductImages(prisma, claims, product.id);
    expect(listed).toHaveLength(1);
    expect(listed[0]?.id).toBe(secondary.id);
    expect(listed[0]?.isPrimary).toBe(true);

    await adminRemoveProductImage(prisma, claims, {
      productId: product.id,
      imageId: secondary.id,
    });
    listed = await adminListProductImages(prisma, claims, product.id);
    expect(listed).toHaveLength(0);
  });

  it("serializes concurrent replacements of the same image safely", async () => {
    const { claims } = await authorizedStaff();
    const product = await seedDraftProduct(claims);
    const image = await adminUploadProductImage(prisma, claims, {
      productId: product.id,
      bytes: await makeImage("jpeg", 64),
    });

    const first = await makeImage("jpeg", 80);
    const second = await makeImage("jpeg", 96);
    const results = await Promise.allSettled([
      adminReplaceProductImage(prisma, claims, {
        productId: product.id,
        imageId: image.id,
        bytes: first,
      }),
      adminReplaceProductImage(prisma, claims, {
        productId: product.id,
        imageId: image.id,
        bytes: second,
      }),
    ]);

    expect(results.every((row) => row.status === "fulfilled")).toBe(true);
    const listed = await adminListProductImages(prisma, claims, product.id);
    expect(listed).toHaveLength(1);
    expect(listed[0]?.isPrimary).toBe(true);
    expect([80, 96]).toContain(listed[0]?.width ?? -1);

    const resolved = await resolveProductImageFile(prisma, {
      productId: product.id,
      imageId: image.id,
      variant: "webp",
      allowPrivate: true,
    });
    await access(resolved.absolutePath);
  }, 60_000);

  it("uses versioned paths for same-MIME and different-MIME replacement", async () => {
    const { claims } = await authorizedStaff();
    const product = await seedDraftProduct(claims);
    const image = await adminUploadProductImage(prisma, claims, {
      productId: product.id,
      bytes: await makeImage("jpeg", 64),
    });
    expect(image.isPrimary).toBe(true);

    const sameMime = await adminReplaceProductImage(prisma, claims, {
      productId: product.id,
      imageId: image.id,
      bytes: await makeImage("jpeg", 88),
    });
    expect(sameMime.isPrimary).toBe(true);
    expect(sameMime.adminPreviewPath).toMatch(/[?&]v=\d+/);

    const rowAfterJpeg = await prisma.productImage.findUniqueOrThrow({
      where: { id: image.id },
    });
    expect(rowAfterJpeg.originalPath).toMatch(
      new RegExp(`^products/.+/original/${image.id}\\.[a-f0-9]{16}\\.jpg$`),
    );
    expect(rowAfterJpeg.webpPath).toMatch(
      new RegExp(`^products/.+/variants/${image.id}\\.[a-f0-9]{16}\\.webp$`),
    );

    const previousOriginal = rowAfterJpeg.originalPath;
    const diffMime = await adminReplaceProductImage(prisma, claims, {
      productId: product.id,
      imageId: image.id,
      bytes: await makeImage("png", 100),
    });
    expect(diffMime.isPrimary).toBe(true);
    expect(diffMime.originalMime).toBe("image/png");

    const rowAfterPng = await prisma.productImage.findUniqueOrThrow({
      where: { id: image.id },
    });
    expect(rowAfterPng.originalPath).toMatch(/\.png$/);
    expect(rowAfterPng.originalPath).not.toBe(previousOriginal);

    const publicDenied = resolveProductImageFile(prisma, {
      productId: product.id,
      imageId: image.id,
      variant: "webp",
      allowPrivate: false,
    });
    await expect(publicDenied).rejects.toBeInstanceOf(CatalogDomainError);

    await adminPublishProduct(prisma, claims, product.id);
    const published = await resolveProductImageFile(prisma, {
      productId: product.id,
      imageId: image.id,
      variant: "webp",
      allowPrivate: false,
    });
    await access(published.absolutePath);

    const adminOriginal = await resolveProductImageFile(prisma, {
      productId: product.id,
      imageId: image.id,
      variant: "original",
      allowPrivate: true,
    });
    expect(adminOriginal.contentType).toBe("image/png");
    await access(adminOriginal.absolutePath);
  });

  it("keeps prior files and metadata when replacement is interrupted before DB commit", async () => {
    const { claims } = await authorizedStaff();
    const product = await seedDraftProduct(claims);
    const image = await adminUploadProductImage(prisma, claims, {
      productId: product.id,
      bytes: await makeImage("jpeg", 64),
    });
    const before = await prisma.productImage.findUniqueOrThrow({
      where: { id: image.id },
    });

    await expect(
      adminReplaceProductImage(prisma, claims, {
        productId: product.id,
        imageId: image.id,
        bytes: await makeImage("jpeg", 90),
        hooks: {
          afterFilesWritten: () => {
            throw new Error("simulated crash after files written");
          },
        },
      }),
    ).rejects.toThrow(/simulated crash after files written/);

    await expect(
      adminReplaceProductImage(prisma, claims, {
        productId: product.id,
        imageId: image.id,
        bytes: await makeImage("jpeg", 91),
        hooks: {
          beforeDbCommit: () => {
            throw new Error("simulated DB commit failure");
          },
        },
      }),
    ).rejects.toThrow(/simulated DB commit failure/);

    const after = await prisma.productImage.findUniqueOrThrow({
      where: { id: image.id },
    });
    expect(after.originalPath).toBe(before.originalPath);
    expect(after.webpPath).toBe(before.webpPath);
    expect(after.checksum).toBe(before.checksum);
    expect(after.isPrimary).toBe(true);

    const stillReadable = await resolveProductImageFile(prisma, {
      productId: product.id,
      imageId: image.id,
      variant: "original",
      allowPrivate: true,
    });
    await access(stillReadable.absolutePath);
  });

  it("keeps new paths when old-file cleanup fails after DB commit", async () => {
    const { claims } = await authorizedStaff();
    const product = await seedDraftProduct(claims);
    const image = await adminUploadProductImage(prisma, claims, {
      productId: product.id,
      bytes: await makeImage("jpeg", 64),
    });
    const before = await prisma.productImage.findUniqueOrThrow({
      where: { id: image.id },
    });

    const replaced = await adminReplaceProductImage(prisma, claims, {
      productId: product.id,
      imageId: image.id,
      bytes: await makeImage("jpeg", 92),
      hooks: {
        beforeOldFileCleanup: () => {
          throw new Error("simulated cleanup failure");
        },
      },
    });
    expect(replaced.isPrimary).toBe(true);

    const after = await prisma.productImage.findUniqueOrThrow({
      where: { id: image.id },
    });
    expect(after.originalPath).not.toBe(before.originalPath);
    expect(after.checksum).not.toBe(before.checksum);

    const newFile = await resolveProductImageFile(prisma, {
      productId: product.id,
      imageId: image.id,
      variant: "webp",
      allowPrivate: true,
    });
    await access(newFile.absolutePath);
    // Prior original may remain as a harmless orphan after cleanup failure.
    await access(path.join(mediaRoot, ...before.originalPath.split("/")));
  });
});
