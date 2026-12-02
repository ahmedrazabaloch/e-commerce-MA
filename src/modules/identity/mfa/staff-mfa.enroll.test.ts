import { createHash, randomBytes } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { MFA_PENDING_TYP, ROLE_STAFF } from "@/modules/identity/constants";
import {
  confirmStaffMfaEnrollmentFromPendingSession,
  startStaffMfaEnrollmentFromPendingSession,
} from "@/modules/identity/mfa/enroll-staff-mfa";
import {
  beginStaffMfaEnrollment,
  confirmStaffMfaEnrollment,
  generateTotpForTests,
  StaffMfaError,
  verifyStaffMfaChallenge,
} from "@/modules/identity/mfa/staff-mfa";
import {
  AuthorizationError,
  requireStaffPermission,
} from "@/modules/identity/rbac/authorize";
import {
  createIntegrationTestPrismaClient,
  resetIdentityIntegrationFixtures,
} from "@/modules/identity/testing/integration-test-database";

describe("staff MFA first-time enrollment (PostgreSQL)", () => {
  let prisma: PrismaClient;
  const previousMfaKey = process.env.STAFF_MFA_ENCRYPTION_KEY;
  const mfaKey = Buffer.alloc(32, 7).toString("base64");
  const authSecret = "test-auth-secret-for-mfa-enrollment";

  beforeAll(async () => {
    process.env.STAFF_MFA_ENCRYPTION_KEY = mfaKey;
    const client = await createIntegrationTestPrismaClient();
    prisma = client.prisma;
  }, 120_000);

  beforeEach(async () => {
    await resetIdentityIntegrationFixtures(prisma);
  });

  afterAll(async () => {
    if (prisma) {
      await resetIdentityIntegrationFixtures(prisma);
      await prisma.$disconnect();
    }
    if (previousMfaKey === undefined) {
      delete process.env.STAFF_MFA_ENCRYPTION_KEY;
    } else {
      process.env.STAFF_MFA_ENCRYPTION_KEY = previousMfaKey;
    }
  });

  async function seedPendingStaff(): Promise<{
    userId: string;
    challengeId: string;
  }> {
    const email = `enroll-${randomBytes(6).toString("hex")}@example.com`;
    const user = await prisma.user.create({
      data: {
        email,
        emailVerified: new Date(),
        name: "Enroll Staff",
      },
    });

    const role = await prisma.role.upsert({
      where: { name: ROLE_STAFF },
      create: { name: ROLE_STAFF, description: "Staff" },
      update: {},
    });
    await prisma.userRole.create({
      data: { userId: user.id, roleId: role.id },
    });
    await prisma.staffProfile.create({
      data: { userId: user.id, isActive: true },
    });

    const challenge = await prisma.mfaChallenge.create({
      data: {
        userId: user.id,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });

    return { userId: user.id, challengeId: challenge.id };
  }

  it("rejects enrollment without a valid pending challenge context", async () => {
    const staff = await seedPendingStaff();

    await expect(
      startStaffMfaEnrollmentFromPendingSession(prisma, {
        typ: "session",
        userId: staff.userId,
        challengeId: staff.challengeId,
      }),
    ).rejects.toBeInstanceOf(StaffMfaError);

    await expect(
      beginStaffMfaEnrollment(prisma, {
        userId: staff.userId,
        challengeId: `forged-${randomBytes(4).toString("hex")}`,
      }),
    ).rejects.toBeInstanceOf(StaffMfaError);
  });

  it("rejects expired challenge enrollment", async () => {
    const staff = await seedPendingStaff();
    await prisma.mfaChallenge.update({
      where: { id: staff.challengeId },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    await expect(
      beginStaffMfaEnrollment(prisma, {
        userId: staff.userId,
        challengeId: staff.challengeId,
      }),
    ).rejects.toThrow(/Invalid or expired MFA challenge/);
  });

  it("rejects client-supplied identity that does not match the challenge", async () => {
    const staff = await seedPendingStaff();
    const other = await seedPendingStaff();

    await expect(
      beginStaffMfaEnrollment(prisma, {
        userId: other.userId,
        challengeId: staff.challengeId,
      }),
    ).rejects.toThrow(/Invalid or expired MFA challenge/);
  });

  it("rejects enrollment after staff deactivation", async () => {
    const staff = await seedPendingStaff();
    await prisma.staffProfile.update({
      where: { userId: staff.userId },
      data: { isActive: false, deactivatedAt: new Date() },
    });

    await expect(
      beginStaffMfaEnrollment(prisma, {
        userId: staff.userId,
        challengeId: staff.challengeId,
      }),
    ).rejects.toThrow(/Active staff profile/);
  });

  it("rejects enrollment after staff role revocation", async () => {
    const staff = await seedPendingStaff();
    await prisma.userRole.deleteMany({ where: { userId: staff.userId } });

    await expect(
      beginStaffMfaEnrollment(prisma, {
        userId: staff.userId,
        challengeId: staff.challengeId,
      }),
    ).rejects.toThrow(/Staff role required/);
  });

  it("starts enrollment for a valid pending session and resumes safely", async () => {
    const staff = await seedPendingStaff();
    const first = await startStaffMfaEnrollmentFromPendingSession(prisma, {
      typ: MFA_PENDING_TYP,
      userId: staff.userId,
      challengeId: staff.challengeId,
    });

    expect(first.otpauthUrl).toContain("otpauth://");
    expect(first.manualEntryKey.length).toBeGreaterThan(10);
    expect(first.qrSvg).toContain("<svg");
    expect(first.resumed).toBe(false);

    const second = await beginStaffMfaEnrollment(prisma, {
      userId: staff.userId,
      challengeId: staff.challengeId,
    });
    expect(second.resumed).toBe(true);
    expect(second.manualEntryKey).toBe(first.manualEntryKey);
    expect(
      await prisma.staffMfa.count({ where: { userId: staff.userId } }),
    ).toBe(1);
  });

  it("rejects invalid TOTP during enrollment confirmation", async () => {
    const staff = await seedPendingStaff();
    await beginStaffMfaEnrollment(prisma, {
      userId: staff.userId,
      challengeId: staff.challengeId,
    });

    await expect(
      confirmStaffMfaEnrollment(prisma, {
        userId: staff.userId,
        challengeId: staff.challengeId,
        totpCode: "000000",
      }),
    ).rejects.toThrow(/Invalid TOTP code/);
  });

  it("confirms enrollment with a valid TOTP and issues hashed backup codes", async () => {
    const staff = await seedPendingStaff();
    const started = await beginStaffMfaEnrollment(prisma, {
      userId: staff.userId,
      challengeId: staff.challengeId,
    });

    const totp = await generateTotpForTests(started.manualEntryKey);
    const confirmed = await confirmStaffMfaEnrollmentFromPendingSession(
      prisma,
      {
        typ: MFA_PENDING_TYP,
        userId: staff.userId,
        challengeId: staff.challengeId,
      },
      totp,
      authSecret,
    );

    expect(confirmed.backupCodes).toHaveLength(10);
    expect(confirmed.upgradeToken.includes(".")).toBe(true);

    const mfa = await prisma.staffMfa.findUnique({
      where: { userId: staff.userId },
    });
    expect(mfa?.verifiedAt).not.toBeNull();

    const stored = await prisma.staffMfaBackupCode.findMany({
      where: { userId: staff.userId },
    });
    expect(stored).toHaveLength(10);
    for (const code of confirmed.backupCodes) {
      const hash = createHash("sha256")
        .update(code.trim().toLowerCase(), "utf8")
        .digest("hex");
      expect(stored.some((row) => row.codeHash === hash)).toBe(true);
    }

    const challenge = await prisma.mfaChallenge.findUnique({
      where: { id: staff.challengeId },
    });
    expect(challenge?.consumedAt).not.toBeNull();
  });

  it("rejects TOTP replay during enrollment confirmation", async () => {
    const staff = await seedPendingStaff();
    const started = await beginStaffMfaEnrollment(prisma, {
      userId: staff.userId,
      challengeId: staff.challengeId,
    });
    const totp = await generateTotpForTests(started.manualEntryKey);

    await confirmStaffMfaEnrollment(prisma, {
      userId: staff.userId,
      challengeId: staff.challengeId,
      totpCode: totp,
    });

    const secondChallenge = await prisma.mfaChallenge.create({
      data: {
        userId: staff.userId,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });

    // Force unverified path is closed; replay against login verify after enroll
    await expect(
      verifyStaffMfaChallenge(prisma, {
        userId: staff.userId,
        challengeId: secondChallenge.id,
        totpCode: totp,
      }),
    ).rejects.toThrow(/TOTP code replay rejected/);
  });

  it("protects concurrent enrollment begins under the per-user lock", async () => {
    const staff = await seedPendingStaff();

    const outcomes = await Promise.all(
      Array.from({ length: 8 }, () =>
        beginStaffMfaEnrollment(prisma, {
          userId: staff.userId,
          challengeId: staff.challengeId,
        }),
      ),
    );

    expect(
      await prisma.staffMfa.count({ where: { userId: staff.userId } }),
    ).toBe(1);
    const keys = new Set(outcomes.map((item) => item.manualEntryKey));
    expect(keys.size).toBe(1);
    expect(outcomes.filter((item) => item.resumed).length).toBeGreaterThan(0);
  });

  it("enforces backup-code single-use after enrollment", async () => {
    const staff = await seedPendingStaff();
    const started = await beginStaffMfaEnrollment(prisma, {
      userId: staff.userId,
      challengeId: staff.challengeId,
    });
    const totp = await generateTotpForTests(started.manualEntryKey);
    const { backupCodes } = await confirmStaffMfaEnrollment(prisma, {
      userId: staff.userId,
      challengeId: staff.challengeId,
      totpCode: totp,
    });

    const challengeA = await prisma.mfaChallenge.create({
      data: {
        userId: staff.userId,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });
    await verifyStaffMfaChallenge(prisma, {
      userId: staff.userId,
      challengeId: challengeA.id,
      backupCode: backupCodes[0],
    });

    const challengeB = await prisma.mfaChallenge.create({
      data: {
        userId: staff.userId,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });
    await expect(
      verifyStaffMfaChallenge(prisma, {
        userId: staff.userId,
        challengeId: challengeB.id,
        backupCode: backupCodes[0],
      }),
    ).rejects.toThrow(/Invalid MFA backup code/);
  });

  it("does not allow silent replacement of verified MFA", async () => {
    const staff = await seedPendingStaff();
    const started = await beginStaffMfaEnrollment(prisma, {
      userId: staff.userId,
      challengeId: staff.challengeId,
    });
    const totp = await generateTotpForTests(started.manualEntryKey);
    await confirmStaffMfaEnrollment(prisma, {
      userId: staff.userId,
      challengeId: staff.challengeId,
      totpCode: totp,
    });

    const nextChallenge = await prisma.mfaChallenge.create({
      data: {
        userId: staff.userId,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });

    await expect(
      beginStaffMfaEnrollment(prisma, {
        userId: staff.userId,
        challengeId: nextChallenge.id,
      }),
    ).rejects.toThrow(/already enrolled/);
  });

  it("blocks MFA-pending sessions from staff administration", async () => {
    const staff = await seedPendingStaff();
    await expect(
      requireStaffPermission(
        prisma,
        {
          typ: MFA_PENDING_TYP,
          sub: staff.userId,
          challengeId: staff.challengeId,
        },
        "admin.access",
      ),
    ).rejects.toBeInstanceOf(AuthorizationError);
  });
});
