import type { HomepageHeroSlideStatus } from "@/generated/prisma/client";
import type { HeroSlide } from "@/modules/storefront/home/hero-slides";

/**
 * Client-safe homepage hero slide DTO.
 * Never includes filesystem paths or original private locators.
 */
export type HomepageHeroSlideDto = {
  id: string;
  legacyKey: string | null;
  sortOrder: number;
  alt: string | null;
  desktopObjectPosition: string;
  mobileObjectPosition: string;
  status: HomepageHeroSlideStatus;
  isEnabled: boolean;
  hasDesktop: boolean;
  hasMobile: boolean;
  desktopWidth: number | null;
  desktopHeight: number | null;
  desktopOriginalBytes: number | null;
  desktopOriginalMime: string | null;
  mobileWidth: number | null;
  mobileHeight: number | null;
  mobileOriginalBytes: number | null;
  mobileOriginalMime: string | null;
  /** Authorized admin preview (WebP). Requires staff + admin.homepage.manage. */
  adminDesktopPreviewPath: string | null;
  adminMobilePreviewPath: string | null;
  /** Public WebP paths — only valid when PUBLISHED and enabled at serve time. */
  publicDesktopWebpPath: string | null;
  publicDesktopAvifPath: string | null;
  publicMobileWebpPath: string | null;
  publicMobileAvifPath: string | null;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

function versionQuery(updatedAt: Date): string {
  return `v=${updatedAt.getTime()}`;
}

export type HomepageHeroSlideRow = {
  id: string;
  legacyKey: string | null;
  sortOrder: number;
  alt: string | null;
  desktopObjectPosition: string;
  mobileObjectPosition: string;
  status: HomepageHeroSlideStatus;
  isEnabled: boolean;
  desktopOriginalPath: string | null;
  desktopOriginalMime: string | null;
  desktopOriginalBytes: number | null;
  desktopWidth: number | null;
  desktopHeight: number | null;
  desktopWebpPath: string | null;
  desktopAvifPath: string | null;
  mobileOriginalPath: string | null;
  mobileOriginalMime: string | null;
  mobileOriginalBytes: number | null;
  mobileWidth: number | null;
  mobileHeight: number | null;
  mobileWebpPath: string | null;
  mobileAvifPath: string | null;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export function toHomepageHeroSlideDto(
  slide: HomepageHeroSlideRow,
): HomepageHeroSlideDto {
  const version = versionQuery(slide.updatedAt);
  const hasDesktop = Boolean(
    slide.desktopWebpPath && slide.desktopOriginalPath,
  );
  const hasMobile = Boolean(slide.mobileWebpPath && slide.mobileOriginalPath);

  return {
    id: slide.id,
    legacyKey: slide.legacyKey,
    sortOrder: slide.sortOrder,
    alt: slide.alt,
    desktopObjectPosition: slide.desktopObjectPosition,
    mobileObjectPosition: slide.mobileObjectPosition,
    status: slide.status,
    isEnabled: slide.isEnabled,
    hasDesktop,
    hasMobile,
    desktopWidth: slide.desktopWidth,
    desktopHeight: slide.desktopHeight,
    desktopOriginalBytes: slide.desktopOriginalBytes,
    desktopOriginalMime: slide.desktopOriginalMime,
    mobileWidth: slide.mobileWidth,
    mobileHeight: slide.mobileHeight,
    mobileOriginalBytes: slide.mobileOriginalBytes,
    mobileOriginalMime: slide.mobileOriginalMime,
    adminDesktopPreviewPath: hasDesktop
      ? `/api/admin/homepage/hero/${slide.id}/desktop/webp?${version}`
      : null,
    adminMobilePreviewPath: hasMobile
      ? `/api/admin/homepage/hero/${slide.id}/mobile/webp?${version}`
      : null,
    publicDesktopWebpPath: hasDesktop
      ? `/api/media/hero/${slide.id}/desktop/webp?${version}`
      : null,
    publicDesktopAvifPath: hasDesktop
      ? `/api/media/hero/${slide.id}/desktop/avif?${version}`
      : null,
    publicMobileWebpPath: hasMobile
      ? `/api/media/hero/${slide.id}/mobile/webp?${version}`
      : null,
    publicMobileAvifPath: hasMobile
      ? `/api/media/hero/${slide.id}/mobile/avif?${version}`
      : null,
    publishedAt: slide.publishedAt,
    createdAt: slide.createdAt,
    updatedAt: slide.updatedAt,
  };
}

/**
 * Maps a published+enabled slide row to the Phase 3 carousel contract.
 * Callers must only pass rows already filtered for public eligibility.
 */
export function toPublicHeroSlide(slide: HomepageHeroSlideRow): HeroSlide {
  const version = versionQuery(slide.updatedAt);
  if (!slide.desktopWebpPath || !slide.mobileWebpPath) {
    throw new Error("Public hero slide is missing required image variants.");
  }
  return {
    id: slide.id,
    alt: slide.alt?.trim() || "Homepage hero image",
    desktopSrc: `/api/media/hero/${slide.id}/desktop/webp?${version}`,
    desktopAvifSrc: slide.desktopAvifPath
      ? `/api/media/hero/${slide.id}/desktop/avif?${version}`
      : null,
    mobileSrc: `/api/media/hero/${slide.id}/mobile/webp?${version}`,
    mobileAvifSrc: slide.mobileAvifPath
      ? `/api/media/hero/${slide.id}/mobile/avif?${version}`
      : null,
    desktopObjectPosition: slide.desktopObjectPosition,
    mobileObjectPosition: slide.mobileObjectPosition,
  };
}

export function slideHasBothSlots(slide: HomepageHeroSlideRow): boolean {
  return Boolean(
    slide.desktopOriginalPath &&
    slide.desktopWebpPath &&
    slide.mobileOriginalPath &&
    slide.mobileWebpPath,
  );
}
