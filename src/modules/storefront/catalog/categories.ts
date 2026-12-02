import type { StorefrontCategory } from "@/modules/storefront/catalog/types";

export const STOREFRONT_CATEGORIES: StorefrontCategory[] = [
  {
    slug: "new-arrivals",
    name: "New Arrivals",
    tagline: "Fresh silhouettes from the atelier",
    href: "/collections/new-arrivals",
    panelTone: "blush",
  },
  {
    slug: "luxury-pret",
    name: "Luxury Prèt",
    tagline: "Refined ready-to-wear for considered days",
    href: "/collections/luxury-pret",
    panelTone: "sand",
  },
  {
    slug: "formals",
    name: "Formals",
    tagline: "Occasion dressing with quiet drama",
    href: "/collections/formals",
    panelTone: "ink",
  },
  {
    slug: "bridals",
    name: "Bridals",
    tagline: "Couture bridal and trousseau pieces",
    href: "/collections/bridals",
    panelTone: "ivory",
  },
  {
    slug: "mini-me",
    name: "Mini-Me",
    tagline: "Thoughtful luxury for little ones",
    href: "/collections/mini-me",
    panelTone: "rose",
  },
  {
    slug: "home",
    name: "Home",
    tagline: "Textiles that soften living spaces",
    href: "/collections/home",
    panelTone: "sage",
  },
];

export function getCategoryBySlug(
  slug: string,
): StorefrontCategory | undefined {
  return STOREFRONT_CATEGORIES.find((category) => category.slug === slug);
}
