-- Additive homepage content & Coming Soon CMS migration (NOT APPLIED — pending DB backup confirmation and migration deploy).
-- Preserves all existing tables and data; contains zero destructive statements.
-- Explicit transaction for atomic apply under Prisma 7.x PostgreSQL deploy.
-- Requires PostgreSQL >= 12 for ALTER TYPE ... ADD VALUE inside a transaction.

BEGIN;

-- AlterEnum (unused in DML before COMMIT)
ALTER TYPE "AuditEventType" ADD VALUE 'HOMEPAGE_CONTENT_CHANGED';

-- CreateEnum
CREATE TYPE "HomepageContentSectionKey" AS ENUM (
    'JUST_FROM_ATELIER',
    'TEMPLATE_PREVIEW',
    'PRIVATE_APPOINTMENTS',
    'BRAND_INTRODUCTION'
);

-- CreateEnum
CREATE TYPE "HomepageContentDisplayMode" AS ENUM (
    'PLACEHOLDER',
    'IMAGE'
);

-- CreateEnum
CREATE TYPE "HomepageContentTone" AS ENUM (
    'IVORY',
    'CHAMPAGNE',
    'ESPRESSO'
);

-- CreateTable
CREATE TABLE "HomepageContentItem" (
    "id" TEXT NOT NULL,
    "sectionKey" "HomepageContentSectionKey" NOT NULL,
    "slotKey" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "displayMode" "HomepageContentDisplayMode" NOT NULL DEFAULT 'PLACEHOLDER',
    "tone" "HomepageContentTone" NOT NULL DEFAULT 'IVORY',
    "eyebrow" TEXT,
    "title" TEXT,
    "description" TEXT,
    "supportingText" TEXT,
    "imageAlt" TEXT,
    "imageObjectPosition" TEXT NOT NULL DEFAULT '50% 50%',
    "imageOriginalPath" TEXT,
    "imageOriginalMime" TEXT,
    "imageOriginalBytes" INTEGER,
    "imageWidth" INTEGER,
    "imageHeight" INTEGER,
    "imageChecksum" TEXT,
    "imageWebpPath" TEXT,
    "imageAvifPath" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HomepageContentItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "HomepageContentItem_slotKey_key" ON "HomepageContentItem"("slotKey");

-- CreateIndex
CREATE INDEX "HomepageContentItem_sectionKey_isEnabled_sortOrder_idx" ON "HomepageContentItem"("sectionKey", "isEnabled", "sortOrder");

-- CreateIndex
CREATE INDEX "HomepageContentItem_sectionKey_sortOrder_idx" ON "HomepageContentItem"("sectionKey", "sortOrder");

COMMIT;
