import { describe, expect, it } from "vitest";
import { SITE_ORIGIN, absoluteUrl } from "@/modules/storefront/seo/site";

describe("site origin helpers", () => {
  it("keeps the approved apex host without www", () => {
    expect(SITE_ORIGIN).toBe("https://mehmoodaaftab.com");
    expect(absoluteUrl("/products/demo")).toBe(
      "https://mehmoodaaftab.com/products/demo",
    );
    expect(absoluteUrl("about")).toBe("https://mehmoodaaftab.com/about");
  });
});
