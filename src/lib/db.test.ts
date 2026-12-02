import { afterEach, describe, expect, it } from "vitest";
import {
  Prisma,
  SessionKind,
  VerificationPurpose,
} from "@/generated/prisma/client";
import {
  DatabaseConfigurationError,
  getDatabaseUrl,
  getPrismaClient,
  resetPrismaClientForTests,
} from "@/lib/db";

describe("database access helpers", () => {
  afterEach(() => {
    resetPrismaClientForTests();
  });

  it("treats DATABASE_URL as optional when reading configuration", () => {
    expect(getDatabaseUrl({})).toBeUndefined();
  });

  it("fails closed when database operations are requested without DATABASE_URL", () => {
    const previous = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;

    try {
      expect(() => getPrismaClient()).toThrow(DatabaseConfigurationError);
      expect(() => getPrismaClient()).toThrow(/DATABASE_URL is required/);
    } finally {
      if (previous === undefined) {
        delete process.env.DATABASE_URL;
      } else {
        process.env.DATABASE_URL = previous;
      }
    }
  });
});

describe("identity schema contracts", () => {
  it("exposes Auth.js-compatible and session-control models", () => {
    expect(Prisma.ModelName.User).toBe("User");
    expect(Prisma.ModelName.Account).toBe("Account");
    expect(Prisma.ModelName.Session).toBe("Session");
    expect(Prisma.ModelName.VerificationToken).toBe("VerificationToken");
    expect(Prisma.ModelName.AuthSessionControl).toBe("AuthSessionControl");
    expect(Prisma.ModelName.Role).toBe("Role");
    expect(Prisma.ModelName.Permission).toBe("Permission");
    expect(Prisma.ModelName.RolePermission).toBe("RolePermission");
    expect(Prisma.ModelName.UserRole).toBe("UserRole");
    expect(Prisma.ModelName.StaffProfile).toBe("StaffProfile");
  });

  it("defines session kind and verification purpose enums", () => {
    expect(SessionKind.CUSTOMER).toBe("CUSTOMER");
    expect(SessionKind.STAFF).toBe("STAFF");
    expect(VerificationPurpose.MAGIC_LINK).toBe("MAGIC_LINK");
    expect(VerificationPurpose.EMAIL_VERIFICATION).toBe("EMAIL_VERIFICATION");
    expect(VerificationPurpose.PASSWORD_RESET).toBe("PASSWORD_RESET");
    expect(VerificationPurpose.STAFF_INVITE).toBe("STAFF_INVITE");
  });

  it("documents VerificationToken.tokenHash as the persisted token field", () => {
    const fields = Object.values(Prisma.VerificationTokenScalarFieldEnum);
    expect(fields).toContain("tokenHash");
    expect(fields).not.toContain("token");
  });
});
