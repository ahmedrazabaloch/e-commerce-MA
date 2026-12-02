import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ADMIN_NAV,
  ADMIN_NAV_GROUPS,
  isAdminNavItemActive,
} from "@/components/admin/nav";

function readSrc(...parts: string[]): string {
  return fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");
}

describe("Admin Phase E — responsive shell navigation", () => {
  it("keeps desktop sidebar and grouped destinations unchanged", () => {
    const shell = readSrc("src/components/admin/admin-shell.tsx");
    expect(shell).toContain("ADMIN_NAV_GROUPS");
    expect(shell).toContain("isAdminNavItemActive");
    expect(shell).toContain("resolveAdminNavContext");
    expect(shell).toContain("DesktopContextBar");
    expect(shell).toMatch(/className="[^"]*\bhidden\b[^"]*\blg:block\b/);
    expect(shell).toContain("lg:flex lg:flex-col");
    expect(shell).toContain("lg:grid-cols-[16rem_minmax(0,1fr)]");
    expect(ADMIN_NAV.map((item) => item.href)).toEqual([
      "/admin",
      "/admin/products",
      "/admin/categories",
      "/admin/fabrics",
      "/admin/homepage/hero",
      "/admin/homepage/reels",
      "/admin/homepage/content",
      "/admin/appointments",
      "/admin/quotations",
      "/admin/newsletter",
    ]);
    expect(ADMIN_NAV_GROUPS.map((group) => group.id)).toEqual([
      "overview",
      "catalog",
      "homepage",
      "customer-requests",
      "other",
    ]);
    expect(
      isAdminNavItemActive("/admin/products/abc/edit", {
        href: "/admin/products",
        exact: false,
      }),
    ).toBe(true);
  });

  it("implements an accessible mobile drawer with cleanup and lg close", () => {
    const shell = readSrc("src/components/admin/admin-shell.tsx");
    expect(shell).toContain('role="dialog"');
    expect(shell).toContain('aria-modal="true"');
    expect(shell).toContain("aria-expanded={open}");
    expect(shell).toContain("aria-controls={mobileNavId}");
    expect(shell).toContain('event.key === "Escape"');
    expect(shell).toContain('document.body.style.overflow = "hidden"');
    expect(shell).toContain("document.body.style.overflow = previousOverflow");
    expect(shell).toContain(
      'document.removeEventListener("keydown", onKeyDown)',
    );
    expect(shell).toContain("toggle?.focus()");
    expect(shell).toContain('matchMedia("(min-width: 1024px)")');
    expect(shell).toContain('media.addEventListener("change", onChange)');
    expect(shell).toContain('media.removeEventListener("change", onChange)');
    expect(shell).toContain("getFocusableElements");
    expect(shell).toContain("MobileContextLabel");
    expect(shell).toContain("min-w-0");
    expect(shell).toContain("overflow-x-clip");
    expect(shell).not.toContain("overflow-x-hidden");
    expect(shell).not.toContain("newsletter-popup");
  });

  it("does not alter catalog page workflows in Phase E", () => {
    const products = readSrc("src/app/(admin)/admin/products/page.tsx");
    const productDetail = readSrc(
      "src/app/(admin)/admin/products/[productId]/page.tsx",
    );
    expect(products).toContain("AdminDataTable");
    expect(productDetail).toContain("ProductLifecycleControls");
  });
});
