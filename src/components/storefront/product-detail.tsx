"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { EditorialPanel } from "@/components/storefront/editorial-panel";
import { ProductCard } from "@/components/storefront/product-card";
import { useStorefront } from "@/components/storefront/store-provider";
import { DEMO_CATALOG_DISCLAIMER } from "@/modules/storefront/demo/catalog";
import type { StorefrontProduct } from "@/modules/storefront/catalog/types";
import { getCategoryBySlug } from "@/modules/storefront/catalog/categories";

type ProductDetailProps = {
  product: StorefrontProduct;
  related: StorefrontProduct[];
};

export function ProductDetail({ product, related }: ProductDetailProps) {
  const { addToBag, toggleWishlist, wishlist } = useStorefront();
  const [activeImage, setActiveImage] = useState(0);
  const [size, setSize] = useState(product.sizes[0] ?? "");
  const category = getCategoryBySlug(product.categorySlug);
  const wished = wishlist.includes(product.slug);
  const gallery = product.images;

  const ctaLabel = useMemo(() => {
    if (product.pricing.kind === "quotation") {
      return "Request a quote";
    }
    if (product.availability === "sold_out") {
      return "Sold out";
    }
    return "Add to bag";
  }, [product]);

  const availabilityLabel = {
    available: "Available",
    made_to_order: "Made to order",
    quotation: "Available by quotation",
    sold_out: "Sold out",
  }[product.availability];

  function onPrimaryAction() {
    if (product.pricing.kind === "quotation") {
      if (product.sizes.length > 0 && !size) {
        return;
      }
      const params = new URLSearchParams({ product: product.slug });
      if (size) {
        params.set("size", size);
      }
      window.location.href = `/request-quote?${params.toString()}`;
      return;
    }
    if (product.availability === "sold_out") {
      return;
    }
    addToBag({ slug: product.slug, name: product.name, size });
  }

  const active = gallery[activeImage];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 md:px-8 md:py-16">
      {product.isDemoFixture ? (
        <p className="mb-6 border border-amber-200 bg-amber-50 px-4 py-3 text-[0.7rem] tracking-[0.18em] text-amber-900 uppercase">
          {DEMO_CATALOG_DISCLAIMER}
        </p>
      ) : null}

      <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-4">
          {active ? (
            <div className="relative aspect-[4/5] w-full overflow-hidden bg-stone-200 md:aspect-[5/6]">
              <picture>
                <source srcSet={active.srcAvif} type="image/avif" />
                <img
                  src={active.srcWebp}
                  alt={
                    active.alt?.trim() ||
                    [product.name, product.fabric].filter(Boolean).join(", ")
                  }
                  className="h-full w-full object-cover"
                />
              </picture>
            </div>
          ) : (
            <EditorialPanel
              tone={product.imageTone}
              label="Gallery"
              className="aspect-[4/5] md:aspect-[5/6]"
            >
              <p className="font-display text-3xl md:text-4xl">
                {product.name}
              </p>
            </EditorialPanel>
          )}
          {gallery.length > 1 ? (
            <div className="grid grid-cols-4 gap-3">
              {gallery.map((image, index) => (
                <button
                  key={image.id}
                  type="button"
                  onClick={() => setActiveImage(index)}
                  className={`overflow-hidden border ${
                    activeImage === index
                      ? "border-stone-900"
                      : "border-stone-200"
                  }`}
                >
                  <picture>
                    <source srcSet={image.srcAvif} type="image/avif" />
                    <img
                      src={image.srcWebp}
                      alt={
                        image.alt?.trim() ||
                        `${[product.name, product.fabric].filter(Boolean).join(", ")} ${index + 1}`
                      }
                      className="aspect-square w-full object-cover"
                    />
                  </picture>
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="space-y-8">
          <div className="space-y-3">
            {category ? (
              <Link
                href={category.href}
                className="text-[0.7rem] tracking-[0.24em] text-stone-500 uppercase"
              >
                {category.name}
              </Link>
            ) : null}
            <h1 className="font-display text-4xl text-stone-900 md:text-5xl">
              {product.name}
            </h1>
            {(product.fabric || product.clothCode) && (
              <p className="text-sm text-stone-600">
                {[product.fabric, product.clothCode]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
            <p className="text-base text-stone-800">
              {product.pricing.kind === "fixed"
                ? product.pricing.amountLabel
                : product.pricing.label}
            </p>
            <p className="text-xs tracking-[0.18em] text-stone-500 uppercase">
              {availabilityLabel}
            </p>
          </div>

          <p className="text-sm leading-relaxed text-stone-600">
            {product.description}
          </p>

          {product.sizes.length > 0 ? (
            <div className="space-y-3">
              <p className="text-[0.7rem] tracking-[0.2em] text-stone-500 uppercase">
                Available sizes
              </p>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setSize(option)}
                    className={`min-w-12 border px-3 py-2 text-sm ${
                      size === option
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-stone-300 text-stone-800"
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={onPrimaryAction}
              disabled={product.availability === "sold_out"}
              className="bg-primary text-primary-foreground px-6 py-3 text-xs tracking-[0.2em] uppercase disabled:cursor-not-allowed disabled:opacity-50"
            >
              {ctaLabel}
            </button>
            <button
              type="button"
              onClick={() => toggleWishlist(product.slug)}
              className="border border-stone-300 px-6 py-3 text-xs tracking-[0.2em] text-stone-800 uppercase"
            >
              {wished ? "Saved to wishlist" : "Add to wishlist"}
            </button>
          </div>

          <p className="text-xs leading-relaxed text-stone-500">
            Checkout and payment are not enabled yet. Bag and wishlist choices
            remain on this device for browsing convenience.
          </p>
        </div>
      </div>

      {related.length > 0 ? (
        <section className="mt-20 border-t border-stone-200 pt-14">
          <h2 className="font-display mb-8 text-3xl text-stone-900">
            Related pieces
          </h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6">
            {related.map((item) => (
              <ProductCard key={item.slug} product={item} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
