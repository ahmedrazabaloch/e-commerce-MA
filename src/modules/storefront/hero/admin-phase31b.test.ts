import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function readSrc(...parts: string[]): string {
  return fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");
}

describe("homepage hero Phase 3.1B admin and storefront contracts", () => {
  it("registers Hero Slides nav and homepage-managed page guard", () => {
    const nav = readSrc("src/components/admin/nav.ts");
    const page = readSrc("src/app/(admin)/admin/homepage/hero/page.tsx");
    const layout = readSrc("src/app/(admin)/admin/layout.tsx");
    const pageAccess = readSrc("src/modules/storefront/hero/page-access.ts");

    expect(nav).toContain('href: "/admin/homepage/hero"');
    expect(nav).toContain('label: "Hero Slides"');
    expect(page).toContain("requireAdminHomepagePageAccess");
    expect(page).toContain("HeroSlidesManager");
    expect(pageAccess).toContain("authorizeHomepageAdmin");
    expect(pageAccess).toContain('"admin.access"');
    expect(layout).toContain("requireAdminShellPageAccess");
    expect(layout).not.toContain("requireAdminCatalogPageAccess");
  });

  it("keeps server actions on homepage.manage without client actor fields", () => {
    const actions = readSrc("src/modules/storefront/hero/actions.ts");
    expect(actions).toContain("authorizeHomepageAdmin");
    expect(actions).toContain("HERO_IMAGE_MAX_BYTES");
    expect(actions).toContain("12 MB");
    expect(actions).not.toContain("admin.catalog.manage");
    expect(actions).not.toMatch(/actorUserId\s*[:=]\s*formData/);
    expect(actions).not.toMatch(/role\s*[:=]\s*formData/);
  });

  it("preserves HeroCarousel behaviour and wires storefront fallback resolver", () => {
    const home = readSrc("src/app/(storefront)/page.tsx");
    const hero = readSrc("src/components/storefront/home/hero.tsx");
    const carousel = readSrc(
      "src/components/storefront/home/hero-carousel.tsx",
    );
    const resolver = readSrc(
      "src/modules/storefront/hero/resolve-storefront-hero.ts",
    );

    expect(home).toContain("resolveStorefrontHeroSlides");
    expect(home).toContain("<HomeHero slides={hero.slides} />");
    expect(hero).toContain("slides: readonly HeroSlide[]");
    expect(carousel).toContain("HERO_AUTOPLAY_MS");
    expect(carousel).toContain("prefers-reduced-motion");
    expect(carousel).toContain("onMouseEnter");
    expect(resolver).toContain("HERO_SLIDES");
    expect(resolver).toContain("awaitingImport");
    expect(resolver).toContain("schemaReady");
  });

  it("ships Phase 3.1C demo import tooling without auto-activating operator DBs", () => {
    const scriptsDir = path.join(process.cwd(), "scripts");
    const names = fs.existsSync(scriptsDir) ? fs.readdirSync(scriptsDir) : [];
    expect(names).toContain("import-homepage-hero-demo.ts");

    const importScript = readSrc("scripts/import-homepage-hero-demo.ts");
    const packageJson = readSrc("package.json");
    expect(importScript).toContain("--apply");
    expect(importScript).toContain("--dry-run");
    expect(importScript).toContain("--repair");
    expect(importScript).toContain("--actor-user-id");
    expect(packageJson).toContain('"homepage:hero:import-demo"');
    expect(packageJson).not.toMatch(
      /"homepage:hero:import-demo":\s*"[^"]*--apply/,
    );
  });
});
