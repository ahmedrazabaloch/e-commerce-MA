import Link from "next/link";
import { EmptyState } from "@/components/storefront/empty-state";
import { ProductCard } from "@/components/storefront/product-card";
import type { StorefrontProduct } from "@/modules/storefront/catalog/types";
import { DEMO_CATALOG_DISCLAIMER } from "@/modules/storefront/demo/catalog";

type NewArrivalsSectionProps = {
  published: StorefrontProduct[];
  demoPreview: StorefrontProduct[];
};

export function NewArrivalsSection({
  published,
  demoPreview,
}: NewArrivalsSectionProps) {
  return (
    <section className="border-y border-stone-200 bg-[#f3eee5]">
      <div className="mx-auto max-w-7xl px-4 py-20 md:px-8 md:py-28">
        <div className="mb-10 flex flex-col gap-3 md:mb-12 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[0.7rem] tracking-[0.28em] text-stone-500 uppercase">
              New Arrivals
            </p>
            <h2 className="font-display mt-2 text-4xl text-stone-900 md:text-5xl">
              Just from the atelier
            </h2>
          </div>
          <Link
            href="/collections/new-arrivals"
            className="text-xs tracking-[0.2em] text-stone-700 uppercase underline-offset-4 hover:underline"
          >
            View all
          </Link>
        </div>

        {published.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-6">
            {published.map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="Published arrivals are being prepared"
            description="The live catalog has no published new arrivals yet. Browse categories, request a custom order, or preview the product detail template below."
            primaryHref="/collections/luxury-pret"
            primaryLabel="Browse luxury prêt"
            secondaryHref="/custom-order"
            secondaryLabel="Custom order"
          />
        )}

        {demoPreview.length > 0 ? (
          <div className="mt-14">
            <div className="mb-6 max-w-2xl space-y-2">
              <p className="text-[0.65rem] tracking-[0.22em] text-amber-900 uppercase">
                {DEMO_CATALOG_DISCLAIMER}
              </p>
              <h3 className="font-display text-2xl text-stone-900">
                Product detail template preview
              </h3>
              <p className="text-sm text-stone-600">
                These cards open the reusable product page for visual review
                only. They are not sellable inventory.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6">
              {demoPreview.map((product) => (
                <ProductCard key={product.slug} product={product} />
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
