import type { PrismaClient } from "@/generated/prisma/client";
import type { SessionClaims } from "@/modules/identity/rbac/authorize";
import { authorizeHomepageAdmin } from "@/modules/storefront/hero/authorize-homepage-admin";
import type { HomepageReelDto } from "@/modules/storefront/reels/dto";
import {
  createHomepageReel,
  deleteHomepageReel,
  listHomepageReels,
} from "@/modules/storefront/reels/reel-service";

export async function adminListHomepageReels(
  prisma: PrismaClient,
  claims: SessionClaims,
): Promise<HomepageReelDto[]> {
  await authorizeHomepageAdmin(prisma, claims);
  return listHomepageReels(prisma);
}

export async function adminCreateHomepageReel(
  prisma: PrismaClient,
  claims: SessionClaims,
  input: { label: string; bytes: Buffer; legacyKey?: string | null },
): Promise<HomepageReelDto> {
  const { actorUserId } = await authorizeHomepageAdmin(prisma, claims);
  return createHomepageReel(prisma, {
    actorUserId,
    label: input.label,
    bytes: input.bytes,
    legacyKey: input.legacyKey,
  });
}

export async function adminDeleteHomepageReel(
  prisma: PrismaClient,
  claims: SessionClaims,
  reelId: string,
): Promise<void> {
  const { actorUserId } = await authorizeHomepageAdmin(prisma, claims);
  await deleteHomepageReel(prisma, { actorUserId, reelId });
}
