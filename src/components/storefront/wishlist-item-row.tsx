"use client";

import Link from "next/link";
import type { WishlistProductSummary } from "@/modules/storefront/catalog/types";

type WishlistItemRowProps = {
  slug: string;
  product: WishlistProductSummary | undefined;
  loading: boolean;
  onRemove: () => void;
  onNavigate?: () => void;
  compact?: boolean;
};

function priceLabel(product: WishlistProductSummary): string {
  return product.pricing.kind === "fixed"
    ? product.pricing.amountLabel
    : product.pricing.label;
}

export function WishlistItemRow({
  slug,
  product,
  loading,
  onRemove,
  onNavigate,
  compact = false,
}: WishlistItemRowProps) {
  const titleClass = compact
    ? "font-display text-lg text-stone-900"
    : "font-display text-xl text-stone-900";

  return (
    <li
      className={
        compact
          ? "flex items-start justify-between gap-3 border-b border-stone-200 pb-4"
          : "flex items-center justify-between gap-4 px-5 py-4"
      }
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        {product?.primaryImage ? (
          <Link
            href={`/products/${slug}`}
            onClick={onNavigate}
            className="relative block size-16 shrink-0 overflow-hidden bg-stone-200 sm:size-20"
          >
            <picture>
              <source srcSet={product.primaryImage.srcAvif} type="image/avif" />
              <img
                src={product.primaryImage.srcWebp}
                alt={product.primaryImage.alt ?? product.name}
                className="h-full w-full object-cover"
                loading="lazy"
              />
            </picture>
          </Link>
        ) : (
          <div
            className="flex size-16 shrink-0 items-center justify-center bg-stone-200 text-[0.55rem] tracking-[0.14em] text-stone-500 uppercase sm:size-20"
            aria-hidden
          >
            {loading ? "…" : "MA"}
          </div>
        )}

        <div className="min-w-0 space-y-1">
          {product ? (
            <>
              <Link
                href={`/products/${slug}`}
                className={titleClass}
                onClick={onNavigate}
              >
                {product.name}
              </Link>
              <p className="text-sm text-stone-700">{priceLabel(product)}</p>
            </>
          ) : loading ? (
            <p className={`${titleClass} text-stone-500`}>Loading…</p>
          ) : (
            <>
              <p className={titleClass}>{slug}</p>
              <p className="text-[0.65rem] tracking-[0.16em] text-stone-500 uppercase">
                Unavailable — no longer published
              </p>
            </>
          )}
        </div>
      </div>

      <button
        type="button"
        className="shrink-0 text-xs tracking-[0.16em] text-stone-500 uppercase"
        onClick={onRemove}
      >
        Remove
      </button>
    </li>
  );
}
