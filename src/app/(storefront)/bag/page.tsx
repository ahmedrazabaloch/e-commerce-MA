"use client";

import Link from "next/link";
import { ContentPage } from "@/components/storefront/content-page";
import { useStorefront } from "@/components/storefront/store-provider";

export default function BagPage() {
  const { bag, removeFromBag } = useStorefront();

  return (
    <ContentPage
      eyebrow="Shopping bag"
      title="Your bag"
      description="Items saved here stay on this device. Checkout and payment are not available yet."
    >
      {bag.length === 0 ? (
        <div className="border border-stone-200 bg-[#f3eee5] p-8">
          <p className="text-sm text-stone-600">Your bag is empty.</p>
          <Link
            href="/collections/new-arrivals"
            className="mt-4 inline-flex text-xs tracking-[0.18em] uppercase underline-offset-4 hover:underline"
          >
            Browse new arrivals
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-stone-200 border border-stone-200 bg-[#f3eee5]">
          {bag.map((item) => (
            <li
              key={`${item.slug}-${item.size ?? "default"}`}
              className="flex items-center justify-between gap-4 px-5 py-4"
            >
              <div>
                <Link
                  href={`/products/${item.slug}`}
                  className="font-display text-xl text-stone-900"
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
                className="text-xs tracking-[0.16em] uppercase"
                onClick={() => removeFromBag(item.slug)}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </ContentPage>
  );
}
