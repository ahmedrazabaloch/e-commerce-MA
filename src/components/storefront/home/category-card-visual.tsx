"use client";

import { useState } from "react";
import {
  ComingSoonPanel,
  toneFromCategoryPanelTone,
} from "@/components/storefront/coming-soon-panel";
import type { StorefrontCategory } from "@/modules/storefront/catalog/types";

/**
 * Renders a category image cleanly when provided, falling back automatically
 * to the branded Coming Soon placeholder if an image fails to load.
 */
export function CategoryCardVisual({
  category,
}: {
  category: StorefrontCategory;
}) {
  const [imageError, setImageError] = useState(false);

  if (category.image?.srcWebp && !imageError) {
    const tone = toneFromCategoryPanelTone(category.panelTone);
    const captionTextClass =
      tone === "ESPRESSO" ? "text-[#f7f3ed]" : "text-[#30251f]";
    const overlayClass =
      tone === "ESPRESSO"
        ? "from-[#30251f]/85 via-[#30251f]/35 to-transparent"
        : "from-[#f7f3ed]/90 via-[#f7f3ed]/45 to-transparent";

    return (
      <div className="relative flex aspect-[3/4] w-full items-end overflow-hidden border border-[#dfd5c6] bg-[#efe7dc] transition-transform duration-500 group-hover:-translate-y-1">
        <picture className="absolute inset-0">
          {category.image.srcAvif ? (
            <source srcSet={category.image.srcAvif} type="image/avif" />
          ) : null}
          <img
            src={category.image.srcWebp}
            alt={category.image.alt?.trim() || category.name}
            className="h-full w-full object-cover"
            loading="lazy"
            onError={() => setImageError(true)}
          />
        </picture>
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t ${overlayClass}`}
        />
        <div className={`relative z-10 w-full p-5 md:p-6 ${captionTextClass}`}>
          <h3 className="font-display text-2xl">{category.name}</h3>
          <p className="mt-2 text-xs opacity-80">{category.tagline}</p>
        </div>
      </div>
    );
  }

  return (
    <ComingSoonPanel
      variant="category-card"
      tone={toneFromCategoryPanelTone(category.panelTone)}
      categorySlug={category.slug}
      eyebrow="Coming Soon"
      heading={category.name}
      description={category.tagline}
      className="transition-transform duration-500 group-hover:-translate-y-1"
    />
  );
}
