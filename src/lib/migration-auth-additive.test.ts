import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { AuditEventType, VerificationPurpose } from "@/generated/prisma/client";
import { Prisma } from "@/generated/prisma/client";

const migrationPath = path.join(
  process.cwd(),
  "prisma/migrations/20261104200000_auth_security_additive/migration.sql",
);

describe("auth security additive migration (review artifact)", () => {
  it("creates tombstone, MFA, rate-limit, bootstrap, and audit tables", () => {
    const sql = fs.readFileSync(migrationPath, "utf8");

    expect(sql).toContain('CREATE TABLE "AuthVerificationDeliveryFailure"');
    expect(sql).toContain('CREATE TABLE "MfaChallenge"');
    expect(sql).toContain('CREATE TABLE "StaffMfa"');
    expect(sql).toContain('CREATE TABLE "StaffMfaBackupCode"');
    expect(sql).toContain('CREATE TABLE "AuthRateLimit"');
    expect(sql).toContain('CREATE TABLE "BootstrapState"');
    expect(sql).toContain('CREATE TABLE "AuditEvent"');
    expect(sql).toContain('CREATE TYPE "AuditEventType"');
    expect(sql).toContain(
      `ALTER TYPE "VerificationPurpose" ADD VALUE 'STAFF_INVITE'`,
    );
    expect(
      sql.trimStart().startsWith("BEGIN;") || sql.includes("\nBEGIN;\n"),
    ).toBe(true);
    expect(sql.trimEnd().endsWith("COMMIT;")).toBe(true);
    expect(sql.indexOf("BEGIN;")).toBeLessThan(
      sql.indexOf(`ADD VALUE 'STAFF_INVITE'`),
    );
    expect(sql.indexOf(`ADD VALUE 'STAFF_INVITE'`)).toBeLessThan(
      sql.indexOf("COMMIT;"),
    );
    expect(sql).not.toContain("DROP TABLE");
    expect(sql).not.toContain("DROP TYPE");
  });

  it("exposes additive models and enums on the generated client", () => {
    expect(Prisma.ModelName.AuthVerificationDeliveryFailure).toBe(
      "AuthVerificationDeliveryFailure",
    );
    expect(Prisma.ModelName.MfaChallenge).toBe("MfaChallenge");
    expect(Prisma.ModelName.StaffMfa).toBe("StaffMfa");
    expect(Prisma.ModelName.BootstrapState).toBe("BootstrapState");
    expect(VerificationPurpose.STAFF_INVITE).toBe("STAFF_INVITE");
    expect(AuditEventType.SUPER_ADMIN_BOOTSTRAP).toBe("SUPER_ADMIN_BOOTSTRAP");
  });
});
