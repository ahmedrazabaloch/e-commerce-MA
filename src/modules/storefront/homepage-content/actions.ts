"use server";

import { revalidatePath } from "next/cache";
import { getPrismaClient } from "@/lib/db";
import { sessionClaimsFromAuthSession } from "@/modules/catalog/admin/session-claims";
import { auth } from "@/modules/identity/auth";
import { AuthorizationError } from "@/modules/identity/rbac/authorize";
import { consumeRateLimit } from "@/modules/identity/rate-limit";
import { invalidateStorefrontHomepageContentCache } from "@/modules/storefront/cache";
import { authorizeHomepageAdmin } from "@/modules/storefront/hero/authorize-homepage-admin";
import { HOMEPAGE_CONTENT_IMAGE_MAX_BYTES } from "@/modules/storefront/homepage-content/constants";
import type { HomepageContentItemDto } from "@/modules/storefront/homepage-content/dto";
import { HomepageContentDomainError } from "@/modules/storefront/homepage-content/errors";
import {
  adminCreateTemplatePreviewItem,
  adminDeleteTemplatePreviewItem,
  adminListHomepageContent,
  adminRemoveHomepageContentImage,
  adminReorderTemplatePreviewItems,
  adminUpdateHomepageContentItem,
  adminUploadOrReplaceHomepageContentImage,
} from "@/modules/storefront/homepage-content/operations";
import {
  homepageContentAdminOk,
  mapHomepageContentAdminError,
  type HomepageContentAdminResult,
} from "@/modules/storefront/homepage-content/result";

async function withHomepageContentAdminSession<T>(
  run: (
    prisma: ReturnType<typeof getPrismaClient>,
    claims: ReturnType<typeof sessionClaimsFromAuthSession>,
  ) => Promise<T>,
  options?: { mutate?: boolean },
): Promise<HomepageContentAdminResult<T>> {
  try {
    const prisma = getPrismaClient();
    const session = await auth();
    const claims = sessionClaimsFromAuthSession(session);
    if (!claims.sub) {
      throw new AuthorizationError("Authentication required.");
    }
    const { actorUserId } = await authorizeHomepageAdmin(prisma, claims);
    if (options?.mutate) {
      await consumeRateLimit(prisma, {
        bucketKey: `admin-homepage-content-mut:${actorUserId}`,
        limit: 60,
        windowMs: 60_000,
      });
    }
    const data = await run(prisma, claims);
    if (options?.mutate) {
      invalidateStorefrontHomepageContentCache();
      try {
        revalidatePath("/");
        revalidatePath("/admin/homepage/content");
      } catch {
        // No Next request store in unit test environments.
      }
    }
    return homepageContentAdminOk(data);
  } catch (error: unknown) {
    return mapHomepageContentAdminError(error);
  }
}

async function readSingleContentImageFile(formData: FormData): Promise<Buffer> {
  const file = formData.get("file");
  if (!(file instanceof File)) {
    throw new HomepageContentDomainError(
      "VALIDATION",
      "An image file is required.",
    );
  }
  if (file.size <= 0 || file.size > HOMEPAGE_CONTENT_IMAGE_MAX_BYTES) {
    throw new HomepageContentDomainError(
      "VALIDATION",
      "Image exceeds the 12 MB size limit.",
    );
  }
  return Buffer.from(await file.arrayBuffer());
}

export async function listHomepageContentAdminAction(): Promise<
  HomepageContentAdminResult<HomepageContentItemDto[]>
> {
  return withHomepageContentAdminSession((prisma, claims) =>
    adminListHomepageContent(prisma, claims),
  );
}

export async function createTemplatePreviewItemAdminAction(input: {
  title: string;
  eyebrow?: string | null;
  description?: string | null;
  supportingText?: string | null;
  tone?: "IVORY" | "CHAMPAGNE" | "ESPRESSO";
  isEnabled?: boolean;
  imageAlt?: string | null;
  imageObjectPosition?: string;
}): Promise<HomepageContentAdminResult<HomepageContentItemDto>> {
  return withHomepageContentAdminSession(
    (prisma, claims) => adminCreateTemplatePreviewItem(prisma, claims, input),
    { mutate: true },
  );
}

export async function updateHomepageContentItemAdminAction(input: {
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
}): Promise<HomepageContentAdminResult<HomepageContentItemDto>> {
  return withHomepageContentAdminSession(
    (prisma, claims) => adminUpdateHomepageContentItem(prisma, claims, input),
    { mutate: true },
  );
}

export async function uploadHomepageContentImageAdminAction(
  formData: FormData,
): Promise<HomepageContentAdminResult<HomepageContentItemDto>> {
  return withHomepageContentAdminSession(
    async (prisma, claims) => {
      const itemId = formData.get("itemId");
      if (typeof itemId !== "string" || !itemId.trim()) {
        throw new HomepageContentDomainError(
          "VALIDATION",
          "Homepage content item id is required.",
        );
      }
      const rawAlt = formData.get("imageAlt");
      const imageAlt = typeof rawAlt === "string" ? rawAlt : undefined;
      const rawActivate = formData.get("activateImage");
      const activateImage = rawActivate !== "false";
      const bytes = await readSingleContentImageFile(formData);

      return adminUploadOrReplaceHomepageContentImage(prisma, claims, {
        itemId: itemId.trim(),
        bytes,
        imageAlt,
        activateImage,
      });
    },
    { mutate: true },
  );
}

export async function removeHomepageContentImageAdminAction(
  itemId: string,
): Promise<HomepageContentAdminResult<HomepageContentItemDto>> {
  return withHomepageContentAdminSession(
    (prisma, claims) => adminRemoveHomepageContentImage(prisma, claims, itemId),
    { mutate: true },
  );
}

export async function reorderTemplatePreviewItemsAdminAction(
  orderedIds: string[],
): Promise<HomepageContentAdminResult<HomepageContentItemDto[]>> {
  return withHomepageContentAdminSession(
    (prisma, claims) =>
      adminReorderTemplatePreviewItems(prisma, claims, orderedIds),
    { mutate: true },
  );
}

export async function deleteTemplatePreviewItemAdminAction(
  itemId: string,
): Promise<HomepageContentAdminResult<{ deleted: true }>> {
  return withHomepageContentAdminSession(
    async (prisma, claims) => {
      await adminDeleteTemplatePreviewItem(prisma, claims, itemId);
      return { deleted: true as const };
    },
    { mutate: true },
  );
}
