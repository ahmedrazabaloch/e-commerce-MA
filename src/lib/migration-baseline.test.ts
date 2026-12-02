import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = path.join(
  process.cwd(),
  "prisma/migrations/20261104180000_identity_baseline/migration.sql",
);

describe("identity baseline migration", () => {
  it("creates Auth.js compatibility tables and authoritative session control", () => {
    const sql = fs.readFileSync(migrationPath, "utf8");

    expect(sql).toContain('CREATE TABLE "User"');
    expect(sql).toContain('CREATE TABLE "Account"');
    expect(sql).toContain('CREATE TABLE "Session"');
    expect(sql).toContain('CREATE TABLE "VerificationToken"');
    expect(sql).toContain('"tokenHash" TEXT NOT NULL');
    expect(sql).not.toMatch(
      /CREATE TABLE "VerificationToken"[\s\S]*"token" TEXT/,
    );
    expect(sql).toContain('CREATE TABLE "AuthSessionControl"');
    expect(sql).toContain('"kind" "SessionKind" NOT NULL');
    expect(sql).toContain('"absoluteExpiresAt" TIMESTAMP(3) NOT NULL');
    expect(sql).toContain('"lastActivityAt" TIMESTAMP(3) NOT NULL');
    expect(sql).toContain('"revokedAt" TIMESTAMP(3)');
    expect(sql).toContain('"revokeReason" TEXT');
    expect(sql).toContain('CREATE TABLE "Role"');
    expect(sql).toContain('CREATE TABLE "Permission"');
    expect(sql).toContain('CREATE TABLE "StaffProfile"');
  });
});
