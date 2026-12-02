import type { Metadata } from "next";
import Link from "next/link";
import { ContentPage } from "@/components/storefront/content-page";
import { QuotationRequestForm } from "@/components/storefront/quotation-request-form";
import { getPrismaClient } from "@/lib/db";
import { getPublishedProductBySlug } from "@/modules/catalog/products/published-catalog";
import { mapPublishedProductToStorefront } from "@/modules/storefront/catalog/map-published-product";
import {
  NOINDEX_FOLLOW,
  buildPageMetadata,
} from "@/modules/storefront/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Request a Quote",
  description:
    "Submit a quotation inquiry for a published quotation piece. This creates an inquiry only — not a purchase, accepted price, or order.",
  pathname: "/request-quote",
  robots: NOINDEX_FOLLOW,
});

type PageProps = {
  searchParams: Promise<{ product?: string; size?: string }>;
};

export default async function RequestQuotePage({ searchParams }: PageProps) {
  const params = await searchParams;
  const productSlug = params.product?.trim().toLowerCase() ?? "";
  const selectedSizeRaw = params.size?.trim() ?? "";

  if (!productSlug) {
    return (
      <ContentPage
        eyebrow="Request a quote"
        title="Choose a quotation piece."
        description="Quotation inquiries start from a published quotation piece. Open the product page, select a size when offered, then request a quote."
      >
        <p className="text-sm text-stone-600">
          Browse the{" "}
          <Link href="/collections" className="underline underline-offset-2">
            collections
          </Link>{" "}
          and use Request a quote on quotation pieces.
        </p>
      </ContentPage>
    );
  }

  const prisma = getPrismaClient();
  const published = await getPublishedProductBySlug(prisma, productSlug);

  if (!published || published.pricingKind !== "QUOTATION") {
    return (
      <ContentPage
        eyebrow="Request a quote"
        title="This piece is not available for quotation."
        description="Only published quotation pieces accept inquiry requests. Fixed-price pieces use Add to bag instead."
      >
        <p className="text-sm text-stone-600">
          Return to{" "}
          <Link href="/collections" className="underline underline-offset-2">
            collections
          </Link>
          .
        </p>
      </ContentPage>
    );
  }

  const storefront = mapPublishedProductToStorefront(published);
  const sizes = storefront.sizes;
  const selectedSize =
    sizes.length === 0
      ? null
      : selectedSizeRaw && sizes.includes(selectedSizeRaw)
        ? selectedSizeRaw
        : null;

  if (sizes.length > 0 && !selectedSize) {
    return (
      <ContentPage
        eyebrow="Request a quote"
        title="Select a size first."
        description={`${storefront.name} requires an available size before a quotation inquiry can be submitted.`}
      >
        <p className="text-sm text-stone-600">
          <Link
            href={`/products/${storefront.slug}`}
            className="underline underline-offset-2"
          >
            Return to the product page
          </Link>{" "}
          to choose a size, then request a quote again.
        </p>
      </ContentPage>
    );
  }

  const primary =
    storefront.images.find((image) => image.isPrimary) ?? storefront.images[0];

  return (
    <ContentPage
      eyebrow="Request a quote"
      title="Submit a quotation inquiry."
      description="Share your contact details for this piece. Submitting creates an inquiry only — not a purchase, accepted price, or order."
    >
      <QuotationRequestForm
        product={{
          slug: storefront.slug,
          name: storefront.name,
          fabric: storefront.fabric ?? null,
          clothCode: storefront.clothCode ?? null,
          selectedSize,
          sizes,
          primaryImageUrl: primary?.srcWebp ?? storefront.primaryImageUrl,
          primaryImageAlt: primary?.alt ?? storefront.name,
        }}
      />
    </ContentPage>
  );
}
