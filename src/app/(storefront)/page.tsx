import type { Metadata } from "next";
import { AtelierSection } from "@/components/storefront/home/atelier";
import { BrandExperience } from "@/components/storefront/home/brand-experience";
import { CategoryShowcase } from "@/components/storefront/home/category-showcase";
import { CustomOrderSection } from "@/components/storefront/home/custom-order";
import { HomeHero } from "@/components/storefront/home/hero";
import { NewArrivalsSection } from "@/components/storefront/home/new-arrivals";
import { ReelShowcase } from "@/components/storefront/home/reel-showcase";
import { getPrismaClient } from "@/lib/db";
import { getNewArrivals } from "@/modules/storefront/catalog/products";
import { getDemoPreviewProducts } from "@/modules/storefront/demo/catalog";
import { resolveStorefrontHeroSlides } from "@/modules/storefront/hero/resolve-storefront-hero";
import { buildPageMetadata } from "@/modules/storefront/seo/metadata";
import { SITE_NAME } from "@/modules/storefront/seo/site";

const homeDescription =
  "Luxury prêt, formals, bridals, mini-me, and home textiles from a Karachi atelier — embroidery with restraint, silhouettes with presence.";

export const metadata: Metadata = {
  ...buildPageMetadata({
    title: SITE_NAME,
    description: homeDescription,
    pathname: "/",
  }),
  title: {
    absolute: SITE_NAME,
  },
};

export default async function HomePage() {
  const prisma = getPrismaClient();
  const [published, demoPreview, hero] = await Promise.all([
    getNewArrivals(8),
    Promise.resolve(getDemoPreviewProducts()),
    resolveStorefrontHeroSlides(prisma),
  ]);

  return (
    <>
      <HomeHero slides={hero.slides} />
      <CategoryShowcase />
      <NewArrivalsSection published={published} demoPreview={demoPreview} />
      <ReelShowcase />
      <CustomOrderSection />
      <AtelierSection />
      <BrandExperience />
    </>
  );
}
