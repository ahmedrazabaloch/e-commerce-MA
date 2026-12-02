import Link from "next/link";
import { HomepageVisualSlot } from "@/components/storefront/coming-soon-panel";
import { ProductCard } from "@/components/storefront/product-card";
import type { StorefrontProduct } from "@/modules/storefront/catalog/types";
import type { StorefrontHomepageContentSlot } from "@/modules/storefront/homepage-content/dto";

type NewArrivalsSectionProps = {
  published: StorefrontProduct[];
  banner: StorefrontHomepageContentSlot;
  templatePreviewItems: StorefrontHomepageContentSlot[];
};

export function NewArrivalsSection({
  published,
  banner,
  templatePreviewItems,
}: NewArrivalsSectionProps) {
  return (
    <section className="bg-card border-y border-stone-200">
      <div className="mx-auto max-w-7xl px-4 py-20 md:px-8 md:py-28">
        <div className="mb-10 flex flex-col gap-3 md:mb-12 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-muted-foreground text-[0.7rem] tracking-[0.28em] uppercase">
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

        <div key="arrivals-display">
          {published.length > 0 ? (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-6">
              {published.map((product) => (
                <ProductCard key={product.slug} product={product} />
              ))}
            </div>
          ) : banner.isEnabled ? (
            <HomepageVisualSlot slot={banner} variant="atelier-banner" />
          ) : null}
        </div>

        {templatePreviewItems.length > 0 ? (
          <div key="template-preview-display" className="mt-14">
            <div className="mb-8 max-w-2xl space-y-2">
              <p className="text-muted-foreground text-[0.65rem] tracking-[0.26em] uppercase">
                Studies &amp; Research
              </p>
              <h3 className="font-display text-2xl text-stone-900 md:text-3xl">
                Product detail template preview
              </h3>
              <p className="text-sm leading-relaxed text-stone-600">
                Placeholder studies showing sample product detail layouts. The
                actual collection will be available soon.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3">
              {templatePreviewItems.map((card) => (
                <article key={card.id} className="flex flex-col gap-3">
                  <HomepageVisualSlot slot={card} variant="study-card" />
                  <div className="space-y-1 px-0.5">
                    <h4 className="font-display text-lg leading-tight text-stone-900">
                      {card.title ?? "Untitled Study"}
                    </h4>
                    {card.eyebrow ? (
                      <p className="text-muted-foreground text-[0.68rem] tracking-[0.18em] uppercase">
                        {card.eyebrow}
                      </p>
                    ) : null}
                    {card.description ? (
                      <p className="text-sm text-stone-600">
                        {card.description}
                      </p>
                    ) : null}
                    {card.supportingText ? (
                      <p className="text-muted-foreground text-xs">
                        {card.supportingText}
                      </p>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
