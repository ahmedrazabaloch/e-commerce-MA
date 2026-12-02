-- Additive newsletter consent-evidence columns (NOT APPLIED — pending separate DB activation approval).
-- Extends NewsletterSubscriber without dropping or rewriting existing rows.
-- Explicit transaction for atomic apply under Prisma 7.x PostgreSQL deploy
-- (no automatic migration transaction).

BEGIN;

-- AlterTable
ALTER TABLE "NewsletterSubscriber" ADD COLUMN "consentAcceptedAt" TIMESTAMP(3);
ALTER TABLE "NewsletterSubscriber" ADD COLUMN "consentVersion" TEXT;
ALTER TABLE "NewsletterSubscriber" ADD COLUMN "consentTextSnapshot" TEXT;
ALTER TABLE "NewsletterSubscriber" ADD COLUMN "privacyPolicyVersion" TEXT;
ALTER TABLE "NewsletterSubscriber" ADD COLUMN "consentMethod" TEXT;

-- CreateIndex
CREATE INDEX "NewsletterSubscriber_consentVersion_idx" ON "NewsletterSubscriber"("consentVersion");

COMMIT;
