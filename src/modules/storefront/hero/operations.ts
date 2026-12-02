import type { PrismaClient } from "@/generated/prisma/client";
import type { SessionClaims } from "@/modules/identity/rbac/authorize";
import { authorizeHomepageAdmin } from "@/modules/storefront/hero/authorize-homepage-admin";
import type { HeroImageSlot } from "@/modules/storefront/hero/constants";
import type { HomepageHeroSlideDto } from "@/modules/storefront/hero/dto";
import {
  createHomepageHeroSlide,
  deleteHomepageHeroSlide,
  listHomepageHeroSlides,
  publishHomepageHeroSlide,
  reorderHomepageHeroSlides,
  unpublishHomepageHeroSlide,
  updateHomepageHeroSlideMeta,
  uploadOrReplaceHeroSlot,
} from "@/modules/storefront/hero/slide-service";

export async function adminListHomepageHeroSlides(
  prisma: PrismaClient,
  claims: SessionClaims,
): Promise<HomepageHeroSlideDto[]> {
  await authorizeHomepageAdmin(prisma, claims);
  return listHomepageHeroSlides(prisma);
}

export async function adminCreateHomepageHeroSlide(
  prisma: PrismaClient,
  claims: SessionClaims,
  input: {
    alt?: string | null;
    desktopObjectPosition?: string;
    mobileObjectPosition?: string;
  },
): Promise<HomepageHeroSlideDto> {
  const { actorUserId } = await authorizeHomepageAdmin(prisma, claims);
  return createHomepageHeroSlide(prisma, {
    actorUserId,
    alt: input.alt,
    desktopObjectPosition: input.desktopObjectPosition,
    mobileObjectPosition: input.mobileObjectPosition,
  });
}

export async function adminUpdateHomepageHeroSlideMeta(
  prisma: PrismaClient,
  claims: SessionClaims,
  input: {
    slideId: string;
    alt?: string | null;
    desktopObjectPosition?: string;
    mobileObjectPosition?: string;
    isEnabled?: boolean;
  },
): Promise<HomepageHeroSlideDto> {
  const { actorUserId } = await authorizeHomepageAdmin(prisma, claims);
  return updateHomepageHeroSlideMeta(prisma, {
    slideId: input.slideId,
    actorUserId,
    alt: input.alt,
    desktopObjectPosition: input.desktopObjectPosition,
    mobileObjectPosition: input.mobileObjectPosition,
    isEnabled: input.isEnabled,
  });
}

export async function adminReorderHomepageHeroSlides(
  prisma: PrismaClient,
  claims: SessionClaims,
  orderedSlideIds: string[],
): Promise<HomepageHeroSlideDto[]> {
  const { actorUserId } = await authorizeHomepageAdmin(prisma, claims);
  return reorderHomepageHeroSlides(prisma, {
    actorUserId,
    orderedSlideIds,
  });
}

export async function adminUploadOrReplaceHomepageHeroSlot(
  prisma: PrismaClient,
  claims: SessionClaims,
  input: { slideId: string; slot: HeroImageSlot; bytes: Buffer },
): Promise<HomepageHeroSlideDto> {
  const { actorUserId } = await authorizeHomepageAdmin(prisma, claims);
  return uploadOrReplaceHeroSlot(prisma, {
    slideId: input.slideId,
    slot: input.slot,
    actorUserId,
    bytes: input.bytes,
  });
}

export async function adminPublishHomepageHeroSlide(
  prisma: PrismaClient,
  claims: SessionClaims,
  slideId: string,
): Promise<HomepageHeroSlideDto> {
  const { actorUserId } = await authorizeHomepageAdmin(prisma, claims);
  return publishHomepageHeroSlide(prisma, { slideId, actorUserId });
}

export async function adminUnpublishHomepageHeroSlide(
  prisma: PrismaClient,
  claims: SessionClaims,
  slideId: string,
): Promise<HomepageHeroSlideDto> {
  const { actorUserId } = await authorizeHomepageAdmin(prisma, claims);
  return unpublishHomepageHeroSlide(prisma, { slideId, actorUserId });
}

export async function adminDeleteHomepageHeroSlide(
  prisma: PrismaClient,
  claims: SessionClaims,
  slideId: string,
): Promise<void> {
  const { actorUserId } = await authorizeHomepageAdmin(prisma, claims);
  await deleteHomepageHeroSlide(prisma, { slideId, actorUserId });
}
