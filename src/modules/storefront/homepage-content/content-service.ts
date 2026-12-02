import type {
  HomepageContentSectionKey,
  PrismaClient,
} from "@/generated/prisma/client";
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
  withHomepageContentItemLock,
  withHomepageContentSectionLock,
} from "@/modules/identity/crypto/advisory-lock";
import { recordHomepageContentAudit } from "@/modules/storefront/homepage-content/audit";
import {
  HOMEPAGE_CONTENT_TEMPLATE_MAX_COUNT,
  SINGLETON_SECTION_KEYS,
  type HomepageContentImageVariant,
} from "@/modules/storefront/homepage-content/constants";
import { createHomepageContentId } from "@/modules/storefront/homepage-content/create-id";
import { HOMEPAGE_CONTENT_DEFAULT_SEEDS } from "@/modules/storefront/homepage-content/defaults";
import {
  hasUploadedHomepageContentImage,
  toHomepageContentItemDto,
  type HomepageContentItemDto,
  type HomepageContentRow,
} from "@/modules/storefront/homepage-content/dto";
import { HomepageContentDomainError } from "@/modules/storefront/homepage-content/errors";
import {
  detectAllowedHomepageContentImageMime,
  processHomepageContentImageBuffer,
} from "@/modules/storefront/homepage-content/media-helpers";
import {
  buildUniqueMediaVersion,
  relativeHomepageContentOriginalPath,
  relativeHomepageContentVariantPath,
  resolveHomepageContentMediaAbsolutePath,
} from "@/modules/storefront/homepage-content/paths";
import {
  parseCreateTemplatePreviewInput,
  parseReorderTemplatePreviewInput,
  parseUpdateHomepageContentItemInput,
} from "@/modules/storefront/homepage-content/validation";

const SECTION_DISPLAY_ORDER: Record<HomepageContentSectionKey, number> = {
  JUST_FROM_ATELIER: 0,
  TEMPLATE_PREVIEW: 1,
  PRIVATE_APPOINTMENTS: 2,
  BRAND_INTRODUCTION: 3,
};

function sortContentRows(rows: HomepageContentRow[]): HomepageContentRow[] {
  return [...rows].sort((a, b) => {
    const secDiff =
      SECTION_DISPLAY_ORDER[a.sectionKey] - SECTION_DISPLAY_ORDER[b.sectionKey];
    if (secDiff !== 0) return secDiff;
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.createdAt.getTime() - b.createdAt.getTime();
  });
}

function rethrowMediaWriteError(error: unknown): never {
  if (error instanceof HomepageContentDomainError) {
    throw error;
  }
  if (isEnospcError(error)) {
    throw new HomepageContentDomainError(
      "CONFLICT",
      "Insufficient disk space to store homepage content images.",
    );
  }
  throw error;
}

function requireActor(actorUserId: string | undefined): string {
  const id = actorUserId?.trim();
  if (!id) {
    throw new HomepageContentDomainError(
      "ACTOR_REQUIRED",
      "Actor user id is required.",
    );
  }
  return id;
}

async function requireItem(
  prisma: PrismaClient,
  itemId: string,
): Promise<HomepageContentRow> {
  const row = await prisma.homepageContentItem.findUnique({
    where: { id: itemId },
  });
  if (!row) {
    throw new HomepageContentDomainError(
      "NOT_FOUND",
      "Homepage content item not found.",
    );
  }
  return row;
}

function collectRowMediaPaths(
  row: Pick<
    HomepageContentRow,
    "imageOriginalPath" | "imageWebpPath" | "imageAvifPath"
  >,
): string[] {
  return [row.imageOriginalPath, row.imageWebpPath, row.imageAvifPath].filter(
    (value): value is string => Boolean(value),
  );
}

/**
 * Deletes removed/replaced media files only when no remaining HomepageContentItem row
 * still references the same relative path.
 */
async function removeUnreferencedMediaPaths(
  prisma: PrismaClient,
  candidatePaths: string[],
): Promise<void> {
  const unique = [...new Set(candidatePaths)];
  for (const relativePath of unique) {
    const remainingRefs = await prisma.homepageContentItem.count({
      where: {
        OR: [
          { imageOriginalPath: relativePath },
          { imageWebpPath: relativePath },
          { imageAvifPath: relativePath },
        ],
      },
    });
    if (remainingRefs === 0) {
      await removeMediaFileIfExists(relativePath);
    }
  }
}

function emptyImageFields() {
  return {
    imageOriginalPath: null,
    imageOriginalMime: null,
    imageOriginalBytes: null,
    imageWidth: null,
    imageHeight: null,
    imageChecksum: null,
    imageWebpPath: null,
    imageAvifPath: null,
  };
}

/**
 * Idempotently initializes default CMS items:
 * - On an empty table (`count === 0`), inserts all default singletons + 3 study cards.
 * - Once rows exist, only ensures singleton slots exist without resurrecting deleted TEMPLATE_PREVIEW cards.
 */
export async function ensureDefaultHomepageContent(
  prisma: PrismaClient,
): Promise<void> {
  await withHomepageContentSectionLock(prisma, "BOOTSTRAP", async (tx) => {
    const totalCount = await tx.homepageContentItem.count();
    const seedsToEnsure =
      totalCount === 0
        ? HOMEPAGE_CONTENT_DEFAULT_SEEDS
        : HOMEPAGE_CONTENT_DEFAULT_SEEDS.filter((seed) =>
            (SINGLETON_SECTION_KEYS as readonly string[]).includes(
              seed.sectionKey,
            ),
          );

    const existingSlots = new Set(
      (
        await tx.homepageContentItem.findMany({
          where: { slotKey: { not: null } },
          select: { slotKey: true },
        })
      )
        .map((row) => row.slotKey)
        .filter((value): value is string => Boolean(value)),
    );

    const missing = seedsToEnsure.filter(
      (seed) => !existingSlots.has(seed.slotKey),
    );
    if (missing.length === 0) {
      return;
    }

    await tx.homepageContentItem.createMany({
      data: missing.map((seed) => ({
        id: createHomepageContentId(),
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
      })),
      skipDuplicates: true,
    });
  });
}

export async function listHomepageContent(
  prisma: PrismaClient,
): Promise<HomepageContentItemDto[]> {
  const rows = await prisma.homepageContentItem.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return sortContentRows(rows).map(toHomepageContentItemDto);
}

export async function ensureAndListHomepageContent(
  prisma: PrismaClient,
): Promise<HomepageContentItemDto[]> {
  await ensureDefaultHomepageContent(prisma);
  return listHomepageContent(prisma);
}

export async function getHomepageContentItem(
  prisma: PrismaClient,
  itemId: string,
): Promise<HomepageContentItemDto> {
  const row = await requireItem(prisma, itemId);
  return toHomepageContentItemDto(row);
}

export async function createTemplatePreviewItem(
  prisma: PrismaClient,
  input: {
    actorUserId: string;
    title: string;
    eyebrow?: string | null;
    description?: string | null;
    supportingText?: string | null;
    tone?: "IVORY" | "CHAMPAGNE" | "ESPRESSO";
    isEnabled?: boolean;
    imageAlt?: string | null;
    imageObjectPosition?: string;
  },
): Promise<HomepageContentItemDto> {
  const actorUserId = requireActor(input.actorUserId);
  const parsed = parseCreateTemplatePreviewInput(input);
  const id = createHomepageContentId();

  const created = await withHomepageContentSectionLock(
    prisma,
    "TEMPLATE_PREVIEW",
    async (tx) => {
      const existing = await tx.homepageContentItem.findMany({
        where: { sectionKey: "TEMPLATE_PREVIEW" },
        select: { sortOrder: true },
        orderBy: { sortOrder: "asc" },
      });

      if (existing.length >= HOMEPAGE_CONTENT_TEMPLATE_MAX_COUNT) {
        throw new HomepageContentDomainError(
          "CONFLICT",
          `A maximum of ${HOMEPAGE_CONTENT_TEMPLATE_MAX_COUNT} product template preview cards is allowed.`,
        );
      }

      const maxOrder = existing.reduce(
        (max, row) => Math.max(max, row.sortOrder),
        -1,
      );

      const row = await tx.homepageContentItem.create({
        data: {
          id,
          sectionKey: "TEMPLATE_PREVIEW",
          slotKey: null,
          sortOrder: maxOrder + 1,
          isEnabled: parsed.isEnabled ?? true,
          displayMode: "PLACEHOLDER",
          tone: parsed.tone ?? "IVORY",
          eyebrow: parsed.eyebrow ?? "Product detail template",
          title: parsed.title,
          description: parsed.description ?? "Sample layout · Coming soon",
          supportingText: parsed.supportingText ?? null,
          imageAlt: parsed.imageAlt ?? parsed.title,
          imageObjectPosition: parsed.imageObjectPosition ?? "50% 50%",
        },
      });

      await recordHomepageContentAudit(tx, {
        type: "HOMEPAGE_CONTENT_CHANGED",
        actorUserId,
        metadata: {
          itemId: row.id,
          sectionKey: row.sectionKey,
          action: "create_template_card",
        },
      });

      return row;
    },
  );

  return toHomepageContentItemDto(created);
}

export async function updateHomepageContentItem(
  prisma: PrismaClient,
  input: {
    actorUserId: string;
    itemId: string;
    isEnabled?: boolean;
    displayMode?: "PLACEHOLDER" | "IMAGE";
    tone?: "IVORY" | "CHAMPAGNE" | "ESPRESSO";
    eyebrow?: string | null;
    title?: string | null;
    description?: string | null;
    supportingText?: string | null;
    imageAlt?: string | null;
    imageObjectPosition?: string;
  },
): Promise<HomepageContentItemDto> {
  const actorUserId = requireActor(input.actorUserId);
  const parsed = parseUpdateHomepageContentItemInput(input);

  const updated = await withHomepageContentItemLock(
    prisma,
    parsed.itemId,
    async (tx) => {
      const existing = await tx.homepageContentItem.findUnique({
        where: { id: parsed.itemId },
      });
      if (!existing) {
        throw new HomepageContentDomainError(
          "NOT_FOUND",
          "Homepage content item not found.",
        );
      }

      if (
        existing.sectionKey === "TEMPLATE_PREVIEW" &&
        parsed.title !== undefined &&
        !parsed.title
      ) {
        throw new HomepageContentDomainError(
          "VALIDATION",
          "Card title is required for product template preview cards.",
        );
      }

      if (
        parsed.displayMode === "IMAGE" &&
        !hasUploadedHomepageContentImage(existing)
      ) {
        throw new HomepageContentDomainError(
          "INVALID_TRANSITION",
          "Upload an image before switching display mode to Image.",
        );
      }

      const row = await tx.homepageContentItem.update({
        where: { id: existing.id },
        data: {
          ...(parsed.isEnabled !== undefined
            ? { isEnabled: parsed.isEnabled }
            : {}),
          ...(parsed.displayMode !== undefined
            ? { displayMode: parsed.displayMode }
            : {}),
          ...(parsed.tone !== undefined ? { tone: parsed.tone } : {}),
          ...(parsed.eyebrow !== undefined ? { eyebrow: parsed.eyebrow } : {}),
          ...(parsed.title !== undefined ? { title: parsed.title } : {}),
          ...(parsed.description !== undefined
            ? { description: parsed.description }
            : {}),
          ...(parsed.supportingText !== undefined
            ? { supportingText: parsed.supportingText }
            : {}),
          ...(parsed.imageAlt !== undefined
            ? { imageAlt: parsed.imageAlt }
            : {}),
          ...(parsed.imageObjectPosition !== undefined
            ? { imageObjectPosition: parsed.imageObjectPosition }
            : {}),
        },
      });

      await recordHomepageContentAudit(tx, {
        type: "HOMEPAGE_CONTENT_CHANGED",
        actorUserId,
        metadata: {
          itemId: row.id,
          sectionKey: row.sectionKey,
          action: "update_item",
        },
      });

      return row;
    },
  );

  return toHomepageContentItemDto(updated);
}

export async function uploadOrReplaceHomepageContentImage(
  prisma: PrismaClient,
  input: {
    actorUserId: string;
    itemId: string;
    bytes: Buffer;
    imageAlt?: string | null;
    activateImage?: boolean;
  },
): Promise<HomepageContentItemDto> {
  const actorUserId = requireActor(input.actorUserId);
  await requireItem(prisma, input.itemId);
  await assertMediaDiskSpace(input.bytes.byteLength);

  const mime = await detectAllowedHomepageContentImageMime(input.bytes);
  const processed = await processHomepageContentImageBuffer(input.bytes);
  const version = buildUniqueMediaVersion(processed.checksum);

  let commit: {
    row: HomepageContentRow;
    previousPaths: string[];
  };

  try {
    commit = await withHomepageContentItemLock(
      prisma,
      input.itemId,
      async (tx) => {
        const existing = await tx.homepageContentItem.findUnique({
          where: { id: input.itemId },
        });
        if (!existing) {
          throw new HomepageContentDomainError(
            "NOT_FOUND",
            "Homepage content item not found.",
          );
        }

        const previousPaths = collectRowMediaPaths(existing);
        const originalRel = relativeHomepageContentOriginalPath(
          existing.id,
          mime,
          version,
        );
        const webpRel = relativeHomepageContentVariantPath(
          existing.id,
          "webp",
          version,
        );
        const avifRel = relativeHomepageContentVariantPath(
          existing.id,
          "avif",
          version,
        );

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

          const normalizedAlt =
            input.imageAlt !== undefined
              ? input.imageAlt?.trim() || null
              : existing.imageAlt;

          const row = await tx.homepageContentItem.update({
            where: { id: existing.id },
            data: {
              imageOriginalPath: originalRel,
              imageOriginalMime: mime,
              imageOriginalBytes: input.bytes.byteLength,
              imageWidth: processed.width,
              imageHeight: processed.height,
              imageChecksum: processed.checksum,
              imageWebpPath: webpRel,
              imageAvifPath: avifRel,
              imageAlt: normalizedAlt,
              ...(input.activateImage !== false
                ? { displayMode: "IMAGE" as const }
                : {}),
            },
          });

          await recordHomepageContentAudit(tx, {
            type: "HOMEPAGE_CONTENT_CHANGED",
            actorUserId,
            metadata: {
              itemId: row.id,
              sectionKey: row.sectionKey,
              action:
                previousPaths.length === 0 ? "upload_image" : "replace_image",
            },
          });

          return { row, previousPaths };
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
    await removeUnreferencedMediaPaths(prisma, commit.previousPaths);
  } catch {
    // Best-effort post-commit cleanup.
  }

  return toHomepageContentItemDto(commit.row);
}

export async function removeHomepageContentImage(
  prisma: PrismaClient,
  input: {
    actorUserId: string;
    itemId: string;
  },
): Promise<HomepageContentItemDto> {
  const actorUserId = requireActor(input.actorUserId);

  const commit = await withHomepageContentItemLock(
    prisma,
    input.itemId,
    async (tx) => {
      const existing = await tx.homepageContentItem.findUnique({
        where: { id: input.itemId },
      });
      if (!existing) {
        throw new HomepageContentDomainError(
          "NOT_FOUND",
          "Homepage content item not found.",
        );
      }

      const previousPaths = collectRowMediaPaths(existing);
      const row = await tx.homepageContentItem.update({
        where: { id: existing.id },
        data: {
          ...emptyImageFields(),
          displayMode: "PLACEHOLDER",
        },
      });

      await recordHomepageContentAudit(tx, {
        type: "HOMEPAGE_CONTENT_CHANGED",
        actorUserId,
        metadata: {
          itemId: row.id,
          sectionKey: row.sectionKey,
          action: "remove_image",
        },
      });

      return { row, previousPaths };
    },
  );

  try {
    await removeUnreferencedMediaPaths(prisma, commit.previousPaths);
  } catch {
    // Best-effort post-commit cleanup.
  }

  return toHomepageContentItemDto(commit.row);
}

export async function reorderTemplatePreviewItems(
  prisma: PrismaClient,
  input: {
    actorUserId: string;
    orderedIds: string[];
  },
): Promise<HomepageContentItemDto[]> {
  const actorUserId = requireActor(input.actorUserId);
  const parsed = parseReorderTemplatePreviewInput({
    orderedIds: input.orderedIds,
  });

  await withHomepageContentSectionLock(
    prisma,
    "TEMPLATE_PREVIEW",
    async (tx) => {
      const existing = await tx.homepageContentItem.findMany({
        where: { sectionKey: "TEMPLATE_PREVIEW" },
        select: { id: true },
      });

      const existingIds = new Set(existing.map((row) => row.id));
      if (parsed.orderedIds.length !== existingIds.size) {
        throw new HomepageContentDomainError(
          "VALIDATION",
          "Reorder payload must include every template preview card once.",
        );
      }
      if (new Set(parsed.orderedIds).size !== parsed.orderedIds.length) {
        throw new HomepageContentDomainError(
          "VALIDATION",
          "Reorder payload contains duplicate card ids.",
        );
      }
      for (const id of parsed.orderedIds) {
        if (!existingIds.has(id)) {
          throw new HomepageContentDomainError(
            "VALIDATION",
            "Unknown template preview card id.",
          );
        }
      }

      for (let index = 0; index < parsed.orderedIds.length; index += 1) {
        await tx.homepageContentItem.update({
          where: { id: parsed.orderedIds[index]! },
          data: { sortOrder: index },
        });
      }

      await recordHomepageContentAudit(tx, {
        type: "HOMEPAGE_CONTENT_CHANGED",
        actorUserId,
        metadata: {
          sectionKey: "TEMPLATE_PREVIEW",
          action: "reorder_template_cards",
          count: parsed.orderedIds.length,
        },
      });
    },
  );

  return listHomepageContent(prisma);
}

export async function deleteTemplatePreviewItem(
  prisma: PrismaClient,
  input: {
    actorUserId: string;
    itemId: string;
  },
): Promise<void> {
  const actorUserId = requireActor(input.actorUserId);

  const deletedPaths = await withHomepageContentItemLock(
    prisma,
    input.itemId,
    async (tx) => {
      const existing = await tx.homepageContentItem.findUnique({
        where: { id: input.itemId },
      });
      if (!existing) {
        throw new HomepageContentDomainError(
          "NOT_FOUND",
          "Homepage content item not found.",
        );
      }
      if (existing.sectionKey !== "TEMPLATE_PREVIEW") {
        throw new HomepageContentDomainError(
          "INVALID_TRANSITION",
          "Core homepage sections cannot be deleted; disable them or switch display mode instead.",
        );
      }

      const paths = collectRowMediaPaths(existing);
      await tx.homepageContentItem.delete({ where: { id: existing.id } });

      await recordHomepageContentAudit(tx, {
        type: "HOMEPAGE_CONTENT_CHANGED",
        actorUserId,
        metadata: {
          itemId: existing.id,
          sectionKey: existing.sectionKey,
          action: "delete_template_card",
        },
      });

      return paths;
    },
  );

  try {
    await removeUnreferencedMediaPaths(prisma, deletedPaths);
  } catch {
    // Best-effort post-commit cleanup.
  }
}

export async function resolveHomepageContentImageFile(
  prisma: PrismaClient,
  input: {
    itemId: string;
    variant: HomepageContentImageVariant;
    allowPrivate: boolean;
  },
): Promise<{
  absolutePath: string;
  contentType: string;
}> {
  if (!input.allowPrivate && input.variant === "original") {
    throw new HomepageContentDomainError(
      "NOT_FOUND",
      "Homepage content image not found.",
    );
  }

  const row = await prisma.homepageContentItem.findUnique({
    where: { id: input.itemId },
  });
  if (!row) {
    throw new HomepageContentDomainError(
      "NOT_FOUND",
      "Homepage content image not found.",
    );
  }

  if (
    !input.allowPrivate &&
    (!row.isEnabled || row.displayMode !== "IMAGE")
  ) {
    throw new HomepageContentDomainError(
      "NOT_FOUND",
      "Homepage content image not found.",
    );
  }

  const relativePath =
    input.variant === "original"
      ? row.imageOriginalPath
      : input.variant === "webp"
        ? row.imageWebpPath
        : row.imageAvifPath;

  const contentType =
    input.variant === "original"
      ? (row.imageOriginalMime ?? "application/octet-stream")
      : input.variant === "webp"
        ? "image/webp"
        : "image/avif";

  if (!relativePath) {
    throw new HomepageContentDomainError(
      "NOT_FOUND",
      "Homepage content image variant not available.",
    );
  }

  return {
    absolutePath: resolveHomepageContentMediaAbsolutePath(relativePath),
    contentType,
  };
}
