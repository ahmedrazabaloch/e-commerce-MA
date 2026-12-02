"use client";

import { useEffect, useMemo, useState } from "react";
import type { WishlistProductSummary } from "@/modules/storefront/catalog/types";

type WishlistResolveResponse = {
  products: WishlistProductSummary[];
};

type UseWishlistProductsResult = {
  bySlug: Map<string, WishlistProductSummary>;
  loading: boolean;
};

/**
 * One batch POST for the current local wishlist slugs.
 * Does not mutate localStorage when products are unavailable.
 */
export function useWishlistProducts(
  slugs: string[],
): UseWishlistProductsResult {
  const [products, setProducts] = useState<WishlistProductSummary[]>([]);
  const [loading, setLoading] = useState(slugs.length > 0);

  const slugKey = useMemo(() => slugs.join("\0"), [slugs]);

  useEffect(() => {
    if (slugs.length === 0) {
      setProducts([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);

    void (async () => {
      try {
        const response = await fetch("/api/storefront/wishlist/resolve", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slugs }),
          signal: controller.signal,
        });
        if (!response.ok) {
          setProducts([]);
          return;
        }
        const data = (await response.json()) as WishlistResolveResponse;
        setProducts(Array.isArray(data.products) ? data.products : []);
      } catch {
        if (controller.signal.aborted) return;
        setProducts([]);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    })();

    return () => controller.abort();
    // slugKey captures ordered slug identity without depending on array ref churn.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional slugKey sync
  }, [slugKey]);

  const bySlug = useMemo(
    () => new Map(products.map((product) => [product.slug, product])),
    [products],
  );

  return { bySlug, loading };
}
