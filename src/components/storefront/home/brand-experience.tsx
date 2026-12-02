import Link from "next/link";
import { HomepageVisualSlot } from "@/components/storefront/coming-soon-panel";
import type { StorefrontHomepageContentSlot } from "@/modules/storefront/homepage-content/dto";

type BrandExperienceProps = {
  content: StorefrontHomepageContentSlot;
};

export function BrandExperience({ content }: BrandExperienceProps) {
  return (
    <section className="bg-secondary border-t border-stone-200">
      <div
        className={
          content.isEnabled
            ? "mx-auto grid max-w-7xl gap-10 px-4 py-20 md:grid-cols-2 md:items-center md:px-8 md:py-28"
            : "mx-auto max-w-7xl px-4 py-20 md:px-8 md:py-28"
        }
      >
        {content.isEnabled ? (
          <div className="order-2 md:order-1">
            <HomepageVisualSlot slot={content} variant="brand-dark" />
          </div>
        ) : null}
        <div className="order-1 space-y-5 md:order-2">
          <p className="text-muted-foreground text-[0.7rem] tracking-[0.28em] uppercase">
            {content.eyebrow ?? "Brand experience"}
          </p>
          <h2 className="font-display text-4xl text-stone-900 md:text-5xl">
            {content.title ?? "Mehmooda Aftab"}
          </h2>
          <p className="text-sm leading-relaxed text-stone-600">
            {content.description ??
              "We design for women who want presence without spectacle — pure fabrics, dimensional handwork, and finishing that respects the wearer. From festive ensembles to home textiles, every piece is shaped in our Karachi atelier."}
          </p>
          <Link
            href="/about"
            className="inline-flex text-xs tracking-[0.2em] text-stone-800 uppercase underline-offset-4 hover:underline"
          >
            Read our story
          </Link>
        </div>
      </div>
    </section>
  );
}
