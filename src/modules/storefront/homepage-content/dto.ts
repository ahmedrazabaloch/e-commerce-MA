import type {
  HomepageContentDisplayMode,
  HomepageContentSectionKey,
  HomepageContentTone,
} from "@/generated/prisma/client";
import type { HomepageContentDefaultSeed } from "@/modules/storefront/homepage-content/defaults";

/**
 * Client-safe admin & storefront DTO for HomepageContentItem.
 * Never exposes filesystem paths or MEDIA_ROOT internals.
 */
export type HomepageContentItemDto = {
  id: string;
  sectionKey: HomepageContentSectionKey;
  slotKey: string | null;
  sortOrder: number;
  isEnabled: boolean;
  displayMode: HomepageContentDisplayMode;
  tone: HomepageContentTone;
  eyebrow: string | null;
  title: string | null;
  description: string | null;
  supportingText: string | null;
  imageAlt: string | null;
  imageObjectPosition: string;
  hasImage: boolean;
  imageWidth: number | null;
  imageHeight: number | null;
  imageOriginalBytes: number | null;
  imageOriginalMime: string | null;
  /** Authorized staff preview URL (requires admin.homepage.manage). */
  adminPreviewPath: string | null;
  /** Public WebP/AVIF URLs — served only when item is enabled and displayMode=IMAGE. */
  publicWebpPath: string | null;
  publicAvifPath: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type HomepageContentRow = {
  id: string;
  sectionKey: HomepageContentSectionKey;
  slotKey: string | null;
  sortOrder: number;
  isEnabled: boolean;
  displayMode: HomepageContentDisplayMode;
  tone: HomepageContentTone;
  eyebrow: string | null;
  title: string | null;
  description: string | null;
  supportingText: string | null;
  imageAlt: string | null;
  imageObjectPosition: string;
  imageOriginalPath: string | null;
  imageOriginalMime: string | null;
  imageOriginalBytes: number | null;
  imageWidth: number | null;
  imageHeight: number | null;
  imageChecksum: string | null;
  imageWebpPath: string | null;
  imageAvifPath: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type StorefrontHomepageContentSlot = {
  id: string;
  sectionKey: HomepageContentSectionKey;
  slotKey: string | null;
  sortOrder: number;
  isEnabled: boolean;
  displayMode: HomepageContentDisplayMode;
  tone: HomepageContentTone;
  eyebrow: string | null;
  title: string | null;
  description: string | null;
  supportingText: string | null;
  imageAlt: string | null;
  imageObjectPosition: string;
  srcWebp: string | null;
  srcAvif: string | null;
};

export function hasUploadedHomepageContentImage(
  row: Pick<
    HomepageContentRow,
    "imageOriginalPath" | "imageWebpPath" | "imageAvifPath"
  >,
): boolean {
  return Boolean(
    row.imageOriginalPath && row.imageWebpPath && row.imageAvifPath,
  );
}

export function toHomepageContentItemDto(
  row: HomepageContentRow,
): HomepageContentItemDto {
  const hasImage = hasUploadedHomepageContentImage(row);
  const versionQuery = `v=${row.updatedAt.getTime()}`;

  return {
    id: row.id,
    sectionKey: row.sectionKey,
    slotKey: row.slotKey,
    sortOrder: row.sortOrder,
    isEnabled: row.isEnabled,
    displayMode: row.displayMode,
    tone: row.tone,
    eyebrow: row.eyebrow,
    title: row.title,
    description: row.description,
    supportingText: row.supportingText,
    imageAlt: row.imageAlt,
    imageObjectPosition: row.imageObjectPosition,
    hasImage,
    imageWidth: row.imageWidth,
    imageHeight: row.imageHeight,
    imageOriginalBytes: row.imageOriginalBytes,
    imageOriginalMime: row.imageOriginalMime,
    adminPreviewPath: hasImage
      ? `/api/admin/homepage/content/${row.id}/webp?${versionQuery}`
      : null,
    publicWebpPath: hasImage
      ? `/api/media/homepage-content/${row.id}/webp?${versionQuery}`
      : null,
    publicAvifPath: hasImage
      ? `/api/media/homepage-content/${row.id}/avif?${versionQuery}`
      : null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function toStorefrontContentSlot(
  row: HomepageContentRow,
): StorefrontHomepageContentSlot {
  const hasImage = hasUploadedHomepageContentImage(row);
  const showImage = row.isEnabled && row.displayMode === "IMAGE" && hasImage;
  const versionQuery = `v=${row.updatedAt.getTime()}`;

  return {
    id: row.id,
    sectionKey: row.sectionKey,
    slotKey: row.slotKey,
    sortOrder: row.sortOrder,
    isEnabled: row.isEnabled,
    displayMode: showImage ? "IMAGE" : "PLACEHOLDER",
    tone: row.tone,
    eyebrow: row.eyebrow,
    title: row.title,
    description: row.description,
    supportingText: row.supportingText,
    imageAlt: row.imageAlt,
    imageObjectPosition: row.imageObjectPosition,
    srcWebp: showImage
      ? `/api/media/homepage-content/${row.id}/webp?${versionQuery}`
      : null,
    srcAvif: showImage
      ? `/api/media/homepage-content/${row.id}/avif?${versionQuery}`
      : null,
  };
}

export function defaultSeedToStorefrontSlot(
  seed: HomepageContentDefaultSeed,
): StorefrontHomepageContentSlot {
  return {
    id: `default_${seed.slotKey}`,
    sectionKey: seed.sectionKey,
    slotKey: seed.slotKey,
    sortOrder: seed.sortOrder,
    isEnabled: seed.isEnabled,
    displayMode: seed.displayMode,
    tone: seed.tone,
    eyebrow: seed.eyebrow,
    title: seed.title,
    description: seed.description,
    supportingText: seed.supportingText,
    imageAlt: seed.imageAlt,
    imageObjectPosition: seed.imageObjectPosition,
    srcWebp: null,
    srcAvif: null,
  };
}
