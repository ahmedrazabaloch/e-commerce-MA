"use client";

import Link from "next/link";
import { ContentPage } from "@/components/storefront/content-page";
import { useStorefront } from "@/components/storefront/store-provider";
import { useWishlistProducts } from "@/components/storefront/use-wishlist-products";
import { WishlistItemRow } from "@/components/storefront/wishlist-item-row";

export default function WishlistPage() {
  const { wishlist, toggleWishlist } = useStorefront();
  const { bySlug, loading } = useWishlistProducts(wishlist);

  return (
    <ContentPage
      eyebrow="Wishlist"
      title="Saved pieces"
      description="Wishlist items are stored locally on this device until account syncing is introduced."
    >
      {wishlist.length === 0 ? (
        <div className="border border-stone-200 bg-[#f3eee5] p-8">
          <p className="text-sm text-stone-600">Your wishlist is empty.</p>
          <Link
            href="/collections/luxury-pret"
            className="mt-4 inline-flex text-xs tracking-[0.18em] uppercase underline-offset-4 hover:underline"
          >
            Browse luxury prêt
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-stone-200 border border-stone-200 bg-[#f3eee5]">
          {wishlist.map((slug) => (
            <WishlistItemRow
              key={slug}
              slug={slug}
              product={bySlug.get(slug)}
              loading={loading}
              onRemove={() => toggleWishlist(slug)}
            />
          ))}
        </ul>
      )}
    </ContentPage>
  );
}
