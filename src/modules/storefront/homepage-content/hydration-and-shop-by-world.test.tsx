// @vitest-environment jsdom
import { act } from "react";
import { renderToString } from "react-dom/server";
import { createRoot, hydrateRoot } from "react-dom/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/notifications/toast-provider";
import { HomeHero } from "@/components/storefront/home/hero";
import { ReelShowcase } from "@/components/storefront/home/reel-showcase";
import { AtelierSection } from "@/components/storefront/home/atelier";
import { BrandExperience } from "@/components/storefront/home/brand-experience";
import { CategoryCardVisual } from "@/components/storefront/home/category-card-visual";
import { CategoryShowcase } from "@/components/storefront/home/category-showcase";
import { NewArrivalsSection } from "@/components/storefront/home/new-arrivals";
import { SiteFooter } from "@/components/storefront/site-footer";
import { SiteHeader } from "@/components/storefront/site-header";
import { OpeningLoader } from "@/components/storefront/opening-loader";
import { StoreProvider } from "@/components/storefront/store-provider";
import { UtilityBar } from "@/components/storefront/utility-bar";
import { STOREFRONT_CATEGORIES } from "@/modules/storefront/catalog/categories";
import { HERO_SLIDES } from "@/modules/storefront/home/hero-slides";
import { REEL_SLIDES } from "@/modules/storefront/home/reels";
import {
  SLOT_KEY_BRAND_INTRODUCTION,
  SLOT_KEY_JUST_FROM_ATELIER,
  SLOT_KEY_PRIVATE_APPOINTMENTS,
  TEMPLATE_STUDY_DEFAULT_SLOT_KEYS,
} from "@/modules/storefront/homepage-content/constants";
import { getDefaultSeedBySlotKey } from "@/modules/storefront/homepage-content/defaults";
import { defaultSeedToStorefrontSlot } from "@/modules/storefront/homepage-content/dto";

vi.mock("@/modules/identity/auth-actions", () => ({
  signOutAction: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
}));

async function assertCleanHydration(tree: React.ReactElement) {
  const html = renderToString(tree);
  const container = document.createElement("div");
  container.innerHTML = html;
  document.body.appendChild(container);

  const errors: string[] = [];
  const origError = console.error;
  console.error = (...args: unknown[]) => {
    errors.push(args.map(String).join(" "));
  };

  try {
    let root: ReturnType<typeof hydrateRoot>;
    await act(async () => {
      root = hydrateRoot(container, tree, {
        onRecoverableError: (err) => errors.push(String(err)),
      });
    });
    await act(async () => {
      root!.unmount();
    });
  } finally {
    console.error = origError;
    container.remove();
  }

  expect(errors).toEqual([]);
  return html;
}

describe("homepage hydration & Shop by World Coming Soon", () => {
  const reactEnv = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
  let previousActEnv: boolean | undefined;

  beforeAll(() => {
    previousActEnv = reactEnv.IS_REACT_ACT_ENVIRONMENT;
    reactEnv.IS_REACT_ACT_ENVIRONMENT = true;
  });

  afterAll(() => {
    reactEnv.IS_REACT_ACT_ENVIRONMENT = previousActEnv;
  });

  it("hydrates CategoryShowcase, NewArrivalsSection, AtelierSection, and BrandExperience cleanly without mismatches", async () => {
    const banner = defaultSeedToStorefrontSlot(
      getDefaultSeedBySlotKey(SLOT_KEY_JUST_FROM_ATELIER),
    );
    const templates = TEMPLATE_STUDY_DEFAULT_SLOT_KEYS.map((key) =>
      defaultSeedToStorefrontSlot(getDefaultSeedBySlotKey(key)),
    );
    const appointments = defaultSeedToStorefrontSlot(
      getDefaultSeedBySlotKey(SLOT_KEY_PRIVATE_APPOINTMENTS),
    );
    const brand = defaultSeedToStorefrontSlot(
      getDefaultSeedBySlotKey(SLOT_KEY_BRAND_INTRODUCTION),
    );

    const htmlEmpty = await assertCleanHydration(
      <StoreProvider detectedCountryCode={null}>
        <CategoryShowcase />
        <NewArrivalsSection
          published={[]}
          banner={banner}
          templatePreviewItems={templates}
        />
        <AtelierSection content={appointments} />
        <BrandExperience content={brand} />
      </StoreProvider>,
    );

    expect(htmlEmpty).toContain("Shop by world");
    expect(htmlEmpty).toContain("Coming Soon");
    expect(htmlEmpty).toContain("Luxury Prèt");
    expect(htmlEmpty).toContain("Formals");
    expect(htmlEmpty).toContain("Bridals");
    expect(htmlEmpty).toContain("Mini-Me");
    expect(htmlEmpty).toContain("Home");
    expect(htmlEmpty).toContain('href="/collections/luxury-pret"');
    expect(htmlEmpty).toContain("Editorial Kaftan Study");
    expect(htmlEmpty).toContain("Formal Panel Study");
    expect(htmlEmpty).toContain("Bridal Veil Study");

    const htmlPublished = await assertCleanHydration(
      <StoreProvider detectedCountryCode={null}>
        <NewArrivalsSection
          published={[
            {
              slug: "noor-silk-kaftan",
              name: "Noor Silk Kaftan",
              categorySlug: "luxury-pret",
              fabric: "Pure Silk",
              description: "Hand-embroidered silk ensemble",
              sizes: ["S", "M"],
              pricing: { kind: "fixed", amountLabel: "PKR 28,000" },
              pricePaisa: "2800000",
              availability: "available",
              imageTone: "ivory",
              relatedSlugs: [],
              images: [
                {
                  id: "img_1",
                  alt: "Noor Silk Kaftan",
                  isPrimary: true,
                  srcWebp: "/api/media/noor/webp",
                  srcAvif: "/api/media/noor/avif",
                },
              ],
              isDemoFixture: false,
            },
          ]}
          banner={banner}
          templatePreviewItems={templates}
        />
      </StoreProvider>,
    );

    expect(htmlPublished).toContain("Noor Silk Kaftan");
    expect(htmlPublished).not.toContain("A closer look at what");
  });

  it("preserves category images when available and falls back cleanly on image error", async () => {
    const category = {
      ...STOREFRONT_CATEGORIES[1]!,
      image: {
        srcWebp: "/categories/luxury-pret.webp",
        srcAvif: "/categories/luxury-pret.avif",
        alt: "Luxury Prèt Showcase",
      },
    };

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<CategoryCardVisual category={category} />);
    });

    const img = container.querySelector("img");
    expect(img).not.toBeNull();
    expect(img?.getAttribute("src")).toBe("/categories/luxury-pret.webp");

    await act(async () => {
      img?.dispatchEvent(new Event("error"));
    });

    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toContain("Coming Soon");
    expect(container.textContent).toContain(category.name);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("hydrates HomeHero, ReelShowcase, and storefront chrome with matching accessibility IDs and zero errors", async () => {
    const previousMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    const viewer = {
      authenticated: false,
      displayName: null,
      showAdminLink: false,
    };

    try {
      const html = await assertCleanHydration(
        <ToastProvider>
          <StoreProvider detectedCountryCode={null}>
            <OpeningLoader />
            <UtilityBar viewer={viewer} />
            <SiteHeader />
            <main>
              <HomeHero slides={HERO_SLIDES} />
              <ReelShowcase slides={REEL_SLIDES} />
            </main>
            <SiteFooter viewer={viewer} />
          </StoreProvider>
        </ToastProvider>,
      );

      expect(html).not.toContain("Visit the atelier");
      expect(html).not.toContain('aria-labelledby="_R_');
      const heroLabelMatch = html.match(
        /aria-labelledby="(hero-carousel-label-[^"]+)"/,
      );
      expect(heroLabelMatch?.[1]).toBeTruthy();
      expect(html).toContain(`id="${heroLabelMatch?.[1]}"`);
    } finally {
      window.matchMedia = previousMatchMedia;
    }
  });
});
