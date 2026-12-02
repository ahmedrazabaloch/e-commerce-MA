"use server";

import { getPrismaClient } from "@/lib/db";
import { sessionClaimsFromAuthSession } from "@/modules/catalog/admin/session-claims";
import { auth } from "@/modules/identity/auth";
import { AuthorizationError } from "@/modules/identity/rbac/authorize";
import { consumeRateLimit } from "@/modules/identity/rate-limit";
import { invalidateStorefrontReelsCache } from "@/modules/storefront/cache";
import { authorizeHomepageAdmin } from "@/modules/storefront/hero/authorize-homepage-admin";
import { REEL_VIDEO_MAX_BYTES } from "@/modules/storefront/reels/constants";
import type { HomepageReelDto } from "@/modules/storefront/reels/dto";
import { ReelDomainError } from "@/modules/storefront/reels/errors";
import {
  adminCreateHomepageReel,
  adminDeleteHomepageReel,
  adminListHomepageReels,
} from "@/modules/storefront/reels/operations";
import {
  homepageReelAdminOk,
  mapHomepageReelAdminError,
  type HomepageReelAdminResult,
} from "@/modules/storefront/reels/result";

async function withHomepageReelAdminSession<T>(
  run: (
    prisma: ReturnType<typeof getPrismaClient>,
    claims: ReturnType<typeof sessionClaimsFromAuthSession>,
  ) => Promise<T>,
  options?: { mutate?: boolean },
): Promise<HomepageReelAdminResult<T>> {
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
        bucketKey: `admin-homepage-reels-mut:${actorUserId}`,
        limit: 40,
        windowMs: 60_000,
      });
    }
    const data = await run(prisma, claims);
    if (options?.mutate) {
      invalidateStorefrontReelsCache();
    }
    return homepageReelAdminOk(data);
  } catch (error: unknown) {
    return mapHomepageReelAdminError(error);
  }
}

async function readSingleReelVideoFile(formData: FormData): Promise<Buffer> {
  const file = formData.get("file");
  if (!(file instanceof File)) {
    throw new ReelDomainError("VALIDATION", "A video file is required.");
  }
  if (file.size <= 0 || file.size > REEL_VIDEO_MAX_BYTES) {
    throw new ReelDomainError(
      "VALIDATION",
      "Video exceeds the 40 MB reel size limit.",
    );
  }
  return Buffer.from(await file.arrayBuffer());
}

export async function listHomepageReelsAdminAction(): Promise<
  HomepageReelAdminResult<HomepageReelDto[]>
> {
  return withHomepageReelAdminSession((prisma, claims) =>
    adminListHomepageReels(prisma, claims),
  );
}

/** One MP4 per request — successful upload is immediately public. */
export async function createHomepageReelAdminAction(
  formData: FormData,
): Promise<HomepageReelAdminResult<HomepageReelDto>> {
  return withHomepageReelAdminSession(
    async (prisma, claims) => {
      const labelRaw = formData.get("label");
      const label =
        typeof labelRaw === "string" && labelRaw.trim()
          ? labelRaw.trim()
          : "Reel clip";
      const bytes = await readSingleReelVideoFile(formData);
      return adminCreateHomepageReel(prisma, claims, { label, bytes });
    },
    { mutate: true },
  );
}

export async function deleteHomepageReelAdminAction(
  reelId: string,
): Promise<HomepageReelAdminResult<{ removed: true }>> {
  return withHomepageReelAdminSession(
    async (prisma, claims) => {
      await adminDeleteHomepageReel(prisma, claims, reelId);
      return { removed: true as const };
    },
    { mutate: true },
  );
}
