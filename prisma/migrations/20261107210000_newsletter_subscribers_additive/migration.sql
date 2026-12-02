-- Additive newsletter subscriber migration (NOT APPLIED — pending separate DB activation approval).
-- Preserves identity / catalog / homepage / appointment / quotation baselines.
-- Explicit transaction for atomic apply under Prisma 7.x PostgreSQL deploy
-- (no automatic migration transaction). Requires PostgreSQL >= 12 for
-- ALTER TYPE ... ADD VALUE inside a transaction.
-- New AuditEventType values are NOT referenced by DML before COMMIT.

BEGIN;

-- AlterEnum (newsletter — values unused until after COMMIT)
ALTER TYPE "AuditEventType" ADD VALUE 'NEWSLETTER_SUBSCRIBER_CREATED';
ALTER TYPE "AuditEventType" ADD VALUE 'NEWSLETTER_SUBSCRIBER_REACTIVATED';
ALTER TYPE "AuditEventType" ADD VALUE 'NEWSLETTER_SUBSCRIBER_UNSUBSCRIBED';

-- CreateEnum
CREATE TYPE "NewsletterSubscriptionStatus" AS ENUM ('ACTIVE', 'UNSUBSCRIBED');

-- CreateEnum
CREATE TYPE "NewsletterEmailDeliveryStatus" AS ENUM ('PENDING', 'SENT', 'FAILED', 'SKIPPED');

-- CreateTable
CREATE TABLE "NewsletterSubscriber" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "status" "NewsletterSubscriptionStatus" NOT NULL DEFAULT 'ACTIVE',
    "source" TEXT,
    "subscribedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "unsubscribedAt" TIMESTAMP(3),
    "reactivatedAt" TIMESTAMP(3),
    "confirmationEmailStatus" "NewsletterEmailDeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "confirmationEmailErrorCode" TEXT,
    "unsubscribeTokenHash" TEXT NOT NULL,
    "unsubscribeTokenCreatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NewsletterSubscriber_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "NewsletterSubscriber_email_key" ON "NewsletterSubscriber"("email");

-- CreateIndex
CREATE UNIQUE INDEX "NewsletterSubscriber_unsubscribeTokenHash_key" ON "NewsletterSubscriber"("unsubscribeTokenHash");

-- CreateIndex
CREATE INDEX "NewsletterSubscriber_status_subscribedAt_idx" ON "NewsletterSubscriber"("status", "subscribedAt");

-- CreateIndex
CREATE INDEX "NewsletterSubscriber_subscribedAt_idx" ON "NewsletterSubscriber"("subscribedAt");

COMMIT;
