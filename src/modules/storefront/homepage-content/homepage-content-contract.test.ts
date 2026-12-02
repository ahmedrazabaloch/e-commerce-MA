import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ADMIN_NAV } from "@/components/admin/nav";
import { HOMEPAGE_CONTENT_DEFAULT_SEEDS } from "@/modules/storefront/homepage-content/defaults";

function readSrc(...parts: string[]): string {
  return fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");
}

describe("homepage content CMS and Coming Soon contracts", () => {
  it("registers /admin/homepage/content and enforces admin.homepage.manage + MFA page access", () => {
    const nav = readSrc("src/components/admin/nav.ts");
    const page = readSrc("src/app/(admin)/admin/homepage/content/page.tsx");
    const actions = readSrc("src/modules/storefront/homepage-content/actions.ts");
    const adminRoute = readSrc(
      "src/app/api/admin/homepage/content/[itemId]/[variant]/route.ts",
    );
    const publicRoute = readSrc(
      "src/app/api/media/homepage-content/[itemId]/[variant]/route.ts",
    );

    expect(nav).toContain('href: "/admin/homepage/content"');
    expect(
      ADMIN_NAV.some((item) => item.href === "/admin/homepage/content"),
    ).toBe(true);
    expect(page).toContain("requireAdminHomepagePageAccess");
    expect(page).toContain("HomepageContentManager");

    expect(actions).toContain("authorizeHomepageAdmin");
    expect(actions).toContain("consumeRateLimit");
    expect(actions).toContain('revalidatePath("/")');
    expect(actions).not.toContain("actorUserId: formData");

    expect(adminRoute).toContain("authorizeHomepageAdmin");
    expect(adminRoute).toContain("allowPrivate: true");
    expect(publicRoute).toContain("allowPrivate: false");
    expect(publicRoute).toContain('variant === "original"');
  });

  it("removes demo fixtures from homepage while keeping template cards non-clickable and defaults exact", () => {
    const homePage = readSrc("src/app/(storefront)/page.tsx");
    const newArrivals = readSrc(
      "src/components/storefront/home/new-arrivals.tsx",
    );
    const atelier = readSrc("src/components/storefront/home/atelier.tsx");
    const brandExperience = readSrc(
      "src/components/storefront/home/brand-experience.tsx",
    );

    expect(homePage).not.toContain("getDemoPreviewProducts");
    expect(homePage).toContain("resolveStorefrontHomepageContent");
    expect(newArrivals).not.toContain("demoPreview");
    expect(newArrivals).not.toContain("DEMO_CATALOG_DISCLAIMER");
    expect(newArrivals).toContain("ProductCard");
    expect(newArrivals).toContain('variant="atelier-banner"');
    expect(newArrivals).toContain('variant="study-card"');

    // Study preview cards stay non-clickable showcase articles on `/`
    const templateLoopStart = newArrivals.indexOf(
      "templatePreviewItems.map((card)",
    );
    expect(templateLoopStart).toBeGreaterThan(-1);
    expect(newArrivals.slice(templateLoopStart)).not.toContain("<Link");
    expect(newArrivals.slice(templateLoopStart)).not.toContain("href=");

    // Exact approved card spelling ("Formal Panel Study" with one n)
    const templateDefaults = HOMEPAGE_CONTENT_DEFAULT_SEEDS.filter(
      (seed) => seed.sectionKey === "TEMPLATE_PREVIEW",
    );
    expect(templateDefaults.map((seed) => seed.title)).toEqual([
      "Editorial Kaftan Study",
      "Formal Panel Study",
      "Bridal Veil Study",
    ]);

    // Private Appointments preserves address in left column and existing CTAs
    expect(atelier).toContain('href="/book-appointment"');
    expect(atelier).toContain('href="/atelier"');
    expect(atelier).toContain("ATELIER_ADDRESS_LINE_1");
    expect(atelier).toContain('variant="appointments-card"');

    // Brand Introduction preserves story link and dark Coming Soon panel with quote
    expect(brandExperience).toContain('href="/about"');
    expect(brandExperience).toContain('variant="brand-dark"');
    const brandDefault = HOMEPAGE_CONTENT_DEFAULT_SEEDS.find(
      (seed) => seed.sectionKey === "BRAND_INTRODUCTION",
    );
    expect(brandDefault?.supportingText).toBe(
      "Embroidery with intention.\nLuxury without noise.",
    );

    // Shop by World uses Coming Soon placeholder system while preserving category links
    const categoryShowcase = readSrc(
      "src/components/storefront/home/category-showcase.tsx",
    );
    expect(categoryShowcase).toContain('variant="category-card"');
    expect(categoryShowcase).toContain("STOREFRONT_CATEGORIES");
    expect(categoryShowcase).toContain("href={category.href}");
    expect(categoryShowcase).toContain("CategoryCardVisual");
  });
});
