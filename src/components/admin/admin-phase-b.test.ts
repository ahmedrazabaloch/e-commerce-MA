import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ADMIN_NAV,
  ADMIN_NAV_GROUPS,
  isAdminNavItemActive,
  resolveAdminNavContext,
} from "@/components/admin/nav";

function readSrc(...parts: string[]): string {
  return fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");
}

describe("Admin Phase B — navigation groups", () => {
  it("preserves every pre–Phase B route and label in grouped navigation", () => {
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
    expect(ADMIN_NAV.map((item) => item.label)).toEqual([
      "Overview",
      "Products",
      "Categories",
      "Fabric Codes",
      "Hero Slides",
      "Reels",
      "Homepage Content",
      "Appointments",
      "Quotations",
      "Newsletter",
    ]);

    expect(ADMIN_NAV_GROUPS.map((group) => group.id)).toEqual([
      "overview",
      "catalog",
      "homepage",
      "customer-requests",
      "other",
    ]);
    expect(
      ADMIN_NAV_GROUPS.find((group) => group.id === "catalog")?.label,
    ).toBe("Catalog");
    expect(
      ADMIN_NAV_GROUPS.find((group) => group.id === "customer-requests")?.label,
    ).toBe("Customer Requests");
  });

  it("highlights nested product and hero routes without activating Overview", () => {
    expect(
      isAdminNavItemActive("/admin", { href: "/admin", exact: true }),
    ).toBe(true);
    expect(
      isAdminNavItemActive("/admin/products", {
        href: "/admin",
        exact: true,
      }),
    ).toBe(false);
    expect(
      isAdminNavItemActive("/admin/products/abc/edit", {
        href: "/admin/products",
        exact: false,
      }),
    ).toBe(true);
    expect(
      isAdminNavItemActive("/admin/homepage/hero", {
        href: "/admin/homepage/hero",
        exact: false,
      }),
    ).toBe(true);
    expect(
      isAdminNavItemActive("/admin/homepage/hero", {
        href: "/admin",
        exact: true,
      }),
    ).toBe(false);
  });

  it("resolves context bar labels from the longest matching nav href", () => {
    expect(resolveAdminNavContext("/admin")).toEqual({
      groupLabel: null,
      itemLabel: "Overview",
      href: "/admin",
    });
    expect(resolveAdminNavContext("/admin/products/xyz/edit")).toEqual({
      groupLabel: "Catalog",
      itemLabel: "Products",
      href: "/admin/products",
    });
    expect(resolveAdminNavContext("/admin/appointments/req_1")).toEqual({
      groupLabel: "Customer Requests",
      itemLabel: "Appointments",
      href: "/admin/appointments",
    });
  });
});

describe("Admin Phase B — shell and overview contracts", () => {
  it("renders grouped nav and a desktop-only context bar in the shell", () => {
    const shell = readSrc("src/components/admin/admin-shell.tsx");
    expect(shell).toContain("ADMIN_NAV_GROUPS");
    expect(shell).toContain("resolveAdminNavContext");
    expect(shell).toContain("DesktopContextBar");
    expect(shell).toMatch(/className="[^"]*\bhidden\b[^"]*\blg:block\b/);
    expect(shell).toContain("border-accent");
  });

  it("gates overview metrics by shell access and permission keys", () => {
    const page = readSrc("src/app/(admin)/admin/page.tsx");
    const loader = readSrc("src/components/admin/load-admin-overview.ts");

    expect(page).toContain("requireAdminShellPageAccess");
    expect(page).toContain("loadUserPermissionKeys");
    expect(page).toContain("loadAdminOverviewPayload");
    expect(page).not.toContain("requireAdminCatalogPageAccess");

    expect(loader).toContain('permissionKeys.has("admin.catalog.manage")');
    expect(loader).toContain('permissionKeys.has("admin.appointments.manage")');
    expect(loader).toContain('permissionKeys.has("admin.quotations.manage")');
    expect(loader).toContain('permissionKeys.has("admin.newsletter.manage")');
    expect(loader).toContain('permissionKeys.has("admin.homepage.manage")');
    expect(loader).toContain('status: "PENDING"');
    expect(loader).toContain("getCatalogOverviewMetrics");
  });

  it("does not pull storefront newsletter popup into admin shell work", () => {
    const shell = readSrc("src/components/admin/admin-shell.tsx");
    expect(shell).not.toContain("newsletter-popup");
  });
});
