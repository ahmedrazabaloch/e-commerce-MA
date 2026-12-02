import Link from "next/link";
import { HomepageVisualSlot } from "@/components/storefront/coming-soon-panel";
import {
  ATELIER_ADDRESS_LINE_1,
  ATELIER_ADDRESS_LINE_2,
} from "@/modules/storefront/homepage-content/defaults";
import type { StorefrontHomepageContentSlot } from "@/modules/storefront/homepage-content/dto";

type AtelierSectionProps = {
  content: StorefrontHomepageContentSlot;
};

export function AtelierSection({ content }: AtelierSectionProps) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-20 md:px-8 md:py-28">
      <div
        className={
          content.isEnabled
            ? "bg-background grid items-center gap-8 border border-stone-200 p-8 md:grid-cols-[1.1fr_0.9fr] md:p-12"
            : "bg-background border border-stone-200 p-8 md:p-12"
        }
      >
        <div className="space-y-5">
          <p className="text-muted-foreground text-[0.7rem] tracking-[0.28em] uppercase">
            {content.eyebrow ?? "The Atelier"}
          </p>
          <h2 className="font-display text-4xl text-stone-900 md:text-5xl">
            {content.title ?? "Private appointments in Karachi."}
          </h2>
          <p className="max-w-lg text-sm leading-relaxed text-stone-600">
            {content.description ??
              "Visit by appointment for fittings, bridal consultations, and fabric selections. Booking confirms interest — final scheduling is coordinated by our client care team."}
          </p>
          <p className="border-l border-stone-300 pl-3.5 text-xs leading-relaxed text-stone-600">
            <span className="text-muted-foreground tracking-[0.18em] uppercase">
              Atelier Address
            </span>
            <br />
            <span className="text-stone-800">
              {ATELIER_ADDRESS_LINE_1} · {ATELIER_ADDRESS_LINE_2}
            </span>
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/book-appointment"
              className="bg-primary text-primary-foreground px-6 py-3 text-xs tracking-[0.2em] uppercase"
            >
              Book appointment
            </Link>
            <Link
              href="/atelier"
              className="border border-stone-300 px-6 py-3 text-xs tracking-[0.2em] text-stone-800 uppercase"
            >
              Atelier details
            </Link>
          </div>
        </div>
        {content.isEnabled ? (
          <HomepageVisualSlot slot={content} variant="appointments-card" />
        ) : null}
      </div>
    </section>
  );
}
