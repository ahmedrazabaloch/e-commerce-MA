import type { Metadata } from "next";
import Link from "next/link";
import { ContentPage } from "@/components/storefront/content-page";
import { buildPageMetadata } from "@/modules/storefront/seo/metadata";

const DESCRIPTION =
  "Visit our Karachi atelier for private appointments, bridal consultations, and fabric selection. Walk-ins are limited — booking helps us prepare for your visit.";

export const metadata: Metadata = buildPageMetadata({
  title: "The Atelier",
  description: DESCRIPTION,
  pathname: "/atelier",
});

export default function AtelierPage() {
  return (
    <ContentPage
      eyebrow="The Atelier"
      title="Where the work happens."
      description={DESCRIPTION}
    >
      <div className="grid gap-6 md:grid-cols-[1.1fr_0.9fr]">
        <div className="bg-card space-y-4 border border-stone-200 p-8">
          <h2 className="font-display text-2xl">Studio hours</h2>
          <ul className="space-y-2 text-sm text-stone-600">
            <li>Monday – Saturday · 11:00 – 19:00</li>
            <li>Sunday · Closed</li>
          </ul>
          <Link
            href="/book-appointment"
            className="bg-primary text-primary-foreground inline-flex px-5 py-3 text-xs tracking-[0.18em] uppercase"
          >
            Book appointment
          </Link>
        </div>
        <div className="bg-primary text-primary-foreground p-8">
          <p className="text-[0.65rem] tracking-[0.24em] uppercase opacity-70">
            Address
          </p>
          <p className="font-display mt-4 text-3xl leading-snug">
            7-C Lane 6
            <br />
            DHA Phase 6, Bukhari Commercial
            <br />
            Karachi, Pakistan
          </p>
          <a
            href="tel:+923452072828"
            className="mt-6 inline-block text-sm tracking-wide"
          >
            +92 345 2072828
          </a>
        </div>
      </div>
    </ContentPage>
  );
}
