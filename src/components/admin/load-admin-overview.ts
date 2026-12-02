import type { PrismaClient } from "@/generated/prisma/client";
import {
  getCatalogOverviewMetrics,
  type CatalogOverviewMetrics,
} from "@/modules/catalog/admin/metrics";
import { isAppointmentSchemaUnavailable } from "@/modules/storefront/appointments/schema-availability";
import { isHomepageHeroSchemaUnavailable } from "@/modules/storefront/hero/schema-availability";
import { isNewsletterSchemaUnavailable } from "@/modules/storefront/newsletter/schema-availability";
import { isQuotationSchemaUnavailable } from "@/modules/storefront/quotations/schema-availability";

export type AdminOverviewQueueCard = {
  id: string;
  label: string;
  href: string;
  value: number | null;
  hint: string;
  unavailableMessage?: string;
};

export type AdminOverviewPayload = {
  /** Null when the actor lacks admin.catalog.manage. */
  catalog: CatalogOverviewMetrics | null;
  /** Work-queue cards for permitted customer-request sections only. */
  queues: AdminOverviewQueueCard[];
  /** Extra permitted metrics (homepage drafts, newsletter active). */
  secondary: AdminOverviewQueueCard[];
};

/**
 * Permission-gated overview data using existing counts only.
 * Callers must already hold admin.access (shell). Section metrics load only when
 * the corresponding manage permission is present.
 */
export async function loadAdminOverviewPayload(
  prisma: PrismaClient,
  permissionKeys: ReadonlySet<string>,
): Promise<AdminOverviewPayload> {
  const canCatalog = permissionKeys.has("admin.catalog.manage");
  const canAppointments = permissionKeys.has("admin.appointments.manage");
  const canQuotations = permissionKeys.has("admin.quotations.manage");
  const canNewsletter = permissionKeys.has("admin.newsletter.manage");
  const canHomepage = permissionKeys.has("admin.homepage.manage");

  const [
    catalog,
    pendingAppointments,
    pendingQuotations,
    newsletterActive,
    homepageDraftSlides,
  ] = await Promise.all([
    canCatalog ? getCatalogOverviewMetrics(prisma) : Promise.resolve(null),
    canAppointments
      ? countOrNull(
          prisma,
          (client) =>
            client.appointmentRequest.count({ where: { status: "PENDING" } }),
          isAppointmentSchemaUnavailable,
        )
      : Promise.resolve(undefined),
    canQuotations
      ? countOrNull(
          prisma,
          (client) =>
            client.quotationInquiry.count({ where: { status: "PENDING" } }),
          isQuotationSchemaUnavailable,
        )
      : Promise.resolve(undefined),
    canNewsletter
      ? countOrNull(
          prisma,
          (client) =>
            client.newsletterSubscriber.count({ where: { status: "ACTIVE" } }),
          isNewsletterSchemaUnavailable,
        )
      : Promise.resolve(undefined),
    canHomepage
      ? countOrNull(
          prisma,
          (client) =>
            client.homepageHeroSlide.count({ where: { status: "DRAFT" } }),
          isHomepageHeroSchemaUnavailable,
        )
      : Promise.resolve(undefined),
  ]);

  const queues: AdminOverviewQueueCard[] = [];
  if (canAppointments) {
    queues.push({
      id: "pending-appointments",
      label: "Pending appointments",
      href: "/admin/appointments?status=PENDING",
      value: pendingAppointments ?? null,
      hint: "Awaiting confirm, reject, or cancel",
      unavailableMessage:
        pendingAppointments === null
          ? "Appointment tables are not available yet."
          : undefined,
    });
  }
  if (canQuotations) {
    queues.push({
      id: "pending-quotations",
      label: "Pending quotations",
      href: "/admin/quotations?status=PENDING",
      value: pendingQuotations ?? null,
      hint: "Awaiting response",
      unavailableMessage:
        pendingQuotations === null
          ? "Quotation tables are not available yet."
          : undefined,
    });
  }

  const secondary: AdminOverviewQueueCard[] = [];
  if (canHomepage) {
    secondary.push({
      id: "homepage-drafts",
      label: "Hero drafts",
      href: "/admin/homepage/hero",
      value: homepageDraftSlides ?? null,
      hint: "Unpublished homepage slides",
      unavailableMessage:
        homepageDraftSlides === null
          ? "Homepage hero tables are not available yet."
          : undefined,
    });
  }
  if (canNewsletter) {
    secondary.push({
      id: "newsletter-active",
      label: "Active subscribers",
      href: "/admin/newsletter?status=ACTIVE",
      value: newsletterActive ?? null,
      hint: "Currently subscribed",
      unavailableMessage:
        newsletterActive === null
          ? "Newsletter tables are not available yet."
          : undefined,
    });
  }

  return { catalog, queues, secondary };
}

async function countOrNull(
  prisma: PrismaClient,
  run: (client: PrismaClient) => Promise<number>,
  isUnavailable: (error: unknown) => boolean,
): Promise<number | null> {
  try {
    return await run(prisma);
  } catch (error: unknown) {
    if (isUnavailable(error)) {
      return null;
    }
    throw error;
  }
}
