import type { Metadata } from "next";
import { ContentPage } from "@/components/storefront/content-page";
import { buildPageMetadata } from "@/modules/storefront/seo/metadata";

const DESCRIPTION =
  "Mehmooda Aftab designs luxury fashion and home textiles with measured embroidery, refined fabrics, and silhouettes meant to be lived in — for celebrations, quiet days, and considered interiors.";

export const metadata: Metadata = buildPageMetadata({
  title: "About Us",
  description: DESCRIPTION,
  pathname: "/about",
});

export default function AboutPage() {
  return (
    <ContentPage
      eyebrow="About Us"
      title="An atelier rooted in Karachi."
      description={DESCRIPTION}
    >
      <div className="grid gap-6 md:grid-cols-2">
        <article className="bg-card border border-stone-200 p-8">
          <h2 className="font-display text-2xl text-stone-900">Our craft</h2>
          <p className="mt-4 text-sm leading-relaxed text-stone-600">
            Each collection balances handwork and wearability. We favour pure
            materials, dimensional detail, and finishing that keeps the wearer
            at the centre of the story.
          </p>
        </article>
        <article className="bg-secondary border border-stone-200 p-8">
          <h2 className="font-display text-2xl text-stone-900">Our house</h2>
          <p className="mt-4 text-sm leading-relaxed text-stone-600">
            From luxury prêt and formals to bridals, mini-me, and home textiles
            — the house is built as a complete wardrobe and living language.
          </p>
        </article>
      </div>
    </ContentPage>
  );
}
