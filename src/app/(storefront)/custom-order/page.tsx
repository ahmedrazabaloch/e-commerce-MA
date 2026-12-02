import type { Metadata } from "next";
import { ContentPage } from "@/components/storefront/content-page";

export const metadata: Metadata = {
  title: "Custom Order",
};

type PageProps = {
  searchParams: Promise<{ ref?: string }>;
};

export default async function CustomOrderPage({ searchParams }: PageProps) {
  const { ref } = await searchParams;

  return (
    <ContentPage
      eyebrow="Custom Order"
      title="Request a bespoke piece."
      description="Tell us about your occasion, preferred fabrics, and timeline. This form captures interest only — payment and production confirmation happen with our team offline."
    >
      <form className="grid max-w-2xl gap-5 border border-stone-200 bg-[#f3eee5] p-6 md:p-8">
        {ref ? (
          <p className="text-xs tracking-[0.16em] text-amber-900 uppercase">
            Reference preview: {ref}
          </p>
        ) : null}
        <label className="flex flex-col gap-2 text-sm text-stone-700">
          Full name
          <input
            required
            name="name"
            className="border border-stone-300 bg-transparent px-3 py-2 outline-none focus:border-stone-900"
          />
        </label>
        <label className="flex flex-col gap-2 text-sm text-stone-700">
          Email
          <input
            required
            type="email"
            name="email"
            className="border border-stone-300 bg-transparent px-3 py-2 outline-none focus:border-stone-900"
          />
        </label>
        <label className="flex flex-col gap-2 text-sm text-stone-700">
          Phone
          <input
            name="phone"
            className="border border-stone-300 bg-transparent px-3 py-2 outline-none focus:border-stone-900"
          />
        </label>
        <label className="flex flex-col gap-2 text-sm text-stone-700">
          Occasion & notes
          <textarea
            required
            name="notes"
            rows={5}
            className="border border-stone-300 bg-transparent px-3 py-2 outline-none focus:border-stone-900"
            placeholder="Fabric preferences, embroidery mood, date needed…"
          />
        </label>
        <button
          type="button"
          className="bg-stone-900 px-5 py-3 text-xs tracking-[0.18em] text-[#f7f3ec] uppercase"
        >
          Submit request (coming soon)
        </button>
        <p className="text-xs text-stone-500">
          Submission is intentionally disabled until the custom-order service is
          implemented. No order is placed from this page.
        </p>
      </form>
    </ContentPage>
  );
}
