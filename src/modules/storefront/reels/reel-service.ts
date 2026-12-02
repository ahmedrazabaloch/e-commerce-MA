import { createHash } from "node:crypto";
import { rm } from "node:fs/promises";
import path from "node:path";
import type { PrismaClient } from "@/generated/prisma/client";
import { assertMediaDiskSpace } from "@/modules/catalog/media/disk-space";
import {
  assertReadableMediaFile,
  mediaAbsoluteFromRelative,
  removeMediaFileIfExists,
  writeBufferAtomic,
} from "@/modules/catalog/media/storage";
import { REEL_MAX_COUNT } from "@/modules/storefront/reels/constants";
import { createHomepageReelId } from "@/modules/storefront/reels/create-id";
import { detectAllowedReelVideoMime } from "@/modules/storefront/reels/detect";
import {
  toHomepageReelDto,
  toStorefrontReelSlide,
  type HomepageReelDto,
  type HomepageReelRow,
} from "@/modules/storefront/reels/dto";
import { ReelDomainError } from "@/modules/storefront/reels/errors";
import {
  assertSafeHomepageReelId,
  relativeReelOriginalPath,
} from "@/modules/storefront/reels/paths";
import type { ReelSlide } from "@/modules/storefront/home/reels";

function requireActor(actorUserId: string): string {
  const trimmed = actorUserId.trim();
  if (!trimmed) {
    throw new ReelDomainError("ACTOR_REQUIRED", "Actor is required.");
  }
  return trimmed;
}

function asRow(row: HomepageReelRow): HomepageReelRow {
  return row;
}

export async function listHomepageReels(
  prisma: PrismaClient,
): Promise<HomepageReelDto[]> {
  const rows = await prisma.homepageReel.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return rows.map((row) => toHomepageReelDto(asRow(row)));
}

export async function getEnabledStorefrontReels(
  prisma: PrismaClient,
): Promise<ReelSlide[]> {
  const rows = await prisma.homepageReel.findMany({
    where: { isEnabled: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return rows.map((row) => toStorefrontReelSlide(asRow(row)));
}

export async function createHomepageReel(
  prisma: PrismaClient,
  input: {
    actorUserId: string;
    label: string;
    bytes: Buffer;
    legacyKey?: string | null;
  },
): Promise<HomepageReelDto> {
  requireActor(input.actorUserId);
  const label = input.label.trim();
  if (!label) {
    throw new ReelDomainError("VALIDATION", "A reel label is required.");
  }

  const count = await prisma.homepageReel.count();
  if (count >= REEL_MAX_COUNT) {
    throw new ReelDomainError(
      "LIMIT",
      `At most ${REEL_MAX_COUNT} reels are allowed.`,
    );
  }

  await assertMediaDiskSpace(input.bytes.byteLength);
  const mime = await detectAllowedReelVideoMime(input.bytes);
  const checksum = createHash("sha256").update(input.bytes).digest("hex");
  const id = createHomepageReelId();
  const originalPath = relativeReelOriginalPath(id);
  const absolutePath = mediaAbsoluteFromRelative(originalPath);

  let wroteFile = false;
  try {
    await writeBufferAtomic(absolutePath, input.bytes);
    await assertReadableMediaFile(absolutePath);
    wroteFile = true;

    const maxSort = await prisma.homepageReel.aggregate({
      _max: { sortOrder: true },
    });
    const sortOrder = (maxSort._max.sortOrder ?? -1) + 1;

    const row = await prisma.homepageReel.create({
      data: {
        id,
        legacyKey: input.legacyKey?.trim() || null,
        sortOrder,
        label,
        isEnabled: true,
        originalPath,
        originalMime: mime,
        originalBytes: input.bytes.byteLength,
        checksum,
      },
    });

    return toHomepageReelDto(asRow(row));
  } catch (error: unknown) {
    if (wroteFile) {
      await removeMediaFileIfExists(originalPath);
    }
    throw error;
  }
}

export async function deleteHomepageReel(
  prisma: PrismaClient,
  input: { actorUserId: string; reelId: string },
): Promise<void> {
  requireActor(input.actorUserId);
  const reelId = assertSafeHomepageReelId(input.reelId);
  const existing = await prisma.homepageReel.findUnique({
    where: { id: reelId },
  });
  if (!existing) {
    throw new ReelDomainError("NOT_FOUND", "Reel not found.");
  }

  await prisma.homepageReel.delete({ where: { id: reelId } });
  await removeMediaFileIfExists(existing.originalPath);
  // Best-effort remove empty reel directory tree.
  try {
    const absolute = mediaAbsoluteFromRelative(existing.originalPath);
    await rm(path.dirname(path.dirname(absolute)), {
      recursive: true,
      force: true,
    });
  } catch {
    // ignore
  }
}

export async function resolveHomepageReelFile(
  prisma: PrismaClient,
  input: { reelId: string; allowPrivate: boolean },
): Promise<{ absolutePath: string; contentType: string }> {
  const reelId = assertSafeHomepageReelId(input.reelId);
  const row = await prisma.homepageReel.findUnique({ where: { id: reelId } });
  if (!row) {
    throw new ReelDomainError("NOT_FOUND", "Reel not found.");
  }
  if (!input.allowPrivate && !row.isEnabled) {
    throw new ReelDomainError("NOT_FOUND", "Reel not found.");
  }
  return {
    absolutePath: mediaAbsoluteFromRelative(row.originalPath),
    contentType: row.originalMime,
  };
}
