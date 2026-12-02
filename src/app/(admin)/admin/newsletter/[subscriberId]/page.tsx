import Link from "next/link";
import { notFound } from "next/navigation";
import { NewsletterSubscriberActions } from "@/components/admin/newsletter-subscriber-actions";
import {
  AdminPageHeader,
  AdminPanel,
  StatusBadge,
} from "@/components/admin/ui";
import { adminGetNewsletterSubscriber } from "@/modules/storefront/newsletter/admin-service";
import { NewsletterDomainError } from "@/modules/storefront/newsletter/errors";
import { requireAdminNewsletterPageAccess } from "@/modules/storefront/newsletter/page-access";
import { isNewsletterSchemaUnavailable } from "@/modules/storefront/newsletter/schema-availability";

type PageProps = {
  params: Promise<{ subscriberId: string }>;
};

export default async function AdminNewsletterSubscriberDetailPage({
  params,
}: PageProps) {
  const { subscriberId } = await params;
  const { prisma, claims } = await requireAdminNewsletterPageAccess(
    `/admin/newsletter/${subscriberId}`,
  );

  let subscriber;
  try {
    subscriber = await adminGetNewsletterSubscriber(
      prisma,
      claims,
      subscriberId,
    );
  } catch (error: unknown) {
    if (isNewsletterSchemaUnavailable(error)) {
      return (
        <div>
          <AdminPageHeader title="Newsletter subscriber" />
          <AdminPanel>
            <p className="text-sm">
              Newsletter tables are not available yet. Apply the Phase C
              migration before opening subscriber details.
            </p>
            <Link
              href="/admin/newsletter"
              className="text-foreground mt-4 inline-block text-sm underline-offset-2 hover:underline"
            >
              Back to newsletter
            </Link>
          </AdminPanel>
        </div>
      );
    }
    if (error instanceof NewsletterDomainError && error.code === "NOT_FOUND") {
      notFound();
    }
    throw error;
  }

  return (
    <div>
      <AdminPageHeader
        title={subscriber.email}
        description={`Subscriber ${subscriber.id}`}
        actions={
          <Link
            href="/admin/newsletter"
            className="border-border text-foreground hover:bg-secondary rounded-sm border px-3.5 py-2 text-sm"
          >
            Back to list
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <AdminPanel>
          <div className="mb-4 flex items-center gap-3">
            <StatusBadge status={subscriber.status} />
            <span className="text-muted-foreground text-sm">
              {subscriber.statusLabel}
            </span>
          </div>

          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Email</dt>
              <dd className="text-foreground mt-1">{subscriber.email}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Source</dt>
              <dd className="text-foreground mt-1">
                {subscriber.source ?? "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Subscribed</dt>
              <dd className="text-foreground mt-1">
                {new Date(subscriber.subscribedAt).toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Unsubscribed</dt>
              <dd className="text-foreground mt-1">
                {subscriber.unsubscribedAt
                  ? new Date(subscriber.unsubscribedAt).toLocaleString()
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Reactivated</dt>
              <dd className="text-foreground mt-1">
                {subscriber.reactivatedAt
                  ? new Date(subscriber.reactivatedAt).toLocaleString()
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Welcome email</dt>
              <dd className="text-foreground mt-1">
                {subscriber.confirmationEmailStatus}
                {subscriber.confirmationEmailErrorCode
                  ? ` (${subscriber.confirmationEmailErrorCode})`
                  : ""}
              </dd>
            </div>
          </dl>
        </AdminPanel>

        <AdminPanel>
          <h2 className="text-foreground mb-3 text-sm font-semibold">
            Status actions
          </h2>
          <NewsletterSubscriberActions subscriber={subscriber} />
        </AdminPanel>
      </div>
    </div>
  );
}
