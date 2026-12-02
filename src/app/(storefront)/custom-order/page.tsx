import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ContentPage } from "@/components/storefront/content-page";
import { getPrismaClient } from "@/lib/db";
import { getPublishedProductBySlug } from "@/modules/catalog/products/published-catalog";
import { buildPageMetadata } from "@/modules/storefront/seo/metadata";

const DESCRIPTION =
  "Product quotations for published quotation pieces start from each product page. Free-form bespoke custom orders without a product reference remain coming soon — no order is placed from this page.";

export const metadata: Metadata = buildPageMetadata({
  title: "Custom Order",
  description: DESCRIPTION,
  pathname: "/custom-order",
});

type PageProps = {
  searchParams: Promise<{ ref?: string }>;
};

export default async function CustomOrderPage({ searchParams }: PageProps) {
  const { ref } = await searchParams;
  const productSlug = ref?.trim().toLowerCase() ?? "";

  if (productSlug) {
    let product: Awaited<ReturnType<typeof getPublishedProductBySlug>> = null;
    try {
      const prisma = getPrismaClient();
      product = await getPublishedProductBySlug(prisma, productSlug);
    } catch {
      // Fall through to the free-form stub when catalog lookup is unavailable.
      product = null;
    }
    if (product && product.pricingKind === "QUOTATION") {
      redirect(`/request-quote?product=${encodeURIComponent(product.slug)}`);
    }
  }

  return (
    <ContentPage
      eyebrow="Custom Order"
      title="Request a bespoke piece."
      description={DESCRIPTION}
    >
      <div className="bg-card grid max-w-2xl gap-5 border border-stone-200 p-6 md:p-8">
        {ref ? (
          <p className="text-xs tracking-[0.16em] text-amber-900 uppercase">
            Reference preview: {ref}
          </p>
        ) : null}
        <p className="text-sm leading-relaxed text-stone-600">
          To request a quotation for a catalog piece, open the product, choose a
          size when offered, and use{" "}
          <span className="font-medium text-stone-800">Request a quote</span>.
          That creates a quotation inquiry only — not a purchase.
        </p>
        <p className="text-sm leading-relaxed text-stone-600">
          Free-form bespoke requests without a product reference are not
          accepted on this page yet. No order is placed from this page.
        </p>
        <Link
          href="/collections"
          className="bg-primary text-primary-foreground inline-flex w-fit px-5 py-3 text-xs tracking-[0.18em] uppercase"
        >
          Browse collections
        </Link>
      </div>
    </ContentPage>
  );
}
