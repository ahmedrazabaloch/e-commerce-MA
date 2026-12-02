import type {
  NewsletterEmailDeliveryStatus,
  NewsletterSubscriber,
  NewsletterSubscriptionStatus,
} from "@/generated/prisma/client";
import {
  NEWSLETTER_STATUS_LABELS,
  type NewsletterSubscriptionStatusCode,
} from "@/modules/storefront/newsletter/constants";

export type NewsletterSubscriberAdminDto = {
  id: string;
  email: string;
  status: NewsletterSubscriptionStatus;
  statusLabel: string;
  source: string | null;
  subscribedAt: string;
  unsubscribedAt: string | null;
  reactivatedAt: string | null;
  confirmationEmailStatus: NewsletterEmailDeliveryStatus;
  confirmationEmailErrorCode: string | null;
  createdAt: string;
  updatedAt: string;
};

export function toNewsletterSubscriberAdminDto(
  row: NewsletterSubscriber,
): NewsletterSubscriberAdminDto {
  return {
    id: row.id,
    email: row.email,
    status: row.status,
    statusLabel:
      NEWSLETTER_STATUS_LABELS[
        row.status as NewsletterSubscriptionStatusCode
      ] ?? row.status,
    source: row.source,
    subscribedAt: row.subscribedAt.toISOString(),
    unsubscribedAt: row.unsubscribedAt?.toISOString() ?? null,
    reactivatedAt: row.reactivatedAt?.toISOString() ?? null,
    confirmationEmailStatus: row.confirmationEmailStatus,
    confirmationEmailErrorCode: row.confirmationEmailErrorCode,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
