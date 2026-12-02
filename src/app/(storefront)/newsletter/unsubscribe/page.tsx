import type { Metadata } from "next";
import { ContentPage } from "@/components/storefront/content-page";
import { NewsletterUnsubscribeForm } from "@/components/storefront/newsletter/newsletter-unsubscribe-form";
import { getPrismaClient } from "@/lib/db";
import { NewsletterDomainError } from "@/modules/storefront/newsletter/errors";
import { lookupNewsletterUnsubscribeToken } from "@/modules/storefront/newsletter/service";
import { isNewsletterSchemaUnavailable } from "@/modules/storefront/newsletter/schema-availability";
import {
  NOINDEX_NOFOLLOW,
  buildPageMetadata,
} from "@/modules/storefront/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  ...buildPageMetadata({
    title: "Unsubscribe",
    description: "Confirm unsubscribe from Mehmooda Aftab email updates.",
    pathname: "/newsletter/unsubscribe",
    robots: NOINDEX_NOFOLLOW,
  }),
  referrer: "no-referrer",
};

type SearchParams = Promise<{ token?: string }>;

export default async function NewsletterUnsubscribePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token.trim() : "";

  if (!token) {
    return (
      <ContentPage
        eyebrow="Newsletter"
        title="Unsubscribe"
        description="This unsubscribe link is incomplete."
      >
        <p className="text-brand-espresso/80 text-sm">
          Open the unsubscribe link from your welcome email to continue.
        </p>
      </ContentPage>
    );
  }

  try {
    const prisma = getPrismaClient();
    const lookup = await lookupNewsletterUnsubscribeToken(prisma, { token });

    return (
      <ContentPage
        eyebrow="Newsletter"
        title="Unsubscribe"
        description="Confirm that you want to stop receiving email updates."
      >
        <NewsletterUnsubscribeForm
          token={token}
          maskedEmail={lookup.maskedEmail}
          alreadyUnsubscribed={lookup.kind === "ALREADY_UNSUBSCRIBED"}
        />
      </ContentPage>
    );
  } catch (error: unknown) {
    if (isNewsletterSchemaUnavailable(error)) {
      return (
        <ContentPage
          eyebrow="Newsletter"
          title="Unsubscribe"
          description="Newsletter services are not available yet."
        >
          <p className="text-brand-espresso/80 text-sm">
            Please try again later.
          </p>
        </ContentPage>
      );
    }

    const message =
      error instanceof NewsletterDomainError
        ? error.message
        : "This unsubscribe link is invalid or has expired.";

    return (
      <ContentPage
        eyebrow="Newsletter"
        title="Unsubscribe"
        description="We could not verify this link."
      >
        <p role="alert" className="text-destructive text-sm">
          {message}
        </p>
      </ContentPage>
    );
  }
}
