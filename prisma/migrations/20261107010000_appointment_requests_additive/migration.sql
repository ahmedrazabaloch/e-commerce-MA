-- Additive appointment request migration (NOT APPLIED — pending separate DB activation approval).
-- Preserves identity / catalog / homepage hero baselines; does not rewrite prior migrations.
-- Explicit transaction for atomic apply under Prisma 7.x PostgreSQL deploy
-- (no automatic migration transaction). Requires PostgreSQL >= 12 for
-- ALTER TYPE ... ADD VALUE inside a transaction.
-- New AuditEventType values are NOT referenced by DML before COMMIT.

BEGIN;

-- AlterEnum (appointment request CMS — values unused until after COMMIT)
ALTER TYPE "AuditEventType" ADD VALUE 'APPOINTMENT_REQUEST_CREATED';
ALTER TYPE "AuditEventType" ADD VALUE 'APPOINTMENT_REQUEST_CONFIRMED';
ALTER TYPE "AuditEventType" ADD VALUE 'APPOINTMENT_REQUEST_REJECTED';
ALTER TYPE "AuditEventType" ADD VALUE 'APPOINTMENT_REQUEST_CANCELLED';

-- CreateEnum
CREATE TYPE "AppointmentRequestStatus" AS ENUM ('PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "AppointmentVisitPurpose" AS ENUM ('BRIDAL', 'FITTING', 'CUSTOM', 'GENERAL');

-- CreateEnum
CREATE TYPE "AppointmentEmailDeliveryStatus" AS ENUM ('PENDING', 'SENT', 'FAILED', 'SKIPPED');

-- CreateTable
CREATE TABLE "AppointmentRequest" (
    "id" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "preferredDate" DATE NOT NULL,
    "preferredTimeRange" TEXT NOT NULL,
    "purpose" "AppointmentVisitPurpose" NOT NULL,
    "message" TEXT,
    "status" "AppointmentRequestStatus" NOT NULL DEFAULT 'PENDING',
    "adminNote" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewedByUserId" TEXT,
    "customerAckEmailStatus" "AppointmentEmailDeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "businessNotifyEmailStatus" "AppointmentEmailDeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "customerAckEmailErrorCode" TEXT,
    "businessNotifyEmailErrorCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AppointmentRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AppointmentRequest_idempotencyKey_key" ON "AppointmentRequest"("idempotencyKey");

-- CreateIndex
CREATE INDEX "AppointmentRequest_status_createdAt_idx" ON "AppointmentRequest"("status", "createdAt");

-- CreateIndex
CREATE INDEX "AppointmentRequest_email_createdAt_idx" ON "AppointmentRequest"("email", "createdAt");

-- CreateIndex
CREATE INDEX "AppointmentRequest_preferredDate_idx" ON "AppointmentRequest"("preferredDate");

COMMIT;
