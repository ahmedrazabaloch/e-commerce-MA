import type {
  NewsletterSubscriber,
  NewsletterSubscriptionStatus,
  PrismaClient,
} from "@/generated/prisma/client";
import type { SessionClaims } from "@/modules/identity/rbac/authorize";
import { recordNewsletterAudit } from "@/modules/storefront/newsletter/audit";
import { authorizeNewsletterAdmin } from "@/modules/storefront/newsletter/authorize-newsletter-admin";
import { csvEscapeField } from "@/modules/storefront/newsletter/csv";
import {
  toNewsletterSubscriberAdminDto,
  type NewsletterSubscriberAdminDto,
} from "@/modules/storefront/newsletter/dto";
import { sendNewsletterWelcomeEmail } from "@/modules/storefront/newsletter/emails";
import { NewsletterDomainError } from "@/modules/storefront/newsletter/errors";
import {
  burnNewsletterUnsubscribeTokenHash,
  generateNewsletterUnsubscribeToken,
  hashNewsletterUnsubscribeToken,
} from "@/modules/storefront/newsletter/tokens";

export type NewsletterStatusFilter = NewsletterSubscriptionStatus | "ALL";

function assertActor(actorUserId: string | undefined): string {
  if (!actorUserId) {
    throw new NewsletterDomainError(
      "ACTOR_REQUIRED",
      "A verified staff actor is required.",
    );
  }
  return actorUserId;
}

export async function adminListNewsletterSubscribers(
  prisma: PrismaClient,
  claims: SessionClaims,
  options: {
    status?: NewsletterStatusFilter;
    take: number;
    skip: number;
  },
): Promise<NewsletterSubscriberAdminDto[]> {
  await authorizeNewsletterAdmin(prisma, claims);

  const where =
    options.status && options.status !== "ALL"
      ? { status: options.status }
      : {};

  const rows = await prisma.newsletterSubscriber.findMany({
    where,
    orderBy: { subscribedAt: "desc" },
    take: options.take,
    skip: options.skip,
  });

  return rows.map(toNewsletterSubscriberAdminDto);
}

export async function adminGetNewsletterSubscriber(
  prisma: PrismaClient,
  claims: SessionClaims,
  subscriberId: string,
): Promise<NewsletterSubscriberAdminDto> {
  await authorizeNewsletterAdmin(prisma, claims);
  const id = subscriberId.trim();
  if (!id) {
    throw new NewsletterDomainError("VALIDATION", "Subscriber id is required.");
  }

  const row = await prisma.newsletterSubscriber.findUnique({ where: { id } });
  if (!row) {
    throw new NewsletterDomainError("NOT_FOUND", "Subscriber not found.");
  }
  return toNewsletterSubscriberAdminDto(row);
}

export async function adminUnsubscribeNewsletterSubscriber(
  prisma: PrismaClient,
  claims: SessionClaims,
  subscriberId: string,
): Promise<NewsletterSubscriberAdminDto> {
  const { actorUserId } = await authorizeNewsletterAdmin(prisma, claims);
  const actor = assertActor(actorUserId);
  const id = subscriberId.trim();
  if (!id) {
    throw new NewsletterDomainError("VALIDATION", "Subscriber id is required.");
  }

  const existing = await prisma.newsletterSubscriber.findUnique({
    where: { id },
  });
  if (!existing) {
    throw new NewsletterDomainError("NOT_FOUND", "Subscriber not found.");
  }
  if (existing.status === "UNSUBSCRIBED") {
    return toNewsletterSubscriberAdminDto(existing);
  }

  const now = new Date();
  const burnedHash = burnNewsletterUnsubscribeTokenHash();
  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.newsletterSubscriber.update({
      where: { id },
      data: {
        status: "UNSUBSCRIBED",
        unsubscribedAt: now,
        unsubscribeTokenHash: burnedHash,
        unsubscribeTokenCreatedAt: now,
      },
    });

    await recordNewsletterAudit(tx, {
      type: "NEWSLETTER_SUBSCRIBER_UNSUBSCRIBED",
      actorUserId: actor,
      metadata: {
        subscriberId: row.id,
        status: row.status,
        channel: "ADMIN",
      },
    });

    return row;
  });

  return toNewsletterSubscriberAdminDto(updated);
}

export async function adminReactivateNewsletterSubscriber(
  prisma: PrismaClient,
  claims: SessionClaims,
  subscriberId: string,
): Promise<NewsletterSubscriberAdminDto> {
  const { actorUserId } = await authorizeNewsletterAdmin(prisma, claims);
  const actor = assertActor(actorUserId);
  const id = subscriberId.trim();
  if (!id) {
    throw new NewsletterDomainError("VALIDATION", "Subscriber id is required.");
  }

  const existing = await prisma.newsletterSubscriber.findUnique({
    where: { id },
  });
  if (!existing) {
    throw new NewsletterDomainError("NOT_FOUND", "Subscriber not found.");
  }
  if (existing.status === "ACTIVE") {
    return toNewsletterSubscriberAdminDto(existing);
  }

  const rawToken = generateNewsletterUnsubscribeToken();
  const tokenHash = hashNewsletterUnsubscribeToken(rawToken);
  const now = new Date();

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.newsletterSubscriber.update({
      where: { id },
      data: {
        status: "ACTIVE",
        subscribedAt: now,
        unsubscribedAt: null,
        reactivatedAt: now,
        confirmationEmailStatus: "PENDING",
        confirmationEmailErrorCode: null,
        unsubscribeTokenHash: tokenHash,
        unsubscribeTokenCreatedAt: now,
      },
    });

    await recordNewsletterAudit(tx, {
      type: "NEWSLETTER_SUBSCRIBER_REACTIVATED",
      actorUserId: actor,
      metadata: {
        subscriberId: row.id,
        status: row.status,
        channel: "ADMIN",
      },
    });

    return row;
  });

  const emailResult = await sendNewsletterWelcomeEmail({
    email: updated.email,
    unsubscribeToken: rawToken,
  });
  const withDelivery = await prisma.newsletterSubscriber.update({
    where: { id: updated.id },
    data: {
      confirmationEmailStatus: emailResult.status,
      confirmationEmailErrorCode:
        emailResult.status === "SENT" ? null : emailResult.errorCode,
    },
  });

  return toNewsletterSubscriberAdminDto(withDelivery);
}

/** CSV header order locked to Phase C approval. */
export const NEWSLETTER_CSV_HEADERS = [
  "email",
  "status",
  "subscribedAt",
  "unsubscribedAt",
  "confirmationEmailStatus",
  "source",
] as const;

export async function adminExportNewsletterSubscribersCsv(
  prisma: PrismaClient,
  claims: SessionClaims,
  options?: { status?: NewsletterStatusFilter },
): Promise<string> {
  await authorizeNewsletterAdmin(prisma, claims);

  const where =
    options?.status && options.status !== "ALL"
      ? { status: options.status }
      : {};

  const rows: NewsletterSubscriber[] =
    await prisma.newsletterSubscriber.findMany({
      where,
      orderBy: { subscribedAt: "desc" },
      take: 10_000,
    });

  const lines = [NEWSLETTER_CSV_HEADERS.join(",")];
  for (const row of rows) {
    lines.push(
      [
        csvEscapeField(row.email),
        csvEscapeField(row.status),
        csvEscapeField(row.subscribedAt.toISOString()),
        csvEscapeField(row.unsubscribedAt?.toISOString() ?? ""),
        csvEscapeField(row.confirmationEmailStatus),
        csvEscapeField(row.source ?? ""),
      ].join(","),
    );
  }
  return `${lines.join("\n")}\n`;
}
