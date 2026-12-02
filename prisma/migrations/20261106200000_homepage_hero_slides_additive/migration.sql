-- Additive homepage hero slides migration (NOT APPLIED — pending separate DB activation approval).
-- Preserves identity / catalog baselines; does not rewrite prior migrations.
-- Explicit transaction for atomic apply under Prisma 7.x PostgreSQL deploy
-- (no automatic migration transaction). Requires PostgreSQL >= 12 for
-- ALTER TYPE ... ADD VALUE inside a transaction.
-- New AuditEventType values are NOT referenced by DML before COMMIT.

BEGIN;

-- AlterEnum (homepage hero CMS — values unused until after COMMIT)
ALTER TYPE "AuditEventType" ADD VALUE 'HOMEPAGE_HERO_SLIDE_CHANGED';
ALTER TYPE "AuditEventType" ADD VALUE 'HOMEPAGE_HERO_SLIDE_PUBLISHED';
ALTER TYPE "AuditEventType" ADD VALUE 'HOMEPAGE_HERO_SLIDE_UNPUBLISHED';

-- CreateEnum
CREATE TYPE "HomepageHeroSlideStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateTable
CREATE TABLE "HomepageHeroSlide" (
    "id" TEXT NOT NULL,
    "legacyKey" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "alt" TEXT,
    "desktopObjectPosition" TEXT NOT NULL DEFAULT '50% 50%',
    "mobileObjectPosition" TEXT NOT NULL DEFAULT '50% 50%',
    "status" "HomepageHeroSlideStatus" NOT NULL DEFAULT 'DRAFT',
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "desktopOriginalPath" TEXT,
    "desktopOriginalMime" TEXT,
    "desktopOriginalBytes" INTEGER,
    "desktopWidth" INTEGER,
    "desktopHeight" INTEGER,
    "desktopChecksum" TEXT,
    "desktopWebpPath" TEXT,
    "desktopAvifPath" TEXT,
    "mobileOriginalPath" TEXT,
    "mobileOriginalMime" TEXT,
    "mobileOriginalBytes" INTEGER,
    "mobileWidth" INTEGER,
    "mobileHeight" INTEGER,
    "mobileChecksum" TEXT,
    "mobileWebpPath" TEXT,
    "mobileAvifPath" TEXT,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HomepageHeroSlide_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "HomepageHeroSlide_legacyKey_key" ON "HomepageHeroSlide"("legacyKey");

-- CreateIndex
CREATE INDEX "HomepageHeroSlide_status_isEnabled_sortOrder_idx" ON "HomepageHeroSlide"("status", "isEnabled", "sortOrder");

-- CreateIndex
CREATE INDEX "HomepageHeroSlide_sortOrder_idx" ON "HomepageHeroSlide"("sortOrder");

COMMIT;
