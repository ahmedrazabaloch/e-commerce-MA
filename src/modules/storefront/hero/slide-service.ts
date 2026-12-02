import type { PrismaClient } from "@/generated/prisma/client";
import {
  assertMediaDiskSpace,
  isEnospcError,
} from "@/modules/catalog/media/disk-space";
import {
  assertReadableMediaFile,
  mediaAbsoluteFromRelative,
  removeMediaFileIfExists,
  writeBufferAtomic,
} from "@/modules/catalog/media/storage";
import {
  withHomepageHeroCatalogLock,
  withHomepageHeroSlideLock,
} from "@/modules/identity/crypto/advisory-lock";
import {
  HERO_SLIDE_MAX_COUNT,
  type HeroImageSlot,
} from "@/modules/storefront/hero/constants";
import { createHeroSlideId } from "@/modules/storefront/hero/create-id";
import { detectAllowedHeroImageMime } from "@/modules/storefront/hero/detect";
import {
  slideHasBothSlots,
  toHomepageHeroSlideDto,
  toPublicHeroSlide,
  type HomepageHeroSlideDto,
  type HomepageHeroSlideRow,
} from "@/modules/storefront/hero/dto";
import { HeroDomainError } from "@/modules/storefront/hero/errors";
import { recordHomepageHeroAudit } from "@/modules/storefront/hero/audit";
import {
  mediaVersionFromChecksum,
  relativeHeroOriginalPath,
  relativeHeroVariantPath,
} from "@/modules/storefront/hero/paths";
import { processHeroImageBuffer } from "@/modules/storefront/hero/process";
import type { HeroSlide } from "@/modules/storefront/home/hero-slides";

function rethrowMediaWriteError(error: unknown): never {
  if (error instanceof HeroDomainError) {
    throw error;
  }
  if (isEnospcError(error)) {
    throw new HeroDomainError(
      "CONFLICT",
      "Insufficient disk space to store hero images.",
    );
  }
  throw error;
}

function requireActor(actorUserId: string | undefined): string {
  const id = actorUserId?.trim();
  if (!id) {
    throw new HeroDomainError("ACTOR_REQUIRED", "Actor user id is required.");
  }
  return id;
}

async function requireSlide(
  prisma: PrismaClient,
  slideId: string,
): Promise<HomepageHeroSlideRow> {
  const slide = await prisma.homepageHeroSlide.findUnique({
    where: { id: slideId },
  });
  if (!slide) {
    throw new HeroDomainError("NOT_FOUND", "Hero slide not found.");
  }
  return slide;
}

function collectSlideRelativePaths(slide: HomepageHeroSlideRow): string[] {
  return [
    slide.desktopOriginalPath,
    slide.desktopWebpPath,
    slide.desktopAvifPath,
    slide.mobileOriginalPath,
    slide.mobileWebpPath,
    slide.mobileAvifPath,
  ].filter((value): value is string => Boolean(value));
}

function slotPaths(slide: HomepageHeroSlideRow, slot: HeroImageSlot) {
  if (slot === "desktop") {
    return {
      originalPath: slide.desktopOriginalPath,
      webpPath: slide.desktopWebpPath,
      avifPath: slide.desktopAvifPath,
    };
  }
  return {
    originalPath: slide.mobileOriginalPath,
    webpPath: slide.mobileWebpPath,
    avifPath: slide.mobileAvifPath,
  };
}

export async function listHomepageHeroSlides(
  prisma: PrismaClient,
): Promise<HomepageHeroSlideDto[]> {
  const rows = await prisma.homepageHeroSlide.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return rows.map(toHomepageHeroSlideDto);
}

/**
 * Public carousel source. Only PUBLISHED + enabled slides with both slots.
 * Empty array is a valid result (storefront shows solid background + copy).
 */
export async function getPublishedHeroSlides(
  prisma: PrismaClient,
): Promise<HeroSlide[]> {
  const rows = await prisma.homepageHeroSlide.findMany({
    where: { status: "PUBLISHED", isEnabled: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return rows.filter(slideHasBothSlots).map(toPublicHeroSlide);
}

export async function createHomepageHeroSlide(
  prisma: PrismaClient,
  input: {
    actorUserId: string;
    alt?: string | null;
    desktopObjectPosition?: string;
    mobileObjectPosition?: string;
    legacyKey?: string | null;
  },
): Promise<HomepageHeroSlideDto> {
  const actorUserId = requireActor(input.actorUserId);
  const id = createHeroSlideId();

  const created = await withHomepageHeroCatalogLock(prisma, async (tx) => {
    const count = await tx.homepageHeroSlide.count();
    if (count >= HERO_SLIDE_MAX_COUNT) {
      throw new HeroDomainError(
        "CONFLICT",
        `A maximum of ${HERO_SLIDE_MAX_COUNT} homepage hero slides is allowed.`,
      );
    }

    if (input.legacyKey) {
      const existing = await tx.homepageHeroSlide.findUnique({
        where: { legacyKey: input.legacyKey },
      });
      if (existing) {
        throw new HeroDomainError(
          "CONFLICT",
          "A hero slide with this legacy key already exists.",
        );
      }
    }

    const maxSort = await tx.homepageHeroSlide.aggregate({
      _max: { sortOrder: true },
    });
    const sortOrder = (maxSort._max.sortOrder ?? -1) + 1;

    const row = await tx.homepageHeroSlide.create({
      data: {
        id,
        legacyKey: input.legacyKey?.trim() || null,
        sortOrder,
        alt: input.alt?.trim() || null,
        desktopObjectPosition: input.desktopObjectPosition?.trim() || "50% 50%",
        mobileObjectPosition: input.mobileObjectPosition?.trim() || "50% 50%",
        status: "DRAFT",
        isEnabled: true,
      },
    });

    await recordHomepageHeroAudit(tx, {
      type: "HOMEPAGE_HERO_SLIDE_CHANGED",
      actorUserId,
      metadata: { slideId: row.id, action: "create" },
    });

    return row;
  });

  return toHomepageHeroSlideDto(created);
}

export async function updateHomepageHeroSlideMeta(
  prisma: PrismaClient,
  input: {
    slideId: string;
    actorUserId: string;
    alt?: string | null;
    desktopObjectPosition?: string;
    mobileObjectPosition?: string;
    isEnabled?: boolean;
  },
): Promise<HomepageHeroSlideDto> {
  const actorUserId = requireActor(input.actorUserId);

  const updated = await withHomepageHeroSlideLock(
    prisma,
    input.slideId,
    async (tx) => {
      const existing = await tx.homepageHeroSlide.findUnique({
        where: { id: input.slideId },
      });
      if (!existing) {
        throw new HeroDomainError("NOT_FOUND", "Hero slide not found.");
      }

      const row = await tx.homepageHeroSlide.update({
        where: { id: input.slideId },
        data: {
          alt: input.alt === undefined ? undefined : input.alt?.trim() || null,
          desktopObjectPosition: input.desktopObjectPosition?.trim(),
          mobileObjectPosition: input.mobileObjectPosition?.trim(),
          isEnabled: input.isEnabled,
        },
      });

      await recordHomepageHeroAudit(tx, {
        type: "HOMEPAGE_HERO_SLIDE_CHANGED",
        actorUserId,
        metadata: { slideId: row.id, action: "update_meta" },
      });

      return row;
    },
  );

  return toHomepageHeroSlideDto(updated);
}

export async function reorderHomepageHeroSlides(
  prisma: PrismaClient,
  input: { actorUserId: string; orderedSlideIds: string[] },
): Promise<HomepageHeroSlideDto[]> {
  const actorUserId = requireActor(input.actorUserId);
  const ordered = input.orderedSlideIds.map((id) => id.trim()).filter(Boolean);

  await withHomepageHeroCatalogLock(prisma, async (tx) => {
    const existing = await tx.homepageHeroSlide.findMany({
      select: { id: true },
    });
    const existingIds = new Set(existing.map((row) => row.id));
    if (ordered.length !== existingIds.size) {
      throw new HeroDomainError(
        "VALIDATION",
        "Reorder payload must include every hero slide exactly once.",
      );
    }
    for (const id of ordered) {
      if (!existingIds.has(id)) {
        throw new HeroDomainError("VALIDATION", "Unknown hero slide id.");
      }
    }
    if (new Set(ordered).size !== ordered.length) {
      throw new HeroDomainError(
        "VALIDATION",
        "Reorder payload contains duplicate slide ids.",
      );
    }

    for (let index = 0; index < ordered.length; index += 1) {
      await tx.homepageHeroSlide.update({
        where: { id: ordered[index]! },
        data: { sortOrder: index },
      });
    }

    await recordHomepageHeroAudit(tx, {
      type: "HOMEPAGE_HERO_SLIDE_CHANGED",
      actorUserId,
      metadata: { action: "reorder", count: ordered.length },
    });
  });

  return listHomepageHeroSlides(prisma);
}

export async function uploadOrReplaceHeroSlot(
  prisma: PrismaClient,
  input: {
    slideId: string;
    slot: HeroImageSlot;
    actorUserId: string;
    bytes: Buffer;
  },
): Promise<HomepageHeroSlideDto> {
  const actorUserId = requireActor(input.actorUserId);
  await requireSlide(prisma, input.slideId);
  await assertMediaDiskSpace(input.bytes.byteLength);

  const mime = await detectAllowedHeroImageMime(input.bytes);
  const processed = await processHeroImageBuffer(input.bytes, {
    slot: input.slot,
  });
  const version = mediaVersionFromChecksum(processed.checksum);

  type Commit = {
    row: HomepageHeroSlideRow;
    previous: {
      originalPath: string | null;
      webpPath: string | null;
      avifPath: string | null;
    };
  };

  let commit: Commit;
  try {
    commit = await withHomepageHeroSlideLock(
      prisma,
      input.slideId,
      async (tx) => {
        const existing = await tx.homepageHeroSlide.findUnique({
          where: { id: input.slideId },
        });
        if (!existing) {
          throw new HeroDomainError("NOT_FOUND", "Hero slide not found.");
        }

        const previous = slotPaths(existing, input.slot);
        const isFirstUpload = !previous.originalPath;
        const originalRel = relativeHeroOriginalPath(
          existing.id,
          input.slot,
          mime,
          isFirstUpload ? undefined : version,
        );
        const webpRel = relativeHeroVariantPath(
          existing.id,
          input.slot,
          "webp",
          isFirstUpload ? undefined : version,
        );
        const avifRel = relativeHeroVariantPath(
          existing.id,
          input.slot,
          "avif",
          isFirstUpload ? undefined : version,
        );

        if (
          previous.originalPath === originalRel ||
          previous.webpPath === webpRel ||
          previous.avifPath === avifRel
        ) {
          throw new HeroDomainError(
            "CONFLICT",
            "Replacement version collides with an existing media path.",
          );
        }

        const originalAbs = mediaAbsoluteFromRelative(originalRel);
        const webpAbs = mediaAbsoluteFromRelative(webpRel);
        const avifAbs = mediaAbsoluteFromRelative(avifRel);

        let wroteNewFiles = false;
        try {
          await writeBufferAtomic(originalAbs, input.bytes);
          await writeBufferAtomic(webpAbs, processed.webp);
          await writeBufferAtomic(avifAbs, processed.avif);
          await assertReadableMediaFile(originalAbs);
          await assertReadableMediaFile(webpAbs);
          await assertReadableMediaFile(avifAbs);
          wroteNewFiles = true;

          const data =
            input.slot === "desktop"
              ? {
                  desktopOriginalPath: originalRel,
                  desktopOriginalMime: mime,
                  desktopOriginalBytes: input.bytes.byteLength,
                  desktopWidth: processed.width,
                  desktopHeight: processed.height,
                  desktopChecksum: processed.checksum,
                  desktopWebpPath: webpRel,
                  desktopAvifPath: avifRel,
                }
              : {
                  mobileOriginalPath: originalRel,
                  mobileOriginalMime: mime,
                  mobileOriginalBytes: input.bytes.byteLength,
                  mobileWidth: processed.width,
                  mobileHeight: processed.height,
                  mobileChecksum: processed.checksum,
                  mobileWebpPath: webpRel,
                  mobileAvifPath: avifRel,
                };

          const row = await tx.homepageHeroSlide.update({
            where: { id: existing.id },
            data,
          });

          await recordHomepageHeroAudit(tx, {
            type: "HOMEPAGE_HERO_SLIDE_CHANGED",
            actorUserId,
            metadata: {
              slideId: row.id,
              action: isFirstUpload ? "upload_slot" : "replace_slot",
              slot: input.slot,
            },
          });

          return { row, previous };
        } catch (error: unknown) {
          if (wroteNewFiles) {
            await removeMediaFileIfExists(originalRel);
            await removeMediaFileIfExists(webpRel);
            await removeMediaFileIfExists(avifRel);
          }
          rethrowMediaWriteError(error);
        }
      },
    );
  } catch (error: unknown) {
    rethrowMediaWriteError(error);
  }

  try {
    await removeMediaFileIfExists(commit.previous.originalPath);
    await removeMediaFileIfExists(commit.previous.webpPath);
    await removeMediaFileIfExists(commit.previous.avifPath);
  } catch {
    // Best-effort — leftover prior versions are reported by reconcile.
  }

  return toHomepageHeroSlideDto(commit.row);
}

export async function publishHomepageHeroSlide(
  prisma: PrismaClient,
  input: { slideId: string; actorUserId: string },
): Promise<HomepageHeroSlideDto> {
  const actorUserId = requireActor(input.actorUserId);

  const updated = await withHomepageHeroSlideLock(
    prisma,
    input.slideId,
    async (tx) => {
      const existing = await tx.homepageHeroSlide.findUnique({
        where: { id: input.slideId },
      });
      if (!existing) {
        throw new HeroDomainError("NOT_FOUND", "Hero slide not found.");
      }
      if (!slideHasBothSlots(existing)) {
        throw new HeroDomainError(
          "INVALID_TRANSITION",
          "Both desktop and mobile images are required before publishing.",
        );
      }

      const row = await tx.homepageHeroSlide.update({
        where: { id: existing.id },
        data: {
          status: "PUBLISHED",
          publishedAt: existing.publishedAt ?? new Date(),
        },
      });

      await recordHomepageHeroAudit(tx, {
        type: "HOMEPAGE_HERO_SLIDE_PUBLISHED",
        actorUserId,
        metadata: { slideId: row.id },
      });

      return row;
    },
  );

  return toHomepageHeroSlideDto(updated);
}

export async function unpublishHomepageHeroSlide(
  prisma: PrismaClient,
  input: { slideId: string; actorUserId: string },
): Promise<HomepageHeroSlideDto> {
  const actorUserId = requireActor(input.actorUserId);

  const updated = await withHomepageHeroSlideLock(
    prisma,
    input.slideId,
    async (tx) => {
      const existing = await tx.homepageHeroSlide.findUnique({
        where: { id: input.slideId },
      });
      if (!existing) {
        throw new HeroDomainError("NOT_FOUND", "Hero slide not found.");
      }

      const row = await tx.homepageHeroSlide.update({
        where: { id: existing.id },
        data: { status: "DRAFT" },
      });

      await recordHomepageHeroAudit(tx, {
        type: "HOMEPAGE_HERO_SLIDE_UNPUBLISHED",
        actorUserId,
        metadata: { slideId: row.id },
      });

      return row;
    },
  );

  return toHomepageHeroSlideDto(updated);
}

export async function deleteHomepageHeroSlide(
  prisma: PrismaClient,
  input: { slideId: string; actorUserId: string },
): Promise<void> {
  const actorUserId = requireActor(input.actorUserId);

  const removed = await withHomepageHeroCatalogLock(prisma, async (tx) => {
    const existing = await tx.homepageHeroSlide.findUnique({
      where: { id: input.slideId },
    });
    if (!existing) {
      throw new HeroDomainError("NOT_FOUND", "Hero slide not found.");
    }

    await tx.homepageHeroSlide.delete({ where: { id: existing.id } });

    await recordHomepageHeroAudit(tx, {
      type: "HOMEPAGE_HERO_SLIDE_CHANGED",
      actorUserId,
      metadata: { slideId: existing.id, action: "delete" },
    });

    return existing;
  });

  for (const relative of collectSlideRelativePaths(removed)) {
    await removeMediaFileIfExists(relative);
  }
}

export async function resolveHeroImageFile(
  prisma: PrismaClient,
  input: {
    slideId: string;
    slot: HeroImageSlot;
    variant: "original" | "webp" | "avif";
    allowPrivate: boolean;
  },
): Promise<{ absolutePath: string; contentType: string }> {
  const slide = await requireSlide(prisma, input.slideId);

  if (!input.allowPrivate) {
    if (slide.status !== "PUBLISHED" || !slide.isEnabled) {
      throw new HeroDomainError("NOT_FOUND", "Hero image not found.");
    }
    if (input.variant === "original") {
      throw new HeroDomainError("NOT_FOUND", "Hero image not found.");
    }
  }

  const paths = slotPaths(slide, input.slot);
  let relative: string | null | undefined;
  let contentType: string;

  switch (input.variant) {
    case "original":
      relative = paths.originalPath;
      contentType =
        (input.slot === "desktop"
          ? slide.desktopOriginalMime
          : slide.mobileOriginalMime) ?? "application/octet-stream";
      break;
    case "webp":
      relative = paths.webpPath;
      contentType = "image/webp";
      break;
    case "avif":
      relative = paths.avifPath;
      contentType = "image/avif";
      break;
    default: {
      const _exhaustive: never = input.variant;
      return _exhaustive;
    }
  }

  if (!relative) {
    throw new HeroDomainError("NOT_FOUND", "Hero image not found.");
  }

  return {
    absolutePath: mediaAbsoluteFromRelative(relative),
    contentType,
  };
}
