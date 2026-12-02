import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  AuditEventType,
  Prisma,
  ProductAvailability,
  ProductPricingKind,
  ProductStatus,
} from "@/generated/prisma/client";

const migrationPath = path.join(
  process.cwd(),
  "prisma/migrations/20261105030000_catalog_foundation_additive/migration.sql",
);

const baselinePath = path.join(
  process.cwd(),
  "prisma/migrations/20261104180000_identity_baseline/migration.sql",
);

const authAdditivePath = path.join(
  process.cwd(),
  "prisma/migrations/20261104200000_auth_security_additive/migration.sql",
);

describe("catalog foundation additive migration (review artifact)", () => {
  it("creates catalog tables, enums, integrity checks, and restrictive FKs", () => {
    const sql = fs.readFileSync(migrationPath, "utf8");

    expect(
      sql.trimStart().startsWith("BEGIN;") || sql.includes("\nBEGIN;\n"),
    ).toBe(true);
    expect(sql.trimEnd().endsWith("COMMIT;")).toBe(true);

    expect(sql).toContain('CREATE TYPE "ProductStatus"');
    expect(sql).toContain('CREATE TYPE "ProductPricingKind"');
    expect(sql).toContain('CREATE TYPE "ProductAvailability"');
    expect(sql).toContain('CREATE TABLE "Category"');
    expect(sql).toContain('CREATE TABLE "FabricCode"');
    expect(sql).toContain('CREATE TABLE "Product"');
    expect(sql).toContain('CREATE TABLE "ProductRelation"');
    expect(sql).toContain('CREATE TABLE "ProductImage"');
    expect(sql).toContain('"pricePaisa" BIGINT');
    expect(sql).toContain("Product_pricing_consistency_check");
    expect(sql).toContain("Product_published_requires_publishedAt_check");
    expect(sql).toContain("Product_currency_pkr_check");
    expect(sql).toContain("ProductRelation_no_self_check");
    expect(sql).toContain(
      `ALTER TYPE "AuditEventType" ADD VALUE 'CATALOG_PRODUCT_CREATED'`,
    );
    expect(sql.indexOf(`ADD VALUE 'CATALOG_PRODUCT_CREATED'`)).toBeLessThan(
      sql.indexOf("COMMIT;"),
    );
    expect(sql).toContain(
      'FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT',
    );
    expect(sql).toContain(
      'FOREIGN KEY ("fabricCodeId") REFERENCES "FabricCode"("id") ON DELETE RESTRICT',
    );
    expect(sql).not.toContain("DROP TABLE");
    expect(sql).not.toContain("DROP TYPE");
    expect(sql).not.toMatch(/SOLD_OUT|inventory|stock_quantity/i);
  });

  it("does not rewrite prior baseline migrations", () => {
    const baseline = fs.readFileSync(baselinePath, "utf8");
    const authAdditive = fs.readFileSync(authAdditivePath, "utf8");

    expect(baseline).not.toContain('CREATE TABLE "Product"');
    expect(authAdditive).not.toContain('CREATE TABLE "Product"');
    expect(authAdditive).not.toContain("CATALOG_PRODUCT_CREATED");
  });

  it("exposes catalog models and enums on the generated client", () => {
    expect(Prisma.ModelName.Category).toBe("Category");
    expect(Prisma.ModelName.FabricCode).toBe("FabricCode");
    expect(Prisma.ModelName.Product).toBe("Product");
    expect(Prisma.ModelName.ProductRelation).toBe("ProductRelation");
    expect(Prisma.ModelName.ProductImage).toBe("ProductImage");
    expect(ProductStatus.PUBLISHED).toBe("PUBLISHED");
    expect(ProductPricingKind.FIXED).toBe("FIXED");
    expect(ProductAvailability.MADE_TO_ORDER).toBe("MADE_TO_ORDER");
    expect(AuditEventType.CATALOG_PRODUCT_PUBLISHED).toBe(
      "CATALOG_PRODUCT_PUBLISHED",
    );
    expect(AuditEventType.CATALOG_FABRIC_CHANGED).toBe(
      "CATALOG_FABRIC_CHANGED",
    );
  });
});
