import type {
  NewsletterEmailDeliveryStatus,
  NewsletterSubscriber,
  PrismaClient,
} from "@/generated/prisma/client";
import { consumeRateLimit } from "@/modules/identity/rate-limit";
import { recordNewsletterAudit } from "@/modules/storefront/newsletter/audit";
import {
  NEWSLETTER_EMAIL_RATE_LIMIT,
  NEWSLETTER_EMAIL_RATE_WINDOW_MS,
  NEWSLETTER_INVALID_UNSUBSCRIBE_TOKEN_MESSAGE,
  NEWSLETTER_IP_RATE_LIMIT,
  NEWSLETTER_IP_RATE_WINDOW_MS,
} from "@/modules/storefront/newsletter/constants";
import { sendNewsletterWelcomeEmail } from "@/modules/storefront/newsletter/emails";
import { NewsletterDomainError } from "@/modules/storefront/newsletter/errors";
import {
  burnNewsletterUnsubscribeTokenHash,
  generateNewsletterUnsubscribeToken,
  hashNewsletterUnsubscribeToken,
  newsletterUnsubscribeTokensMatch,
} from "@/modules/storefront/newsletter/tokens";
import { buildNewsletterConsentEvidence } from "@/modules/storefront/newsletter/consent";
import {
  parseSubscribeNewsletterInput,
  parseUnsubscribeTokenInput,
  type SubscribeNewsletterInput,
} from "@/modules/storefront/newsletter/validation";

export type SubscribeNewsletterServiceResult = {
  id: string;
  /** Server-side only — never expose on public client responses. */
  outcome: "CREATED" | "ALREADY_ACTIVE" | "REACTIVATED";
  confirmationEmailStatus: NewsletterEmailDeliveryStatus;
};

async function applySubscribeRateLimits(
  prisma: PrismaClient,
  input: SubscribeNewsletterInput,
): Promise<void> {
  await consumeRateLimit(prisma, {
    bucketKey: `newsletter-sub:email:${input.email}`,
    limit: NEWSLETTER_EMAIL_RATE_LIMIT,
    windowMs: NEWSLETTER_EMAIL_RATE_WINDOW_MS,
  });

  if (input.clientIp) {
    await consumeRateLimit(prisma, {
      bucketKey: `newsletter-sub:ip:${input.clientIp}`,
      limit: NEWSLETTER_IP_RATE_LIMIT,
      windowMs: NEWSLETTER_IP_RATE_WINDOW_MS,
    });
  }
}

async function persistConfirmationDelivery(
  prisma: PrismaClient,
  subscriberId: string,
  result: {
    status: NewsletterEmailDeliveryStatus;
    errorCode?: string | null;
  },
): Promise<void> {
  await prisma.newsletterSubscriber.update({
    where: { id: subscriberId },
    data: {
      confirmationEmailStatus: result.status,
      confirmationEmailErrorCode: result.errorCode ?? null,
    },
  });
}

async function sendWelcomeAndPersist(
  prisma: PrismaClient,
  row: NewsletterSubscriber,
  rawToken: string,
  options?: {
    envSource?: NodeJS.ProcessEnv | Record<string, string | undefined>;
    skipEmails?: boolean;
  },
): Promise<NewsletterEmailDeliveryStatus> {
  if (options?.skipEmails) {
    return row.confirmationEmailStatus;
  }

  const emailResult = await sendNewsletterWelcomeEmail(
    { email: row.email, unsubscribeToken: rawToken },
    options?.envSource ?? process.env,
  );

  await persistConfirmationDelivery(prisma, row.id, {
    status: emailResult.status,
    errorCode: emailResult.status === "SENT" ? null : emailResult.errorCode,
  });

  return emailResult.status;
}

/**
 * Creates or reactivates a newsletter subscriber, then attempts welcome email.
 * Rate limits apply before existence lookup (including already-active addresses).
 * SMTP failures never delete or roll back the persisted subscription.
 */
export async function subscribeNewsletter(
  prisma: PrismaClient,
  rawInput: unknown,
  options?: {
    envSource?: NodeJS.ProcessEnv | Record<string, string | undefined>;
    skipEmails?: boolean;
  },
): Promise<SubscribeNewsletterServiceResult> {
  const input = parseSubscribeNewsletterInput(rawInput);

  // Rate-limit first so already-active addresses cannot bypass abuse controls.
  await applySubscribeRateLimits(prisma, input);

  const existing = await prisma.newsletterSubscriber.findUnique({
    where: { email: input.email },
  });

  if (existing?.status === "ACTIVE") {
    return {
      id: existing.id,
      outcome: "ALREADY_ACTIVE",
      confirmationEmailStatus: existing.confirmationEmailStatus,
    };
  }

  if (existing?.status === "UNSUBSCRIBED") {
    const rawToken = generateNewsletterUnsubscribeToken();
    const tokenHash = hashNewsletterUnsubscribeToken(rawToken);
    const now = new Date();
    const consent = buildNewsletterConsentEvidence({
      consentedAt: now,
      method: input.consentMethod,
    });

    const reactivated = await prisma.$transaction(async (tx) => {
      const row = await tx.newsletterSubscriber.update({
        where: { id: existing.id },
        data: {
          status: "ACTIVE",
          source: input.source,
          subscribedAt: now,
          unsubscribedAt: null,
          reactivatedAt: now,
          confirmationEmailStatus: "PENDING",
          confirmationEmailErrorCode: null,
          unsubscribeTokenHash: tokenHash,
          unsubscribeTokenCreatedAt: now,
          consentAcceptedAt: consent.consentAcceptedAt,
          consentVersion: consent.consentVersion,
          consentTextSnapshot: consent.consentTextSnapshot,
          privacyPolicyVersion: consent.privacyPolicyVersion,
          consentMethod: consent.consentMethod,
        },
      });

      await recordNewsletterAudit(tx, {
        type: "NEWSLETTER_SUBSCRIBER_REACTIVATED",
        metadata: {
          subscriberId: row.id,
          status: row.status,
          source: row.source,
          consentVersion: consent.consentVersion,
          privacyPolicyVersion: consent.privacyPolicyVersion,
          consentMethod: consent.consentMethod,
        },
      });

      return row;
    });

    const confirmationEmailStatus = await sendWelcomeAndPersist(
      prisma,
      reactivated,
      rawToken,
      options,
    );

    return {
      id: reactivated.id,
      outcome: "REACTIVATED",
      confirmationEmailStatus,
    };
  }

  const rawToken = generateNewsletterUnsubscribeToken();
  const tokenHash = hashNewsletterUnsubscribeToken(rawToken);
  const consent = buildNewsletterConsentEvidence({
    method: input.consentMethod,
  });

  let created: NewsletterSubscriber;
  try {
    created = await prisma.$transaction(async (tx) => {
      const row = await tx.newsletterSubscriber.create({
        data: {
          email: input.email,
          status: "ACTIVE",
          source: input.source,
          confirmationEmailStatus: "PENDING",
          unsubscribeTokenHash: tokenHash,
          consentAcceptedAt: consent.consentAcceptedAt,
          consentVersion: consent.consentVersion,
          consentTextSnapshot: consent.consentTextSnapshot,
          privacyPolicyVersion: consent.privacyPolicyVersion,
          consentMethod: consent.consentMethod,
        },
      });

      await recordNewsletterAudit(tx, {
        type: "NEWSLETTER_SUBSCRIBER_CREATED",
        metadata: {
          subscriberId: row.id,
          status: row.status,
          source: row.source,
          consentVersion: consent.consentVersion,
          privacyPolicyVersion: consent.privacyPolicyVersion,
          consentMethod: consent.consentMethod,
        },
      });

      return row;
    });
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: string }).code === "P2002"
    ) {
      const raced = await prisma.newsletterSubscriber.findUnique({
        where: { email: input.email },
      });
      if (raced?.status === "ACTIVE") {
        return {
          id: raced.id,
          outcome: "ALREADY_ACTIVE",
          confirmationEmailStatus: raced.confirmationEmailStatus,
        };
      }
    }
    throw error;
  }

  const confirmationEmailStatus = await sendWelcomeAndPersist(
    prisma,
    created,
    rawToken,
    options,
  );

  return {
    id: created.id,
    outcome: "CREATED",
    confirmationEmailStatus,
  };
}

export type PublicUnsubscribeLookup =
  | { kind: "ACTIVE"; maskedEmail: string }
  | { kind: "ALREADY_UNSUBSCRIBED"; maskedEmail: string };

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) {
    return "***";
  }
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

/**
 * Resolves a raw unsubscribe token to a safe UI state.
 * Does not mutate subscription status (GET must not unsubscribe).
 */
export async function lookupNewsletterUnsubscribeToken(
  prisma: PrismaClient,
  rawInput: unknown,
): Promise<PublicUnsubscribeLookup> {
  const { token } = parseUnsubscribeTokenInput(rawInput);
  const tokenHash = hashNewsletterUnsubscribeToken(token);

  const row = await prisma.newsletterSubscriber.findUnique({
    where: { unsubscribeTokenHash: tokenHash },
  });

  if (
    !row ||
    !newsletterUnsubscribeTokensMatch(token, row.unsubscribeTokenHash)
  ) {
    throw new NewsletterDomainError(
      "INVALID_TOKEN",
      NEWSLETTER_INVALID_UNSUBSCRIBE_TOKEN_MESSAGE,
    );
  }

  const maskedEmail = maskEmail(row.email);
  if (row.status === "UNSUBSCRIBED") {
    return { kind: "ALREADY_UNSUBSCRIBED", maskedEmail };
  }
  return { kind: "ACTIVE", maskedEmail };
}

async function invalidateUnsubscribeToken(
  prisma: PrismaClient,
  subscriberId: string,
): Promise<void> {
  const burnedHash = burnNewsletterUnsubscribeTokenHash();
  await prisma.newsletterSubscriber.update({
    where: { id: subscriberId },
    data: {
      unsubscribeTokenHash: burnedHash,
      unsubscribeTokenCreatedAt: new Date(),
    },
  });
}

/**
 * Confirms public unsubscribe after an explicit user action (not a GET).
 * On success (or legacy already-unsubscribed with a still-matching token),
 * the prior token hash is rotated so the emailed link cannot be reused.
 */
export async function confirmNewsletterUnsubscribe(
  prisma: PrismaClient,
  rawInput: unknown,
): Promise<{ alreadyUnsubscribed: boolean; id: string }> {
  const { token } = parseUnsubscribeTokenInput(rawInput);
  const tokenHash = hashNewsletterUnsubscribeToken(token);

  const row = await prisma.newsletterSubscriber.findUnique({
    where: { unsubscribeTokenHash: tokenHash },
  });

  if (
    !row ||
    !newsletterUnsubscribeTokensMatch(token, row.unsubscribeTokenHash)
  ) {
    throw new NewsletterDomainError(
      "INVALID_TOKEN",
      NEWSLETTER_INVALID_UNSUBSCRIBE_TOKEN_MESSAGE,
    );
  }

  if (row.status === "UNSUBSCRIBED") {
    await invalidateUnsubscribeToken(prisma, row.id);
    return { alreadyUnsubscribed: true, id: row.id };
  }

  const now = new Date();
  const burnedHash = burnNewsletterUnsubscribeTokenHash();

  await prisma.$transaction(async (tx) => {
    await tx.newsletterSubscriber.update({
      where: { id: row.id },
      data: {
        status: "UNSUBSCRIBED",
        unsubscribedAt: now,
        unsubscribeTokenHash: burnedHash,
        unsubscribeTokenCreatedAt: now,
      },
    });

    await recordNewsletterAudit(tx, {
      type: "NEWSLETTER_SUBSCRIBER_UNSUBSCRIBED",
      metadata: {
        subscriberId: row.id,
        status: "UNSUBSCRIBED",
        channel: "PUBLIC_TOKEN",
      },
    });
  });

  return { alreadyUnsubscribed: false, id: row.id };
}
