-- Additive quotation inquiry migration (NOT APPLIED — pending separate DB activation approval).
-- Explicit transaction for atomic apply under Prisma 7.x PostgreSQL deploy.

BEGIN;

ALTER TYPE "AuditEventType" ADD VALUE 'QUOTATION_INQUIRY_CREATED';
ALTER TYPE "AuditEventType" ADD VALUE 'QUOTATION_INQUIRY_RESPONDED';
ALTER TYPE "AuditEventType" ADD VALUE 'QUOTATION_INQUIRY_ACCEPTED';
ALTER TYPE "AuditEventType" ADD VALUE 'QUOTATION_INQUIRY_REJECTED';

CREATE TYPE "QuotationInquiryStatus" AS ENUM ('PENDING', 'RESPONDED', 'ACCEPTED', 'REJECTED');

CREATE TYPE "QuotationEmailDeliveryStatus" AS ENUM ('PENDING', 'SENT', 'FAILED', 'SKIPPED');

CREATE TABLE "QuotationInquiry" (
    "id" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "productSlug" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "fabricCode" TEXT,
    "fabricName" TEXT,
    "selectedSize" TEXT,
    "customerName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "message" TEXT,
    "status" "QuotationInquiryStatus" NOT NULL DEFAULT 'PENDING',
    "adminNote" TEXT,
    "adminResponse" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewedByUserId" TEXT,
    "customerAckEmailStatus" "QuotationEmailDeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "businessNotifyEmailStatus" "QuotationEmailDeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "statusNotifyEmailStatus" "QuotationEmailDeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "customerAckEmailErrorCode" TEXT,
    "businessNotifyEmailErrorCode" TEXT,
    "statusNotifyEmailErrorCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QuotationInquiry_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "QuotationInquiry_idempotencyKey_key" ON "QuotationInquiry"("idempotencyKey");

CREATE INDEX "QuotationInquiry_status_createdAt_idx" ON "QuotationInquiry"("status", "createdAt");

CREATE INDEX "QuotationInquiry_email_createdAt_idx" ON "QuotationInquiry"("email", "createdAt");

CREATE INDEX "QuotationInquiry_productId_createdAt_idx" ON "QuotationInquiry"("productId", "createdAt");

ALTER TABLE "QuotationInquiry" ADD CONSTRAINT "QuotationInquiry_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
