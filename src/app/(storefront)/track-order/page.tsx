import type { Metadata } from "next";
import { ContentPage } from "@/components/storefront/content-page";
import {
  NOINDEX_NOFOLLOW,
  buildPageMetadata,
} from "@/modules/storefront/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Track Order",
  description:
    "Order tracking will connect to fulfilled orders once checkout and fulfillment services are live. No order lookup is performed from this screen yet.",
  pathname: "/track-order",
  robots: NOINDEX_NOFOLLOW,
});

export default function TrackOrderPage() {
  return (
    <ContentPage
      eyebrow="Track order"
      title="Order status"
      description="Tracking will connect to fulfilled orders once checkout and fulfillment services are live. No order lookup is performed from this screen yet."
    >
      <form className="bg-card grid max-w-xl gap-5 border border-stone-200 p-6 md:p-8">
        <label className="flex flex-col gap-2 text-sm text-stone-700">
          Order number
          <input
            name="orderNumber"
            className="border border-stone-300 bg-transparent px-3 py-2 outline-none focus:border-stone-900"
            placeholder="e.g. MA-0000"
          />
        </label>
        <label className="flex flex-col gap-2 text-sm text-stone-700">
          Email used at purchase
          <input
            type="email"
            name="email"
            className="border border-stone-300 bg-transparent px-3 py-2 outline-none focus:border-stone-900"
          />
        </label>
        <button
          type="button"
          className="bg-primary text-primary-foreground px-5 py-3 text-xs tracking-[0.18em] uppercase"
        >
          Check status (coming soon)
        </button>
        <p className="text-xs text-stone-500">
          Checkout is not implemented. This page is a customer-facing shell for
          future tracking.
        </p>
      </form>
    </ContentPage>
  );
}
