import { createHash, randomBytes } from "node:crypto";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { generateSecret } from "otplib";
import type { PrismaClient } from "@/generated/prisma/client";
import { MFA_PENDING_TYP, ROLE_STAFF } from "@/modules/identity/constants";
import {
  encryptAesGcm,
  parseStaffMfaEncryptionKey,
} from "@/modules/identity/crypto/aes-gcm";
import { completeStaffMfaLogin } from "@/modules/identity/mfa/complete-staff-mfa";
import {
  StaffMfaError,
  verifyStaffMfaChallenge,
} from "@/modules/identity/mfa/staff-mfa";
import { verifyStaffSessionUpgradeToken } from "@/modules/identity/mfa/staff-session-upgrade-token";
import {
  AuthorizationError,
  requireStaffPermission,
} from "@/modules/identity/rbac/authorize";
import {
  createIntegrationTestPrismaClient,
  resetIdentityIntegrationFixtures,
} from "@/modules/identity/testing/integration-test-database";

describe("staff MFA completion binding", () => {
  let prisma: PrismaClient;
  const previousMfaKey = process.env.STAFF_MFA_ENCRYPTION_KEY;
  const testSecret = "test-auth-secret-for-mfa-upgrade-tokens";
  const mfaKey = Buffer.alloc(32, 9).toString("base64");
  const createdUserIds: string[] = [];

  beforeAll(async () => {
    process.env.STAFF_MFA_ENCRYPTION_KEY = mfaKey;
    const client = await createIntegrationTestPrismaClient();
    prisma = client.prisma;
    await resetIdentityIntegrationFixtures(prisma);
  }, 120_000);

  afterEach(async () => {
    if (createdUserIds.length === 0) {
      return;
    }
    const ids = [...createdUserIds];
    createdUserIds.length = 0;
    await prisma.authSessionControl.deleteMany({
      where: { userId: { in: ids } },
    });
    await prisma.mfaChallenge.deleteMany({ where: { userId: { in: ids } } });
    await prisma.staffMfaBackupCode.deleteMany({
      where: { userId: { in: ids } },
    });
    await prisma.staffMfa.deleteMany({ where: { userId: { in: ids } } });
    await prisma.staffProfile.deleteMany({ where: { userId: { in: ids } } });
    await prisma.userRole.deleteMany({ where: { userId: { in: ids } } });
    await prisma.auditEvent.deleteMany({
      where: {
        OR: [{ subjectUserId: { in: ids } }, { actorUserId: { in: ids } }],
      },
    });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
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

  async function seedStaffUser(): Promise<{
    userId: string;
    challengeId: string;
    backupCode: string;
  }> {
    const email = `mfa-${randomBytes(6).toString("hex")}@example.com`;
    const user = await prisma.user.create({
      data: {
        email,
        emailVerified: new Date(),
        name: "MFA Staff",
      },
    });
    createdUserIds.push(user.id);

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

    const totpSecret = generateSecret();
    const sealed = encryptAesGcm(
      totpSecret,
      parseStaffMfaEncryptionKey(mfaKey),
    );
    const backupCode = randomBytes(5).toString("hex");
    const codeHash = createHash("sha256")
      .update(backupCode.trim().toLowerCase(), "utf8")
      .digest("hex");

    await prisma.staffMfa.create({
      data: {
        userId: user.id,
        secretCiphertext: sealed.ciphertext,
        secretNonce: sealed.nonce,
        secretAuthTag: sealed.authTag,
        keyVersion: 1,
        verifiedAt: new Date(),
      },
    });
    await prisma.staffMfaBackupCode.create({
      data: { userId: user.id, codeHash },
    });

    const challenge = await prisma.mfaChallenge.create({
      data: {
        userId: user.id,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });

    return { userId: user.id, challengeId: challenge.id, backupCode };
  }

  it("rejects MFA-pending claims for staff privileges", async () => {
    await expect(
      requireStaffPermission(
        prisma,
        {
          typ: MFA_PENDING_TYP,
          sub: "user-1",
          challengeId: "challenge-1",
        },
        "admin.access",
      ),
    ).rejects.toBeInstanceOf(AuthorizationError);
  });

  it("ignores client-supplied identity by only accepting pending-session claims", async () => {
    const staff = await seedStaffUser();
    const forgedUserId = `forged-${randomBytes(4).toString("hex")}`;

    await expect(
      completeStaffMfaLogin(
        prisma,
        {
          typ: MFA_PENDING_TYP,
          userId: forgedUserId,
          challengeId: staff.challengeId,
        },
        { backupCode: staff.backupCode },
        testSecret,
      ),
    ).rejects.toBeInstanceOf(StaffMfaError);

    await expect(
      completeStaffMfaLogin(
        prisma,
        {
          typ: MFA_PENDING_TYP,
          userId: staff.userId,
          challengeId: `forged-challenge-${randomBytes(4).toString("hex")}`,
        },
        { backupCode: staff.backupCode },
        testSecret,
      ),
    ).rejects.toBeInstanceOf(StaffMfaError);
  });

  it("completes MFA from pending session and mints a verifiable upgrade token", async () => {
    const staff = await seedStaffUser();

    const result = await completeStaffMfaLogin(
      prisma,
      {
        typ: MFA_PENDING_TYP,
        userId: staff.userId,
        challengeId: staff.challengeId,
      },
      { backupCode: staff.backupCode },
      testSecret,
    );

    expect(result.userId).toBe(staff.userId);
    expect(result.sid).toBeTruthy();

    const claims = verifyStaffSessionUpgradeToken(
      result.upgradeToken,
      testSecret,
    );
    expect(claims).toEqual({ userId: staff.userId, sid: result.sid });

    const challenge = await prisma.mfaChallenge.findUnique({
      where: { id: staff.challengeId },
    });
    expect(challenge?.consumedAt).not.toBeNull();
  });

  it("keeps the MFA challenge usable after an ordinary invalid TOTP attempt", async () => {
    const staff = await seedStaffUser();

    await expect(
      verifyStaffMfaChallenge(prisma, {
        userId: staff.userId,
        challengeId: staff.challengeId,
        totpCode: "000000",
      }),
    ).rejects.toBeInstanceOf(StaffMfaError);

    const challengeAfterInvalid = await prisma.mfaChallenge.findUnique({
      where: { id: staff.challengeId },
    });
    expect(challengeAfterInvalid?.consumedAt).toBeNull();

    await completeStaffMfaLogin(
      prisma,
      {
        typ: MFA_PENDING_TYP,
        userId: staff.userId,
        challengeId: staff.challengeId,
      },
      { backupCode: staff.backupCode },
      testSecret,
    );

    const challengeAfterSuccess = await prisma.mfaChallenge.findUnique({
      where: { id: staff.challengeId },
    });
    expect(challengeAfterSuccess?.consumedAt).not.toBeNull();
  });

  it("refuses MFA completion after staff profile deactivation", async () => {
    const staff = await seedStaffUser();
    await prisma.staffProfile.update({
      where: { userId: staff.userId },
      data: { isActive: false, deactivatedAt: new Date() },
    });

    await expect(
      completeStaffMfaLogin(
        prisma,
        {
          typ: MFA_PENDING_TYP,
          userId: staff.userId,
          challengeId: staff.challengeId,
        },
        { backupCode: staff.backupCode },
        testSecret,
      ),
    ).rejects.toBeInstanceOf(StaffMfaError);
  });

  it("refuses MFA completion after staff role revocation", async () => {
    const staff = await seedStaffUser();
    await prisma.userRole.deleteMany({ where: { userId: staff.userId } });

    await expect(
      completeStaffMfaLogin(
        prisma,
        {
          typ: MFA_PENDING_TYP,
          userId: staff.userId,
          challengeId: staff.challengeId,
        },
        { backupCode: staff.backupCode },
        testSecret,
      ),
    ).rejects.toBeInstanceOf(StaffMfaError);
  });

  it("refuses non-pending session types", async () => {
    const staff = await seedStaffUser();
    await expect(
      completeStaffMfaLogin(
        prisma,
        {
          typ: "session",
          userId: staff.userId,
          challengeId: staff.challengeId,
        },
        { backupCode: staff.backupCode },
        testSecret,
      ),
    ).rejects.toBeInstanceOf(StaffMfaError);
  });

  it("fixture reset removes MFA users from the integration database", async () => {
    await seedStaffUser();
    expect(await prisma.user.count()).toBeGreaterThan(0);
    await resetIdentityIntegrationFixtures(prisma);
    createdUserIds.length = 0;
    expect(await prisma.user.count()).toBe(0);
    expect(await prisma.staffMfa.count()).toBe(0);
    expect(await prisma.authSessionControl.count()).toBe(0);
  });
});
