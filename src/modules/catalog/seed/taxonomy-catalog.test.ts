import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { createSeedTestPrismaClient } from "@/modules/identity/rbac/seed-test-database";
import {
  INITIAL_CATEGORY_DEFINITIONS,
  INITIAL_CATEGORY_SLUGS,
  INITIAL_FABRIC_CODE_DEFINITIONS,
  INITIAL_FABRIC_CODES,
  seedCatalogTaxonomy,
} from "@/modules/catalog/seed/taxonomy-catalog";

describe("catalog taxonomy seed CLI entrypoint", () => {
  it("loads dotenv before resolving DATABASE_URL (tsx bypasses prisma.config.ts)", () => {
    const source = fs.readFileSync(
      path.join(process.cwd(), "prisma/seed-catalog-taxonomy.ts"),
      "utf8",
    );
    const dotenvImport = source.indexOf('import "dotenv/config"');
    const parseEnvCall = source.indexOf("parseEnv(process.env)");
    expect(dotenvImport).toBeGreaterThanOrEqual(0);
    expect(parseEnvCall).toBeGreaterThan(dotenvImport);
    // Isolated seed tests must keep using createSeedTestPrismaClient, not this CLI.
    expect(source).not.toContain("createSeedTestPrismaClient");
    expect(source).not.toContain("SEED_TEST_DATABASE_URL");
  });
});

async function snapshotTaxonomy(prisma: PrismaClient) {
  const categories = await prisma.category.findMany({
    where: { slug: { in: [...INITIAL_CATEGORY_SLUGS] } },
    orderBy: { slug: "asc" },
    select: {
      slug: true,
      name: true,
      tagline: true,
      description: true,
      panelTone: true,
      sortOrder: true,
      isActive: true,
    },
  });
  const fabricCodes = await prisma.fabricCode.findMany({
    where: { code: { in: [...INITIAL_FABRIC_CODES] } },
    orderBy: { code: "asc" },
    select: {
      code: true,
      name: true,
      isActive: true,
    },
  });
  return { categories, fabricCodes };
}

describe("seedCatalogTaxonomy (isolated PostgreSQL)", () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    const client = await createSeedTestPrismaClient();
    prisma = client.prisma;
  }, 120_000);

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  beforeEach(async () => {
    await prisma.productImage.deleteMany();
    await prisma.productRelation.deleteMany();
    await prisma.product.deleteMany();
    await prisma.category.deleteMany();
    await prisma.fabricCode.deleteMany();
  });

  it("creates exactly five initial categories and twenty-two fabric codes", async () => {
    const result = await seedCatalogTaxonomy(prisma);

    expect(INITIAL_CATEGORY_DEFINITIONS).toHaveLength(5);
    expect(INITIAL_FABRIC_CODE_DEFINITIONS).toHaveLength(22);
    expect(result.categoryCount).toBe(5);
    expect(result.fabricCodeCount).toBe(22);
    expect(result.categorySlugs).toEqual([...INITIAL_CATEGORY_SLUGS].sort());
    expect(result.fabricCodes).toEqual([...INITIAL_FABRIC_CODES].sort());

    expect(await prisma.category.count()).toBe(5);
    expect(await prisma.fabricCode.count()).toBe(22);
    expect(
      await prisma.category.findUnique({ where: { slug: "new-arrivals" } }),
    ).toBeNull();
  });

  it("keeps Noor and Nur as distinct fabric records", async () => {
    await seedCatalogTaxonomy(prisma);

    const noor = await prisma.fabricCode.findUniqueOrThrow({
      where: { code: "Noor" },
    });
    const nur = await prisma.fabricCode.findUniqueOrThrow({
      where: { code: "Nur" },
    });

    expect(noor.id).not.toBe(nur.id);
    expect(noor.code).toBe("Noor");
    expect(nur.code).toBe("Nur");
  });

  it("is idempotent across two consecutive runs", async () => {
    const first = await seedCatalogTaxonomy(prisma);
    const afterFirst = await snapshotTaxonomy(prisma);
    const second = await seedCatalogTaxonomy(prisma);
    const afterSecond = await snapshotTaxonomy(prisma);

    expect(second).toEqual(first);
    expect(afterSecond).toEqual(afterFirst);
    expect(await prisma.category.count()).toBe(5);
    expect(await prisma.fabricCode.count()).toBe(22);
  });

  it("preserves manually added category and fabric records", async () => {
    await seedCatalogTaxonomy(prisma);

    await prisma.category.create({
      data: {
        slug: "atelier-exclusive",
        name: "Atelier Exclusive",
        tagline: "Manual category",
        sortOrder: 99,
        isActive: true,
      },
    });
    await prisma.fabricCode.create({
      data: {
        code: "ManualWeave",
        name: "Manual Weave",
        isActive: true,
      },
    });

    await seedCatalogTaxonomy(prisma);

    expect(await prisma.category.count()).toBe(6);
    expect(await prisma.fabricCode.count()).toBe(23);
    expect(
      await prisma.category.findUnique({
        where: { slug: "atelier-exclusive" },
      }),
    ).not.toBeNull();
    expect(
      await prisma.fabricCode.findUnique({ where: { code: "ManualWeave" } }),
    ).not.toBeNull();
  });

  it("rolls back the entire seed when a mid-transaction failure is injected", async () => {
    await expect(
      seedCatalogTaxonomy(prisma, { injectFailureAfter: "categories" }),
    ).rejects.toThrow(/Simulated catalog seed failure after categories/);

    expect(await prisma.category.count()).toBe(0);
    expect(await prisma.fabricCode.count()).toBe(0);

    await seedCatalogTaxonomy(prisma);
    expect(await prisma.category.count()).toBe(5);
    expect(await prisma.fabricCode.count()).toBe(22);

    await expect(
      seedCatalogTaxonomy(prisma, { injectFailureAfter: "fabrics" }),
    ).rejects.toThrow(/Simulated catalog seed failure after fabrics/);

    // Prior successful commit remains; failed reseed attempt rolled back.
    expect(await prisma.category.count()).toBe(5);
    expect(await prisma.fabricCode.count()).toBe(22);
  });

  it("does not create products, users, or role assignments", async () => {
    const before = {
      products: await prisma.product.count(),
      users: await prisma.user.count(),
      userRoles: await prisma.userRole.count(),
      roles: await prisma.role.count(),
      permissions: await prisma.permission.count(),
      rolePermissions: await prisma.rolePermission.count(),
      staffProfiles: await prisma.staffProfile.count(),
    };

    await seedCatalogTaxonomy(prisma);

    expect(await prisma.product.count()).toBe(before.products);
    expect(await prisma.user.count()).toBe(before.users);
    expect(await prisma.userRole.count()).toBe(before.userRoles);
    expect(await prisma.role.count()).toBe(before.roles);
    expect(await prisma.permission.count()).toBe(before.permissions);
    expect(await prisma.rolePermission.count()).toBe(before.rolePermissions);
    expect(await prisma.staffProfile.count()).toBe(before.staffProfiles);
    // Catalog seed must not introduce commercial inventory rows.
    expect(before.products).toBe(0);
    expect(await prisma.product.count()).toBe(0);
  });
});
