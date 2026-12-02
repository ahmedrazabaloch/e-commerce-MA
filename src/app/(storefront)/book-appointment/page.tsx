import type { Metadata } from "next";
import { ContentPage } from "@/components/storefront/content-page";

export const metadata: Metadata = {
  title: "Book Appointment",
};

export default function BookAppointmentPage() {
  return (
    <ContentPage
      eyebrow="Book appointment"
      title="Reserve atelier time."
      description="Share preferred dates and the purpose of your visit. Our client care team will confirm availability — this page does not finalize bookings automatically."
    >
      <form className="grid max-w-2xl gap-5 border border-stone-200 bg-[#f3eee5] p-6 md:p-8">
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
          Preferred date
          <input
            type="date"
            name="date"
            className="border border-stone-300 bg-transparent px-3 py-2 outline-none focus:border-stone-900"
          />
        </label>
        <label className="flex flex-col gap-2 text-sm text-stone-700">
          Visit purpose
          <select
            name="purpose"
            className="border border-stone-300 bg-transparent px-3 py-2 outline-none focus:border-stone-900"
            defaultValue="bridal"
          >
            <option value="bridal">Bridal consultation</option>
            <option value="fitting">Fitting</option>
            <option value="custom">Custom order</option>
            <option value="general">General visit</option>
          </select>
        </label>
        <button
          type="button"
          className="bg-stone-900 px-5 py-3 text-xs tracking-[0.18em] text-[#f7f3ec] uppercase"
        >
          Request appointment (coming soon)
        </button>
        <p className="text-xs text-stone-500">
          Appointment submission will be enabled when scheduling services are
          connected.
        </p>
      </form>
    </ContentPage>
  );
}
