import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  PRIVACY_POLICY_PATH,
  PRIVACY_POLICY_SECTIONS,
} from "@/modules/storefront/privacy/policy-content";

function read(rel: string): string {
  return readFileSync(path.join(process.cwd(), rel), "utf8");
}

describe("privacy policy storefront contracts", () => {
  it("publishes supported sections without unfinished public placeholders", () => {
    const page = read("src/app/(storefront)/privacy-policy/page.tsx");
    const content = read("src/modules/storefront/privacy/policy-content.ts");
    const footer = read("src/components/storefront/site-footer.tsx");

    expect(PRIVACY_POLICY_PATH).toBe("/privacy-policy");
    expect(PRIVACY_POLICY_SECTIONS.map((section) => section.id)).toEqual(
      expect.arrayContaining([
        "information-we-collect",
        "newsletter-and-email",
        "cookies-and-local-storage",
        "privacy-requests",
        "contact",
      ]),
    );
    expect(page).toContain("PRIVACY_POLICY_SECTIONS");
    expect(page).toContain("Last updated");
    expect(content).not.toMatch(/TO CONFIRM|\[TODO\]|TBD|lorem ipsum/i);
    expect(content).not.toMatch(/continued use of the Site after an update/i);
    expect(footer).toContain('href="/privacy-policy"');
    expect(footer).toContain("Privacy Policy");
  });
});
