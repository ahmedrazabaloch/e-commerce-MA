-- Additive HomepageReel table for admin-managed homepage reel videos.
-- Paths are MEDIA_ROOT-relative locators (not public URLs).

CREATE TABLE IF NOT EXISTS "HomepageReel" (
    "id" TEXT NOT NULL,
    "legacyKey" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "label" TEXT NOT NULL,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "originalPath" TEXT NOT NULL,
    "originalMime" TEXT NOT NULL,
    "originalBytes" INTEGER NOT NULL,
    "checksum" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HomepageReel_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "HomepageReel_legacyKey_key" ON "HomepageReel"("legacyKey");
CREATE INDEX IF NOT EXISTS "HomepageReel_isEnabled_sortOrder_idx" ON "HomepageReel"("isEnabled", "sortOrder");
CREATE INDEX IF NOT EXISTS "HomepageReel_sortOrder_idx" ON "HomepageReel"("sortOrder");
