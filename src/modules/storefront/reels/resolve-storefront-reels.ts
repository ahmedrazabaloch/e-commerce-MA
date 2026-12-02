import type { PrismaClient } from "@/generated/prisma/client";
import { REEL_SLIDES, type ReelSlide } from "@/modules/storefront/home/reels";
import { toStorefrontReelSlide } from "@/modules/storefront/reels/dto";
import { isHomepageReelSchemaUnavailable } from "@/modules/storefront/reels/schema-availability";

export type StorefrontReelSource = "database" | "static";

export type StorefrontReelResolution = {
  slides: ReelSlide[];
  source: StorefrontReelSource;
  /**
   * False when the HomepageReel table/relation is unavailable
   * (migration not applied). True when the schema is queryable.
   */
  schemaReady: boolean;
  /**
   * True only while the reel table exists but contains zero rows
   * (pre-import). After any DB-managed reel exists, this is false —
   * even if every reel is disabled.
   */
  awaitingImport: boolean;
};

/**
 * Resolves homepage reel slides for the storefront using a single DB query.
 *
 * Fallback policy:
 * - Schema unavailable → static REEL_SLIDES (schemaReady=false).
 * - Schema ready + zero rows → static REEL_SLIDES (awaitingImport=true).
 * - Schema ready + any HomepageReel row exists → database mode:
 *   return only enabled clips (may be empty). Never resurrect static
 *   demos after an admin deletes/disables all managed reels.
 * - Unexpected database errors are rethrown (not masked as success).
 */
export async function resolveStorefrontReels(
  prisma: PrismaClient,
): Promise<StorefrontReelResolution> {
  try {
    const rows = await prisma.homepageReel.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });

    if (rows.length === 0) {
      return {
        slides: [...REEL_SLIDES],
        source: "static",
        schemaReady: true,
        awaitingImport: true,
      };
    }

    const enabled = rows
      .filter((row) => row.isEnabled)
      .map(toStorefrontReelSlide);

    return {
      slides: enabled,
      source: "database",
      schemaReady: true,
      awaitingImport: false,
    };
  } catch (error: unknown) {
    if (isHomepageReelSchemaUnavailable(error)) {
      return {
        slides: [...REEL_SLIDES],
        source: "static",
        schemaReady: false,
        awaitingImport: true,
      };
    }
    throw error;
  }
}
