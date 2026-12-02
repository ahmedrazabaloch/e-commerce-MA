import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MAIN_NAV } from "@/modules/storefront/navigation";

function readFooter(): string {
  return fs.readFileSync(
    path.join(process.cwd(), "src/components/storefront/site-footer.tsx"),
    "utf8",
  );
}

describe("storefront site footer Phase 5 contracts", () => {
  it("uses the approved logo lockup with accessible branding alt text", () => {
    const source = readFooter();
    expect(source).toContain('src="/brand/logo-lockup.png"');
    expect(source).toContain(
      "Mehmooda Aftab — luxury fashion and home textiles",
    );
    expect(source).toContain("width={1407}");
    expect(source).toContain("height={1547}");
    expect(source).not.toContain("/brand/logo.svg");
    expect(source).not.toContain("logo.placeholder.svg");
  });

  it("keeps explore destinations aligned with MAIN_NAV categories", () => {
    const source = readFooter();
    expect(MAIN_NAV.slice(0, 6).map((item) => item.href)).toEqual([
      "/collections/new-arrivals",
      "/collections/luxury-pret",
      "/collections/formals",
      "/collections/bridals",
      "/collections/mini-me",
      "/collections/home",
    ]);
    expect(source).toContain("EXPLORE_NAV");
    expect(source).toContain("MAIN_NAV.slice(0, 6)");
    expect(source).toContain("Book Appointment");
    expect(source).toContain("Track Order");
    expect(source).toContain("Custom Order");
    expect(source).toContain("The Atelier");
    expect(source).toContain("My Account");
    expect(source).toContain("Privacy Policy");
    expect(source).toContain('href="/privacy-policy"');
    expect(source).toContain('label="Sign Out"');
    expect(source).toContain("viewer.authenticated");
    expect(source).toContain("UTILITY_LINKS.bookAppointment");
    expect(source).toContain("UTILITY_LINKS.trackOrder");
    expect(source).toContain("UTILITY_LINKS.account");
    expect(source).toContain('href="/custom-order"');
    expect(source).toContain('href="/atelier"');
  });

  it("preserves approved social destinations and wires the LinkedIn credit", () => {
    const source = readFooter();
    expect(source).toContain('href: "https://instagram.com"');
    expect(source).toContain('href: "https://facebook.com"');
    expect(source).toContain('href: "https://pinterest.com"');
    expect(source).toContain(
      "Crafted in Karachi · Luxury fashion & home textiles",
    );
    expect(source).toContain("Designed & Developed by");
    expect(source).toContain("Ahmed Raza");
    expect(source).toContain("https://www.linkedin.com/in/ahmedrazabaloch/");
    expect(source).toContain('target="_blank"');
    expect(source).toContain('rel="noopener noreferrer"');
    expect(source).toContain("underline");
    expect(source).not.toContain("text-brand-espresso/55");
    expect(source).not.toContain("mailto:");
  });

  it("keeps contact phone and atelier address destinations", () => {
    const source = readFooter();
    expect(source).toContain('href="tel:+923452072828"');
    expect(source).toContain("+92 345 2072828");
    expect(source).toContain("7-C Lane 6, DHA Phase 6");
    expect(source).toContain("Bukhari Commercial, Karachi");
  });
});
