import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { AuditEventType, Prisma } from "@/generated/prisma/client";

const migrationPath = path.join(
  process.cwd(),
  "prisma/migrations/20261106200000_homepage_hero_slides_additive/migration.sql",
);

describe("homepage hero additive migration (review artifact)", () => {
  it("creates HomepageHeroSlide and audit values without dropping prior objects", () => {
    const sql = fs.readFileSync(migrationPath, "utf8");

    expect(
      sql.trimStart().startsWith("BEGIN;") || sql.includes("\nBEGIN;\n"),
    ).toBe(true);
    expect(sql.trimEnd().endsWith("COMMIT;")).toBe(true);
    expect(sql).toContain('CREATE TYPE "HomepageHeroSlideStatus"');
    expect(sql).toContain('CREATE TABLE "HomepageHeroSlide"');
    expect(sql).toContain('"legacyKey"');
    expect(sql).toContain('"desktopObjectPosition"');
    expect(sql).toContain('"mobileObjectPosition"');
    expect(sql).toContain('"isEnabled"');
    expect(sql).toContain(
      `ALTER TYPE "AuditEventType" ADD VALUE 'HOMEPAGE_HERO_SLIDE_CHANGED'`,
    );
    expect(sql).toContain(
      `ALTER TYPE "AuditEventType" ADD VALUE 'HOMEPAGE_HERO_SLIDE_PUBLISHED'`,
    );
    expect(sql).toContain(
      `ALTER TYPE "AuditEventType" ADD VALUE 'HOMEPAGE_HERO_SLIDE_UNPUBLISHED'`,
    );
    expect(sql).not.toContain("DROP TABLE");
    expect(sql).not.toContain("DROP TYPE");
    expect(sql).not.toContain("ProductImage");
  });

  it("exposes homepage hero model and enums on the generated client", () => {
    expect(Prisma.ModelName.HomepageHeroSlide).toBe("HomepageHeroSlide");
    expect(AuditEventType.HOMEPAGE_HERO_SLIDE_CHANGED).toBe(
      "HOMEPAGE_HERO_SLIDE_CHANGED",
    );
  });
});
