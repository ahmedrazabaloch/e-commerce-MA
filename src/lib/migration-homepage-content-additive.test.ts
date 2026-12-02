import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  AuditEventType,
  HomepageContentDisplayMode,
  HomepageContentSectionKey,
  HomepageContentTone,
  Prisma,
} from "@/generated/prisma/client";

const migrationPath = path.join(
  process.cwd(),
  "prisma/migrations/20261202000000_homepage_content_additive/migration.sql",
);

describe("homepage content additive migration artifact", () => {
  it("defines purely additive enums, table, and indexes in an explicit transaction", () => {
    const sql = fs.readFileSync(migrationPath, "utf8");

    expect(sql).toContain("BEGIN;");
    expect(sql).toContain("COMMIT;");
    expect(sql.indexOf("BEGIN;")).toBeLessThan(
      sql.indexOf(`ADD VALUE 'HOMEPAGE_CONTENT_CHANGED'`),
    );
    expect(sql.indexOf(`ADD VALUE 'HOMEPAGE_CONTENT_CHANGED'`)).toBeLessThan(
      sql.indexOf("COMMIT;"),
    );

    expect(sql).toContain('CREATE TYPE "HomepageContentSectionKey"');
    expect(sql).toContain('CREATE TYPE "HomepageContentDisplayMode"');
    expect(sql).toContain('CREATE TYPE "HomepageContentTone"');
    expect(sql).toContain('CREATE TABLE "HomepageContentItem"');
    expect(sql).toContain('CREATE UNIQUE INDEX "HomepageContentItem_slotKey_key"');
    expect(sql).toContain(
      'CREATE INDEX "HomepageContentItem_sectionKey_isEnabled_sortOrder_idx"',
    );
    expect(sql).toContain(
      'CREATE INDEX "HomepageContentItem_sectionKey_sortOrder_idx"',
    );

    expect(sql).not.toMatch(/\bDROP\s+(TABLE|TYPE|COLUMN|INDEX)\b/i);
    expect(sql).not.toMatch(/\bTRUNCATE\b/i);
    expect(sql).not.toMatch(/\bDELETE\s+FROM\b/i);
  });

  it("exposes HomepageContentItem and enums on the generated Prisma client", () => {
    expect(Prisma.ModelName.HomepageContentItem).toBe("HomepageContentItem");
    expect(AuditEventType.HOMEPAGE_CONTENT_CHANGED).toBe(
      "HOMEPAGE_CONTENT_CHANGED",
    );
    expect(HomepageContentSectionKey.JUST_FROM_ATELIER).toBe(
      "JUST_FROM_ATELIER",
    );
    expect(HomepageContentSectionKey.TEMPLATE_PREVIEW).toBe(
      "TEMPLATE_PREVIEW",
    );
    expect(HomepageContentSectionKey.PRIVATE_APPOINTMENTS).toBe(
      "PRIVATE_APPOINTMENTS",
    );
    expect(HomepageContentSectionKey.BRAND_INTRODUCTION).toBe(
      "BRAND_INTRODUCTION",
    );
    expect(HomepageContentDisplayMode.PLACEHOLDER).toBe("PLACEHOLDER");
    expect(HomepageContentDisplayMode.IMAGE).toBe("IMAGE");
    expect(HomepageContentTone.IVORY).toBe("IVORY");
    expect(HomepageContentTone.CHAMPAGNE).toBe("CHAMPAGNE");
    expect(HomepageContentTone.ESPRESSO).toBe("ESPRESSO");
  });
});
