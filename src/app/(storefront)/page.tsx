import type { Metadata } from "next";
import { AtelierSection } from "@/components/storefront/home/atelier";
import { BrandExperience } from "@/components/storefront/home/brand-experience";
import { CategoryShowcase } from "@/components/storefront/home/category-showcase";
import { CustomOrderSection } from "@/components/storefront/home/custom-order";
import { HomeHero } from "@/components/storefront/home/hero";
import { NewArrivalsSection } from "@/components/storefront/home/new-arrivals";
import { ReelShowcase } from "@/components/storefront/home/reel-showcase";
import { getPrismaClient } from "@/lib/db";
import {
  createStorefrontCachedReader,
  STOREFRONT_TAG_CATALOG,
  STOREFRONT_TAG_CONTENT,
  STOREFRONT_TAG_HERO,
  STOREFRONT_TAG_REELS,
} from "@/modules/storefront/cache";
import { getNewArrivals } from "@/modules/storefront/catalog/products";
import { resolveStorefrontHeroSlides } from "@/modules/storefront/hero/resolve-storefront-hero";
import { resolveStorefrontHomepageContent } from "@/modules/storefront/homepage-content/resolve-storefront-content";
import { resolveStorefrontReels } from "@/modules/storefront/reels/resolve-storefront-reels";
import { buildPageMetadata } from "@/modules/storefront/seo/metadata";
import { SITE_NAME } from "@/modules/storefront/seo/site";

/** Always render fresh per-request chrome & Flight payloads while reading tagged cached storefront data. */
export const dynamic = "force-dynamic";

const getCachedHomeNewArrivals = createStorefrontCachedReader(
  ["storefront-home-new-arrivals-8"],
  [STOREFRONT_TAG_CATALOG],
  () => getNewArrivals(8),
);
const getCachedHomeHeroSlides = createStorefrontCachedReader(
  ["storefront-home-hero-slides"],
  [STOREFRONT_TAG_HERO],
  () => resolveStorefrontHeroSlides(getPrismaClient()),
);
const getCachedHomeReels = createStorefrontCachedReader(
  ["storefront-home-reels"],
  [STOREFRONT_TAG_REELS],
  () => resolveStorefrontReels(getPrismaClient()),
);
const getCachedHomeContent = createStorefrontCachedReader(
  ["storefront-home-content"],
  [STOREFRONT_TAG_CONTENT],
  () => resolveStorefrontHomepageContent(getPrismaClient()),
);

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
  const [published, hero, reels, content] = await Promise.all([
    getCachedHomeNewArrivals(),
    getCachedHomeHeroSlides(),
    getCachedHomeReels(),
    getCachedHomeContent(),
  ]);

  return (
    <>
      <HomeHero slides={hero.slides} />
      <CategoryShowcase />
      <NewArrivalsSection
        published={published}
        banner={content.justFromAtelier}
        templatePreviewItems={content.templatePreviewItems}
      />
      <ReelShowcase slides={reels.slides} />
      <CustomOrderSection />
      <AtelierSection content={content.privateAppointments} />
      <BrandExperience content={content.brandIntroduction} />
    </>
  );
}
