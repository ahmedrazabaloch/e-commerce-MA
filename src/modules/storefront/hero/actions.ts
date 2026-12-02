"use server";

import { getPrismaClient } from "@/lib/db";
import { sessionClaimsFromAuthSession } from "@/modules/catalog/admin/session-claims";
import { auth } from "@/modules/identity/auth";
import { AuthorizationError } from "@/modules/identity/rbac/authorize";
import { consumeRateLimit } from "@/modules/identity/rate-limit";
import { invalidateStorefrontHeroCache } from "@/modules/storefront/cache";
import { authorizeHomepageAdmin } from "@/modules/storefront/hero/authorize-homepage-admin";
import {
  HERO_IMAGE_MAX_BYTES,
  type HeroImageSlot,
} from "@/modules/storefront/hero/constants";
import type { HomepageHeroSlideDto } from "@/modules/storefront/hero/dto";
import { HeroDomainError } from "@/modules/storefront/hero/errors";
import {
  adminCreateHomepageHeroSlide,
  adminDeleteHomepageHeroSlide,
  adminListHomepageHeroSlides,
  adminPublishHomepageHeroSlide,
  adminReorderHomepageHeroSlides,
  adminUnpublishHomepageHeroSlide,
  adminUpdateHomepageHeroSlideMeta,
  adminUploadOrReplaceHomepageHeroSlot,
} from "@/modules/storefront/hero/operations";
import {
  homepageAdminOk,
  mapHomepageAdminError,
  type HomepageAdminResult,
} from "@/modules/storefront/hero/result";
import { parseHeroImageSlot } from "@/modules/storefront/hero/serve";

async function withHomepageAdminSession<T>(
  run: (
    prisma: ReturnType<typeof getPrismaClient>,
    claims: ReturnType<typeof sessionClaimsFromAuthSession>,
  ) => Promise<T>,
  options?: { mutate?: boolean },
): Promise<HomepageAdminResult<T>> {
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
        bucketKey: `admin-homepage-mut:${actorUserId}`,
        limit: 60,
        windowMs: 60_000,
      });
    }
    const data = await run(prisma, claims);
    if (options?.mutate) {
      invalidateStorefrontHeroCache();
    }
    return homepageAdminOk(data);
  } catch (error: unknown) {
    return mapHomepageAdminError(error);
  }
}

async function readSingleHeroImageFile(formData: FormData): Promise<Buffer> {
  const file = formData.get("file");
  if (!(file instanceof File)) {
    throw new HeroDomainError("VALIDATION", "An image file is required.");
  }
  if (file.size <= 0 || file.size > HERO_IMAGE_MAX_BYTES) {
    throw new HeroDomainError(
      "VALIDATION",
      "Image exceeds the 12 MB hero size limit.",
    );
  }
  return Buffer.from(await file.arrayBuffer());
}

export async function listHomepageHeroSlidesAdminAction(): Promise<
  HomepageAdminResult<HomepageHeroSlideDto[]>
> {
  return withHomepageAdminSession((prisma, claims) =>
    adminListHomepageHeroSlides(prisma, claims),
  );
}

export async function createHomepageHeroSlideAdminAction(input: {
  alt?: string | null;
  desktopObjectPosition?: string;
  mobileObjectPosition?: string;
}): Promise<HomepageAdminResult<HomepageHeroSlideDto>> {
  return withHomepageAdminSession(
    (prisma, claims) =>
      adminCreateHomepageHeroSlide(prisma, claims, {
        alt: input.alt,
        desktopObjectPosition: input.desktopObjectPosition,
        mobileObjectPosition: input.mobileObjectPosition,
      }),
    { mutate: true },
  );
}

export async function updateHomepageHeroSlideMetaAdminAction(input: {
  slideId: string;
  alt?: string | null;
  desktopObjectPosition?: string;
  mobileObjectPosition?: string;
  isEnabled?: boolean;
}): Promise<HomepageAdminResult<HomepageHeroSlideDto>> {
  return withHomepageAdminSession(
    (prisma, claims) => adminUpdateHomepageHeroSlideMeta(prisma, claims, input),
    { mutate: true },
  );
}

export async function reorderHomepageHeroSlidesAdminAction(
  orderedSlideIds: string[],
): Promise<HomepageAdminResult<HomepageHeroSlideDto[]>> {
  return withHomepageAdminSession(
    (prisma, claims) =>
      adminReorderHomepageHeroSlides(prisma, claims, orderedSlideIds),
    { mutate: true },
  );
}

/** One image per request — do not batch large uploads. */
export async function uploadHomepageHeroSlotAdminAction(
  slideId: string,
  slotRaw: string,
  formData: FormData,
): Promise<HomepageAdminResult<HomepageHeroSlideDto>> {
  return withHomepageAdminSession(
    async (prisma, claims) => {
      const slot = parseHeroImageSlot(slotRaw);
      if (!slot) {
        throw new HeroDomainError("VALIDATION", "Invalid hero image slot.");
      }
      const bytes = await readSingleHeroImageFile(formData);
      return adminUploadOrReplaceHomepageHeroSlot(prisma, claims, {
        slideId,
        slot: slot as HeroImageSlot,
        bytes,
      });
    },
    { mutate: true },
  );
}

export async function publishHomepageHeroSlideAdminAction(
  slideId: string,
): Promise<HomepageAdminResult<HomepageHeroSlideDto>> {
  return withHomepageAdminSession(
    (prisma, claims) => adminPublishHomepageHeroSlide(prisma, claims, slideId),
    { mutate: true },
  );
}

export async function unpublishHomepageHeroSlideAdminAction(
  slideId: string,
): Promise<HomepageAdminResult<HomepageHeroSlideDto>> {
  return withHomepageAdminSession(
    (prisma, claims) =>
      adminUnpublishHomepageHeroSlide(prisma, claims, slideId),
    { mutate: true },
  );
}

export async function deleteHomepageHeroSlideAdminAction(
  slideId: string,
): Promise<HomepageAdminResult<{ removed: true }>> {
  return withHomepageAdminSession(
    async (prisma, claims) => {
      await adminDeleteHomepageHeroSlide(prisma, claims, slideId);
      return { removed: true as const };
    },
    { mutate: true },
  );
}
