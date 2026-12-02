import { createHash, randomBytes } from "node:crypto";
import { generateSecret, generateURI, verify } from "otplib";
import QRCode from "qrcode";
import type { PrismaClient } from "@/generated/prisma/client";
import { AuditEventType } from "@/generated/prisma/client";
import { parseEnv } from "@/lib/env";
import { MFA_CHALLENGE_MAX_AGE_MS } from "@/modules/identity/constants";
import {
  withMfaEnrollmentLock,
  type PrismaTransactionClient,
} from "@/modules/identity/crypto/advisory-lock";
import {
  decryptAesGcm,
  encryptAesGcm,
  parseStaffMfaEncryptionKey,
} from "@/modules/identity/crypto/aes-gcm";
import {
  AuthRateLimitedError,
  consumeRateLimit,
} from "@/modules/identity/rate-limit";
import {
  isStaffRole,
  loadUserRoleNames,
} from "@/modules/identity/rbac/authorize";

const BACKUP_CODE_COUNT = 10;
const CURRENT_KEY_VERSION = 1;

type MfaDb = PrismaClient | PrismaTransactionClient;

export class StaffMfaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StaffMfaError";
  }
}

function requireMfaKey(): Buffer {
  const key = parseEnv().STAFF_MFA_ENCRYPTION_KEY;
  if (!key) {
    throw new StaffMfaError(
      "STAFF_MFA_ENCRYPTION_KEY is required for staff MFA operations.",
    );
  }
  return parseStaffMfaEncryptionKey(key);
}

function hashBackupCode(code: string): string {
  return createHash("sha256")
    .update(code.trim().toLowerCase(), "utf8")
    .digest("hex");
}

function generateBackupCodes(): string[] {
  const codes: string[] = [];
  for (let i = 0; i < BACKUP_CODE_COUNT; i += 1) {
    codes.push(randomBytes(5).toString("hex"));
  }
  return codes;
}

async function loadMfaRow(db: MfaDb, userId: string) {
  const row = await db.staffMfa.findUnique({ where: { userId } });
  if (!row) {
    throw new StaffMfaError("Staff MFA is not enrolled.");
  }
  return row;
}

function decryptSecret(row: {
  secretCiphertext: string;
  secretNonce: string;
  secretAuthTag: string;
}): string {
  const key = requireMfaKey();
  return decryptAesGcm(
    {
      ciphertext: row.secretCiphertext,
      nonce: row.secretNonce,
      authTag: row.secretAuthTag,
    },
    key,
  );
}

async function buildEnrollmentPresentation(
  secret: string,
  label: string,
): Promise<{ otpauthUrl: string; manualEntryKey: string; qrSvg: string }> {
  const otpauthUrl = generateURI({
    issuer: "Mehmooda Aftab",
    label,
    secret,
  });
  const qrSvg = await QRCode.toString(otpauthUrl, {
    type: "svg",
    margin: 1,
    width: 220,
    errorCorrectionLevel: "M",
  });
  return { otpauthUrl, manualEntryKey: secret, qrSvg };
}

export async function assertStaffEligibleForMfa(
  prisma: MfaDb,
  userId: string,
): Promise<void> {
  const roles = await loadUserRoleNames(prisma, userId);
  if (!isStaffRole(roles)) {
    throw new StaffMfaError("Staff role required for MFA enrollment.");
  }

  const profile = await prisma.staffProfile.findUnique({ where: { userId } });
  if (!profile || !profile.isActive) {
    throw new StaffMfaError(
      "Active staff profile required for MFA enrollment.",
    );
  }
}

async function assertOpenMfaChallenge(
  db: MfaDb,
  userId: string,
  challengeId: string,
): Promise<void> {
  const challenge = await db.mfaChallenge.findUnique({
    where: { id: challengeId },
  });

  if (
    !challenge ||
    challenge.userId !== userId ||
    challenge.consumedAt !== null ||
    challenge.expiresAt.getTime() <= Date.now()
  ) {
    throw new StaffMfaError("Invalid or expired MFA challenge.");
  }
}

async function enrollmentLabel(db: MfaDb, userId: string): Promise<string> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { email: true },
  });
  return user?.email?.trim() || userId;
}

/**
 * Starts or resumes first-time staff MFA enrollment under a pending challenge.
 * Never replaces an already-verified MFA configuration.
 * Does not mint backup codes until TOTP confirmation succeeds.
 */
export async function beginStaffMfaEnrollment(
  prisma: PrismaClient,
  params: { userId: string; challengeId: string },
): Promise<{
  otpauthUrl: string;
  manualEntryKey: string;
  qrSvg: string;
  resumed: boolean;
}> {
  await assertStaffEligibleForMfa(prisma, params.userId);
  await assertOpenMfaChallenge(prisma, params.userId, params.challengeId);

  return withMfaEnrollmentLock(prisma, params.userId, async (tx) => {
    await assertStaffEligibleForMfa(tx, params.userId);
    await assertOpenMfaChallenge(tx, params.userId, params.challengeId);

    const existing = await tx.staffMfa.findUnique({
      where: { userId: params.userId },
    });

    if (existing?.verifiedAt !== null && existing?.verifiedAt !== undefined) {
      throw new StaffMfaError(
        "Verified staff MFA is already enrolled; replacement is not allowed.",
      );
    }

    const label = await enrollmentLabel(tx, params.userId);

    if (existing) {
      const secret = decryptSecret(existing);
      const presentation = await buildEnrollmentPresentation(secret, label);
      return { ...presentation, resumed: true };
    }

    const key = requireMfaKey();
    const secret = generateSecret();
    const sealed = encryptAesGcm(secret, key);

    await tx.staffMfa.create({
      data: {
        userId: params.userId,
        secretCiphertext: sealed.ciphertext,
        secretNonce: sealed.nonce,
        secretAuthTag: sealed.authTag,
        keyVersion: CURRENT_KEY_VERSION,
        verifiedAt: null,
        lastTotpStep: null,
      },
    });

    await tx.auditEvent.create({
      data: {
        type: AuditEventType.MFA_ENROLLED,
        subjectUserId: params.userId,
      },
    });

    const presentation = await buildEnrollmentPresentation(secret, label);
    return { ...presentation, resumed: false };
  });
}

/**
 * @deprecated Prefer beginStaffMfaEnrollment. Kept as a thin alias for callers
 * that already hold a challenge id.
 */
export async function enrollStaffMfa(
  prisma: PrismaClient,
  userId: string,
  challengeId: string,
): Promise<{
  otpauthUrl: string;
  manualEntryKey: string;
  qrSvg: string;
  resumed: boolean;
}> {
  return beginStaffMfaEnrollment(prisma, { userId, challengeId });
}

/**
 * Confirms first-time enrollment with a TOTP code, activates MFA, and issues
 * single-use backup codes (plaintext returned once; only hashes persisted).
 */
export async function confirmStaffMfaEnrollment(
  prisma: PrismaClient,
  params: { userId: string; challengeId: string; totpCode: string },
): Promise<{ backupCodes: string[] }> {
  const totpCode = params.totpCode.trim();
  if (!totpCode) {
    throw new StaffMfaError("TOTP code is required to confirm enrollment.");
  }

  try {
    await consumeRateLimit(prisma, {
      bucketKey: `mfa-enroll:${params.userId}`,
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });
  } catch (error: unknown) {
    if (error instanceof AuthRateLimitedError) {
      throw error;
    }
    throw error;
  }

  return withMfaEnrollmentLock(prisma, params.userId, async (tx) => {
    await assertStaffEligibleForMfa(tx, params.userId);
    await assertOpenMfaChallenge(tx, params.userId, params.challengeId);

    const row = await tx.staffMfa.findUnique({
      where: { userId: params.userId },
    });
    if (!row) {
      throw new StaffMfaError("Staff MFA enrollment has not been started.");
    }
    if (row.verifiedAt !== null) {
      throw new StaffMfaError(
        "Verified staff MFA is already enrolled; replacement is not allowed.",
      );
    }

    const secret = decryptSecret(row);
    const result = await verify({ secret, token: totpCode });
    if (!result.valid) {
      throw new StaffMfaError("Invalid TOTP code.");
    }

    const stepValue =
      "timeStep" in result && typeof result.timeStep === "number"
        ? result.timeStep
        : null;
    if (stepValue === null) {
      throw new StaffMfaError("TOTP verification missing time step.");
    }

    const step = BigInt(stepValue);
    if (row.lastTotpStep !== null && row.lastTotpStep === step) {
      throw new StaffMfaError("TOTP code replay rejected.");
    }

    const backupCodes = generateBackupCodes();

    await tx.staffMfa.update({
      where: { userId: params.userId },
      data: {
        lastTotpStep: step,
        verifiedAt: new Date(),
      },
    });

    await tx.staffMfaBackupCode.deleteMany({
      where: { userId: params.userId },
    });
    await tx.staffMfaBackupCode.createMany({
      data: backupCodes.map((code) => ({
        userId: params.userId,
        codeHash: hashBackupCode(code),
      })),
    });

    await tx.mfaChallenge.update({
      where: { id: params.challengeId },
      data: { consumedAt: new Date() },
    });

    await tx.auditEvent.create({
      data: {
        type: AuditEventType.MFA_VERIFIED,
        subjectUserId: params.userId,
        metadata: {
          challengeId: params.challengeId,
          method: "enrollment_totp",
        },
      },
    });

    return { backupCodes };
  });
}

export async function markStaffMfaVerified(
  prisma: PrismaClient,
  userId: string,
): Promise<void> {
  await prisma.staffMfa.update({
    where: { userId },
    data: { verifiedAt: new Date() },
  });
}

export async function createMfaChallenge(
  prisma: PrismaClient,
  userId: string,
): Promise<{ challengeId: string; expiresAt: Date }> {
  const expiresAt = new Date(Date.now() + MFA_CHALLENGE_MAX_AGE_MS);
  const challenge = await prisma.mfaChallenge.create({
    data: { userId, expiresAt },
  });
  return { challengeId: challenge.id, expiresAt };
}

export async function verifyStaffMfaChallenge(
  prisma: PrismaClient,
  params: {
    userId: string;
    challengeId: string;
    totpCode?: string;
    backupCode?: string;
  },
): Promise<void> {
  try {
    await consumeRateLimit(prisma, {
      bucketKey: `mfa:${params.userId}`,
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });
  } catch (error: unknown) {
    if (error instanceof AuthRateLimitedError) {
      throw error;
    }
    throw error;
  }

  if (!params.totpCode && !params.backupCode) {
    throw new StaffMfaError("TOTP or backup code is required.");
  }

  await prisma.$transaction(async (tx) => {
    const challenge = await tx.mfaChallenge.findUnique({
      where: { id: params.challengeId },
    });

    if (
      !challenge ||
      challenge.userId !== params.userId ||
      challenge.consumedAt !== null ||
      challenge.expiresAt.getTime() <= Date.now()
    ) {
      throw new StaffMfaError("Invalid or expired MFA challenge.");
    }

    if (params.backupCode) {
      const codeHash = hashBackupCode(params.backupCode);
      const backup = await tx.staffMfaBackupCode.findFirst({
        where: {
          userId: params.userId,
          codeHash,
          consumedAt: null,
        },
      });
      if (!backup) {
        throw new StaffMfaError("Invalid MFA backup code.");
      }
      await tx.staffMfaBackupCode.update({
        where: { id: backup.id },
        data: { consumedAt: new Date() },
      });
    } else if (params.totpCode) {
      const row = await loadMfaRow(tx, params.userId);
      if (row.verifiedAt === null) {
        throw new StaffMfaError(
          "Staff MFA enrollment is incomplete; finish enrollment before login MFA.",
        );
      }
      const secret = decryptSecret(row);
      const result = await verify({ secret, token: params.totpCode.trim() });

      if (!result.valid) {
        throw new StaffMfaError("Invalid TOTP code.");
      }

      const stepValue =
        "timeStep" in result && typeof result.timeStep === "number"
          ? result.timeStep
          : null;
      if (stepValue === null) {
        throw new StaffMfaError("TOTP verification missing time step.");
      }

      const step = BigInt(stepValue);
      if (row.lastTotpStep !== null && row.lastTotpStep === step) {
        throw new StaffMfaError("TOTP code replay rejected.");
      }

      await tx.staffMfa.update({
        where: { userId: params.userId },
        data: {
          lastTotpStep: step,
          verifiedAt: row.verifiedAt,
        },
      });
    }

    await tx.mfaChallenge.update({
      where: { id: challenge.id },
      data: { consumedAt: new Date() },
    });

    await tx.auditEvent.create({
      data: {
        type: AuditEventType.MFA_VERIFIED,
        subjectUserId: params.userId,
        metadata: {
          challengeId: params.challengeId,
          method: params.backupCode ? "backup_code" : "totp",
        },
      },
    });
  });
}

/** Test helper: generate a current TOTP for a known secret. */
export async function generateTotpForTests(secret: string): Promise<string> {
  const { generate } = await import("otplib");
  return generate({ secret });
}
