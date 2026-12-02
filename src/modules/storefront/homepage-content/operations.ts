import type { PrismaClient } from "@/generated/prisma/client";
import type { SessionClaims } from "@/modules/identity/rbac/authorize";
import { authorizeHomepageAdmin } from "@/modules/storefront/hero/authorize-homepage-admin";
import {
  createTemplatePreviewItem,
  deleteTemplatePreviewItem,
  ensureAndListHomepageContent,
  getHomepageContentItem,
  removeHomepageContentImage,
  reorderTemplatePreviewItems,
  updateHomepageContentItem,
  uploadOrReplaceHomepageContentImage,
} from "@/modules/storefront/homepage-content/content-service";
import type { HomepageContentItemDto } from "@/modules/storefront/homepage-content/dto";

export async function adminListHomepageContent(
  prisma: PrismaClient,
  claims: SessionClaims,
): Promise<HomepageContentItemDto[]> {
  await authorizeHomepageAdmin(prisma, claims);
  return ensureAndListHomepageContent(prisma);
}

export async function adminGetHomepageContentItem(
  prisma: PrismaClient,
  claims: SessionClaims,
  itemId: string,
): Promise<HomepageContentItemDto> {
  await authorizeHomepageAdmin(prisma, claims);
  return getHomepageContentItem(prisma, itemId);
}

export async function adminCreateTemplatePreviewItem(
  prisma: PrismaClient,
  claims: SessionClaims,
  input: {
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
  const { actorUserId } = await authorizeHomepageAdmin(prisma, claims);
  return createTemplatePreviewItem(prisma, {
    ...input,
    actorUserId,
  });
}

export async function adminUpdateHomepageContentItem(
  prisma: PrismaClient,
  claims: SessionClaims,
  input: {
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
  const { actorUserId } = await authorizeHomepageAdmin(prisma, claims);
  return updateHomepageContentItem(prisma, {
    ...input,
    actorUserId,
  });
}

export async function adminUploadOrReplaceHomepageContentImage(
  prisma: PrismaClient,
  claims: SessionClaims,
  input: {
    itemId: string;
    bytes: Buffer;
    imageAlt?: string | null;
    activateImage?: boolean;
  },
): Promise<HomepageContentItemDto> {
  const { actorUserId } = await authorizeHomepageAdmin(prisma, claims);
  return uploadOrReplaceHomepageContentImage(prisma, {
    ...input,
    actorUserId,
  });
}

export async function adminRemoveHomepageContentImage(
  prisma: PrismaClient,
  claims: SessionClaims,
  itemId: string,
): Promise<HomepageContentItemDto> {
  const { actorUserId } = await authorizeHomepageAdmin(prisma, claims);
  return removeHomepageContentImage(prisma, {
    actorUserId,
    itemId,
  });
}

export async function adminReorderTemplatePreviewItems(
  prisma: PrismaClient,
  claims: SessionClaims,
  orderedIds: string[],
): Promise<HomepageContentItemDto[]> {
  const { actorUserId } = await authorizeHomepageAdmin(prisma, claims);
  return reorderTemplatePreviewItems(prisma, {
    actorUserId,
    orderedIds,
  });
}

export async function adminDeleteTemplatePreviewItem(
  prisma: PrismaClient,
  claims: SessionClaims,
  itemId: string,
): Promise<void> {
  const { actorUserId } = await authorizeHomepageAdmin(prisma, claims);
  await deleteTemplatePreviewItem(prisma, {
    actorUserId,
    itemId,
  });
}
