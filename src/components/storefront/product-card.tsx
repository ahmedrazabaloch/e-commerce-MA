"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import { EditorialPanel } from "@/components/storefront/editorial-panel";
import { useStorefront } from "@/components/storefront/store-provider";
import { cn } from "@/lib/utils";
import type { StorefrontProduct } from "@/modules/storefront/catalog/types";

type ProductCardProps = {
  product: StorefrontProduct;
  className?: string;
};

export function ProductCard({ product, className }: ProductCardProps) {
  const { wishlist, toggleWishlist } = useStorefront();
  const wished = wishlist.includes(product.slug);
  const priceLabel =
    product.pricing.kind === "fixed"
      ? product.pricing.amountLabel
      : product.pricing.label;
  const image =
    product.images.find((row) => row.isPrimary) ?? product.images[0];

  return (
    <article className={cn("group flex flex-col gap-3", className)}>
      <div className="relative">
        <Link href={`/products/${product.slug}`} className="block">
          {image ? (
            <div className="relative aspect-[3/4] w-full overflow-hidden bg-stone-200 transition-transform duration-500 ease-out group-hover:-translate-y-1">
              <picture>
                <source srcSet={image.srcAvif} type="image/avif" />
                <img
                  src={image.srcWebp}
                  alt={
                    image.alt?.trim() ||
                    [product.name, product.fabric].filter(Boolean).join(", ")
                  }
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              </picture>
            </div>
          ) : (
            <EditorialPanel
              tone={product.imageTone}
              label={product.isDemoFixture ? "Preview" : product.categorySlug}
              className="transition-transform duration-500 ease-out group-hover:-translate-y-1"
            >
              <p className="font-display text-2xl leading-none tracking-wide">
                {product.name}
              </p>
            </EditorialPanel>
          )}
        </Link>
        <button
          type="button"
          aria-label={wished ? "Remove from wishlist" : "Add to wishlist"}
          onClick={() => toggleWishlist(product.slug)}
          className="bg-background/90 absolute top-3 right-3 rounded-full p-2 text-stone-800 shadow-sm backdrop-blur-sm"
        >
          <Heart
            className={cn("size-4", wished ? "fill-stone-800" : "fill-none")}
          />
        </button>
      </div>
      <div className="space-y-1 px-0.5">
        <Link
          href={`/products/${product.slug}`}
          className="font-display text-lg leading-tight text-stone-900"
        >
          {product.name}
        </Link>
        {product.fabric ? (
          <p className="text-muted-foreground text-xs tracking-wide uppercase">
            {product.fabric}
          </p>
        ) : null}
        <p className="text-sm text-stone-700">{priceLabel}</p>
        {product.isDemoFixture ? (
          <p className="text-[0.65rem] tracking-[0.18em] text-amber-900 uppercase">
            Demo fixture
          </p>
        ) : null}
      </div>
    </article>
  );
}
