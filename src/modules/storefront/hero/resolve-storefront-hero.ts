import type { PrismaClient } from "@/generated/prisma/client";
import {
  slideHasBothSlots,
  toPublicHeroSlide,
} from "@/modules/storefront/hero/dto";
import { isHomepageHeroSchemaUnavailable } from "@/modules/storefront/hero/schema-availability";
import {
  HERO_SLIDES,
  type HeroSlide,
} from "@/modules/storefront/home/hero-slides";

export type StorefrontHeroSource = "database" | "static";

export type StorefrontHeroResolution = {
  slides: HeroSlide[];
  source: StorefrontHeroSource;
  /**
   * False when the HomepageHeroSlide table/relation is unavailable
   * (migration not applied). True when the schema is queryable.
   */
  schemaReady: boolean;
  /**
   * True only while the hero table exists but contains zero rows
   * (pre-import). After any DB-managed slide exists, this is false —
   * even if every slide is draft/disabled/unpublished.
   */
  awaitingImport: boolean;
};

/**
 * Resolves homepage hero slides for the storefront using a single DB query.
 *
 * Fallback policy:
 * - Schema unavailable → static Phase 3 HERO_SLIDES (schemaReady=false).
 * - Schema ready + zero rows → static HERO_SLIDES (awaitingImport=true)
 *   for temporary pre-cutover / mid-import continuity.
 * - Schema ready + any HomepageHeroSlide row exists → database mode:
 *   return only PUBLISHED+enabled slides (may be empty). Never resurrect
 *   static demos after an admin disables/unpublishes all managed slides.
 * - Unexpected database errors are rethrown (not masked as success).
 */
export async function resolveStorefrontHeroSlides(
  prisma: PrismaClient,
): Promise<StorefrontHeroResolution> {
  try {
    const rows = await prisma.homepageHeroSlide.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });

    if (rows.length === 0) {
      return {
        slides: [...HERO_SLIDES],
        source: "static",
        schemaReady: true,
        awaitingImport: true,
      };
    }

    const published = rows
      .filter((row) => row.status === "PUBLISHED" && row.isEnabled)
      .filter(slideHasBothSlots)
      .map(toPublicHeroSlide);

    return {
      slides: published,
      source: "database",
      schemaReady: true,
      awaitingImport: false,
    };
  } catch (error: unknown) {
    if (isHomepageHeroSchemaUnavailable(error)) {
      return {
        slides: [...HERO_SLIDES],
        source: "static",
        schemaReady: false,
        awaitingImport: true,
      };
    }
    throw error;
  }
}
