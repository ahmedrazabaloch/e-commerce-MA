import {
  adminReelPreviewPath,
  publicReelMediaPath,
} from "@/modules/storefront/reels/paths";
import type { ReelSlide } from "@/modules/storefront/home/reels";

/**
 * Client-safe homepage reel DTO.
 * Never includes filesystem paths or private locators.
 */
export type HomepageReelDto = {
  id: string;
  legacyKey: string | null;
  sortOrder: number;
  label: string;
  isEnabled: boolean;
  originalBytes: number;
  originalMime: string;
  /** Authorized admin preview. Requires staff + admin.homepage.manage. */
  adminPreviewPath: string;
  /** Public media path — only valid when enabled at serve time. */
  publicSrc: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type HomepageReelRow = {
  id: string;
  legacyKey: string | null;
  sortOrder: number;
  label: string;
  isEnabled: boolean;
  originalPath: string;
  originalMime: string;
  originalBytes: number;
  checksum: string;
  createdAt: Date;
  updatedAt: Date;
};

export function toHomepageReelDto(row: HomepageReelRow): HomepageReelDto {
  return {
    id: row.id,
    legacyKey: row.legacyKey,
    sortOrder: row.sortOrder,
    label: row.label,
    isEnabled: row.isEnabled,
    originalBytes: row.originalBytes,
    originalMime: row.originalMime,
    adminPreviewPath: adminReelPreviewPath(row.id, row.updatedAt),
    publicSrc: row.isEnabled
      ? publicReelMediaPath(row.id, row.updatedAt)
      : null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function toStorefrontReelSlide(row: HomepageReelRow): ReelSlide {
  return {
    id: row.id,
    src: publicReelMediaPath(row.id, row.updatedAt),
    label: row.label,
  };
}
