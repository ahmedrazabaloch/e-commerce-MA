"use client";

import Link from "next/link";
import { X } from "lucide-react";
import { useStorefront } from "@/components/storefront/store-provider";
import { UTILITY_LINKS } from "@/modules/storefront/navigation";

export function BagDrawer() {
  const { bag, bagOpen, setBagOpen, removeFromBag } = useStorefront();

  if (!bagOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50">
      <button
        type="button"
        className="animate-in fade-in absolute inset-0 bg-stone-950/40 duration-300 ease-out motion-reduce:animate-none"
        aria-label="Close bag"
        onClick={() => setBagOpen(false)}
      />
      <aside className="animate-in slide-in-from-right bg-background absolute inset-y-0 right-0 flex w-[min(100%,24rem)] flex-col shadow-xl duration-300 ease-out motion-reduce:animate-none">
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
          <h2 className="font-display text-2xl text-stone-900">Shopping bag</h2>
          <button
            type="button"
            aria-label="Close bag"
            className="p-2"
            onClick={() => setBagOpen(false)}
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-6">
          {bag.length === 0 ? (
            <p className="text-sm leading-relaxed text-stone-600">
              Your bag is empty. Explore collections or save pieces to your
              wishlist while browsing.
            </p>
          ) : (
            <ul className="space-y-4">
              {bag.map((item) => (
                <li
                  key={`${item.slug}-${item.size ?? "default"}`}
                  className="flex items-start justify-between gap-3 border-b border-stone-200 pb-4"
                >
                  <div>
                    <Link
                      href={`/products/${item.slug}`}
                      className="font-display text-lg text-stone-900"
                      onClick={() => setBagOpen(false)}
                    >
                      {item.name}
                    </Link>
                    {item.size ? (
                      <p className="text-xs tracking-wide text-stone-500 uppercase">
                        Size {item.size}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    className="text-xs tracking-[0.16em] text-stone-500 uppercase"
                    onClick={() => removeFromBag(item.slug)}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="space-y-3 border-t border-stone-200 px-5 py-5">
          <p className="text-xs leading-relaxed text-stone-500">
            Checkout and payment are not available yet. Your selections are
            saved on this device only.
          </p>
          <Link
            href={UTILITY_LINKS.bag}
            onClick={() => setBagOpen(false)}
            className="bg-primary text-primary-foreground block px-4 py-3 text-center text-xs tracking-[0.18em] uppercase transition-opacity duration-200 ease-out hover:opacity-90 motion-reduce:transition-none"
          >
            View bag
          </Link>
        </div>
      </aside>
    </div>
  );
}
