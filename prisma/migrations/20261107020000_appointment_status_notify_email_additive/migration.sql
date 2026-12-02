-- Additive Phase 6B status-notification email columns (NOT APPLIED — pending separate DB activation approval).
-- Preserves prior appointment request baseline; does not rewrite prior migrations.
-- Explicit transaction for atomic apply under Prisma 7.x PostgreSQL deploy.

BEGIN;

ALTER TABLE "AppointmentRequest"
ADD COLUMN "statusNotifyEmailStatus" "AppointmentEmailDeliveryStatus" NOT NULL DEFAULT 'PENDING';

ALTER TABLE "AppointmentRequest"
ADD COLUMN "statusNotifyEmailErrorCode" TEXT;

COMMIT;
