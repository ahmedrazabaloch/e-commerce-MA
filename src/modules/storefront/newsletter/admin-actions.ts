"use server";

import { getPrismaClient } from "@/lib/db";
import { sessionClaimsFromAuthSession } from "@/modules/catalog/admin/session-claims";
import { auth } from "@/modules/identity/auth";
import { consumeRateLimit } from "@/modules/identity/rate-limit";
import {
  NEWSLETTER_ADMIN_MUTATION_RATE_LIMIT,
  NEWSLETTER_ADMIN_MUTATION_RATE_WINDOW_MS,
} from "@/modules/storefront/newsletter/constants";
import {
  mapNewsletterAdminMutationError,
  newsletterAdminMutationOk,
  type NewsletterAdminMutationResult,
} from "@/modules/storefront/newsletter/admin-result";
import {
  adminReactivateNewsletterSubscriber,
  adminUnsubscribeNewsletterSubscriber,
} from "@/modules/storefront/newsletter/admin-service";

async function withAdminRateLimit(
  actorUserId: string,
  run: () => Promise<NewsletterAdminMutationResult>,
): Promise<NewsletterAdminMutationResult> {
  const prisma = getPrismaClient();
  await consumeRateLimit(prisma, {
    bucketKey: `newsletter-admin:${actorUserId}`,
    limit: NEWSLETTER_ADMIN_MUTATION_RATE_LIMIT,
    windowMs: NEWSLETTER_ADMIN_MUTATION_RATE_WINDOW_MS,
  });
  return run();
}

export async function unsubscribeNewsletterSubscriberAdminAction(input: {
  subscriberId: string;
}): Promise<NewsletterAdminMutationResult> {
  try {
    const session = await auth();
    const claims = sessionClaimsFromAuthSession(session);
    if (!claims.sub) {
      return {
        ok: false,
        error: "You are not authorized to manage newsletter subscribers.",
        code: "UNAUTHORIZED",
      };
    }

    return await withAdminRateLimit(claims.sub, async () => {
      const prisma = getPrismaClient();
      const subscriber = await adminUnsubscribeNewsletterSubscriber(
        prisma,
        claims,
        input.subscriberId,
      );
      return newsletterAdminMutationOk(subscriber);
    });
  } catch (error: unknown) {
    return mapNewsletterAdminMutationError(error);
  }
}

export async function reactivateNewsletterSubscriberAdminAction(input: {
  subscriberId: string;
}): Promise<NewsletterAdminMutationResult> {
  try {
    const session = await auth();
    const claims = sessionClaimsFromAuthSession(session);
    if (!claims.sub) {
      return {
        ok: false,
        error: "You are not authorized to manage newsletter subscribers.",
        code: "UNAUTHORIZED",
      };
    }

    return await withAdminRateLimit(claims.sub, async () => {
      const prisma = getPrismaClient();
      const subscriber = await adminReactivateNewsletterSubscriber(
        prisma,
        claims,
        input.subscriberId,
      );
      return newsletterAdminMutationOk(subscriber);
    });
  } catch (error: unknown) {
    return mapNewsletterAdminMutationError(error);
  }
}
