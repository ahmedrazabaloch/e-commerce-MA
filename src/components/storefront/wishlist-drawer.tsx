"use client";

import Link from "next/link";
import { X } from "lucide-react";
import { useStorefront } from "@/components/storefront/store-provider";
import { useWishlistProducts } from "@/components/storefront/use-wishlist-products";
import { WishlistItemRow } from "@/components/storefront/wishlist-item-row";
import { UTILITY_LINKS } from "@/modules/storefront/navigation";

export function WishlistDrawer() {
  const { wishlist, wishlistOpen, setWishlistOpen, toggleWishlist } =
    useStorefront();
  const { bySlug, loading } = useWishlistProducts(wishlist);

  if (!wishlistOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50">
      <button
        type="button"
        className="animate-in fade-in absolute inset-0 bg-stone-950/40 duration-300 ease-out motion-reduce:animate-none"
        aria-label="Close wishlist"
        onClick={() => setWishlistOpen(false)}
      />
      <aside className="animate-in slide-in-from-right bg-background absolute inset-y-0 right-0 flex w-[min(100%,24rem)] flex-col shadow-xl duration-300 ease-out motion-reduce:animate-none">
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
          <h2 className="font-display text-2xl text-stone-900">Wishlist</h2>
          <button
            type="button"
            aria-label="Close wishlist"
            className="p-2"
            onClick={() => setWishlistOpen(false)}
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-6">
          {wishlist.length === 0 ? (
            <p className="text-sm leading-relaxed text-stone-600">
              Save pieces you love. Wishlist items stay on this device until a
              signed-in account experience is introduced.
            </p>
          ) : (
            <ul className="space-y-4">
              {wishlist.map((slug) => (
                <WishlistItemRow
                  key={slug}
                  slug={slug}
                  product={bySlug.get(slug)}
                  loading={loading}
                  compact
                  onRemove={() => toggleWishlist(slug)}
                  onNavigate={() => setWishlistOpen(false)}
                />
              ))}
            </ul>
          )}
        </div>
        <div className="border-t border-stone-200 px-5 py-5">
          <Link
            href={UTILITY_LINKS.wishlist}
            onClick={() => setWishlistOpen(false)}
            className="hover:bg-secondary block border border-stone-300 px-4 py-3 text-center text-xs tracking-[0.18em] text-stone-800 uppercase transition-colors duration-200 ease-out motion-reduce:transition-none"
          >
            View wishlist
          </Link>
        </div>
      </aside>
    </div>
  );
}
