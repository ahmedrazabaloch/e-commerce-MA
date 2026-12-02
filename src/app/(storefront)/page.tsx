import { AtelierSection } from "@/components/storefront/home/atelier";
import { BrandExperience } from "@/components/storefront/home/brand-experience";
import { CategoryShowcase } from "@/components/storefront/home/category-showcase";
import { CustomOrderSection } from "@/components/storefront/home/custom-order";
import { HomeHero } from "@/components/storefront/home/hero";
import { NewArrivalsSection } from "@/components/storefront/home/new-arrivals";
import { ReelShowcase } from "@/components/storefront/home/reel-showcase";
import { getNewArrivals } from "@/modules/storefront/catalog/products";
import { getDemoPreviewProducts } from "@/modules/storefront/demo/catalog";

export default async function HomePage() {
  const published = await getNewArrivals(8);
  const demoPreview = getDemoPreviewProducts();

  return (
    <>
      <HomeHero />
      <CategoryShowcase />
      <NewArrivalsSection published={published} demoPreview={demoPreview} />
      <ReelShowcase />
      <CustomOrderSection />
      <AtelierSection />
      <BrandExperience />
    </>
  );
}
