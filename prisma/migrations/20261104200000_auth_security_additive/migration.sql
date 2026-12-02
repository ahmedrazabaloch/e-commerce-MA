-- Additive auth/security migration (NOT APPLIED — pending review approval).
-- Preserves existing identity baseline; does not rewrite prior migrations.
-- Explicit transaction for atomic apply under Prisma 7.4+ PostgreSQL deploy
-- (no automatic migration transaction). Requires PostgreSQL >= 12 for
-- ALTER TYPE ... ADD VALUE inside a transaction. STAFF_INVITE is not
-- referenced by DML before COMMIT.

BEGIN;

-- CreateEnum
CREATE TYPE "AuditEventType" AS ENUM (
  'SUPER_ADMIN_BOOTSTRAP',
  'STAFF_INVITE_CREATED',
  'STAFF_DEACTIVATED',
  'ROLE_ASSIGNED',
  'ROLE_REVOKED',
  'MFA_ENROLLED',
  'MFA_VERIFIED',
  'SESSION_REVOKED'
);

-- AlterEnum
ALTER TYPE "VerificationPurpose" ADD VALUE 'STAFF_INVITE';

-- CreateTable
CREATE TABLE "AuthVerificationDeliveryFailure" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "reason" TEXT,
    "failedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuthVerificationDeliveryFailure_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MfaChallenge" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MfaChallenge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffMfa" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "secretCiphertext" TEXT NOT NULL,
    "secretNonce" TEXT NOT NULL,
    "secretAuthTag" TEXT NOT NULL,
    "keyVersion" INTEGER NOT NULL,
    "verifiedAt" TIMESTAMP(3),
    "lastTotpStep" BIGINT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StaffMfa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffMfaBackupCode" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffMfaBackupCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuthRateLimit" (
    "id" TEXT NOT NULL,
    "bucketKey" TEXT NOT NULL,
    "windowStart" TIMESTAMP(3) NOT NULL,
    "hitCount" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AuthRateLimit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BootstrapState" (
    "id" TEXT NOT NULL DEFAULT 'super_admin_bootstrap',
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorUserId" TEXT,
    "subjectUserId" TEXT,
    "note" TEXT,

    CONSTRAINT "BootstrapState_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditEvent" (
    "id" TEXT NOT NULL,
    "type" "AuditEventType" NOT NULL,
    "actorUserId" TEXT,
    "subjectUserId" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AuthVerificationDeliveryFailure_identifier_tokenHash_key" ON "AuthVerificationDeliveryFailure"("identifier", "tokenHash");

-- CreateIndex
CREATE INDEX "AuthVerificationDeliveryFailure_failedAt_idx" ON "AuthVerificationDeliveryFailure"("failedAt");

-- CreateIndex
CREATE INDEX "MfaChallenge_userId_consumedAt_idx" ON "MfaChallenge"("userId", "consumedAt");

-- CreateIndex
CREATE INDEX "MfaChallenge_expiresAt_idx" ON "MfaChallenge"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "StaffMfa_userId_key" ON "StaffMfa"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "StaffMfaBackupCode_userId_codeHash_key" ON "StaffMfaBackupCode"("userId", "codeHash");

-- CreateIndex
CREATE INDEX "StaffMfaBackupCode_userId_consumedAt_idx" ON "StaffMfaBackupCode"("userId", "consumedAt");

-- CreateIndex
CREATE UNIQUE INDEX "AuthRateLimit_bucketKey_windowStart_key" ON "AuthRateLimit"("bucketKey", "windowStart");

-- CreateIndex
CREATE INDEX "AuthRateLimit_bucketKey_idx" ON "AuthRateLimit"("bucketKey");

-- CreateIndex
CREATE INDEX "AuditEvent_type_createdAt_idx" ON "AuditEvent"("type", "createdAt");

-- CreateIndex
CREATE INDEX "AuditEvent_actorUserId_idx" ON "AuditEvent"("actorUserId");

-- CreateIndex
CREATE INDEX "AuditEvent_subjectUserId_idx" ON "AuditEvent"("subjectUserId");

-- AddForeignKey
ALTER TABLE "MfaChallenge" ADD CONSTRAINT "MfaChallenge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffMfa" ADD CONSTRAINT "StaffMfa_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffMfaBackupCode" ADD CONSTRAINT "StaffMfaBackupCode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditEvent" ADD CONSTRAINT "AuditEvent_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditEvent" ADD CONSTRAINT "AuditEvent_subjectUserId_fkey" FOREIGN KEY ("subjectUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

COMMIT;
