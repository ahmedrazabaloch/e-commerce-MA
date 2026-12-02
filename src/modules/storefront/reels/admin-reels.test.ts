import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ADMIN_NAV } from "@/components/admin/nav";

function readSrc(...parts: string[]): string {
  return fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");
}

describe("homepage reels admin surface", () => {
  it("registers Reels nav and homepage-managed page guard", () => {
    const nav = readSrc("src/components/admin/nav.ts");
    const page = readSrc("src/app/(admin)/admin/homepage/reels/page.tsx");
    const pageAccess = readSrc("src/modules/storefront/hero/page-access.ts");

    expect(nav).toContain('href: "/admin/homepage/reels"');
    expect(nav).toContain('label: "Reels"');
    expect(
      ADMIN_NAV.some((item) => item.href === "/admin/homepage/reels"),
    ).toBe(true);
    expect(page).toContain("requireAdminHomepagePageAccess");
    expect(page).toContain("ReelsManager");
    expect(pageAccess).toContain("authorizeHomepageAdmin");
  });

  it("keeps server actions on homepage.manage without client actor fields", () => {
    const actions = readSrc("src/modules/storefront/reels/actions.ts");
    expect(actions).toContain("authorizeHomepageAdmin");
    expect(actions).toContain("REEL_VIDEO_MAX_BYTES");
    expect(actions).toContain("40 MB");
    expect(actions).not.toContain("admin.catalog.manage");
    expect(actions).not.toMatch(/actorUserId\s*[:=]\s*formData/);
    expect(actions).not.toMatch(/role\s*[:=]\s*formData/);
  });

  it("wires the storefront through resolveStorefrontReels", () => {
    const home = readSrc("src/app/(storefront)/page.tsx");
    expect(home).toContain("resolveStorefrontReels");
    expect(home).toContain("<ReelShowcase slides={reels.slides} />");
  });
});
