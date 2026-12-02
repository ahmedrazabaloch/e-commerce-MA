import { describe, expect, it } from "vitest";
import { SLUG_PATTERN } from "@/modules/catalog/validation";
import {
  nextSlugFromNameChange,
  slugifyCatalogName,
} from "@/modules/catalog/slugify";

describe("slugifyCatalogName", () => {
  it("generates lowercase kebab-case from typical product names", () => {
    expect(slugifyCatalogName("Bridal Formal Dress")).toBe(
      "bridal-formal-dress",
    );
    expect(slugifyCatalogName("Luxury Pret - Raya Collection")).toBe(
      "luxury-pret-raya-collection",
    );
    expect(slugifyCatalogName("  Silk   Kaftan  ")).toBe("silk-kaftan");
  });

  it("collapses repeated separators and strips edges", () => {
    expect(slugifyCatalogName("Formal---Panel___Study")).toBe(
      "formal-panel-study",
    );
  });

  it("returns null when no valid ASCII slug can be produced", () => {
    expect(slugifyCatalogName("")).toBeNull();
    expect(slugifyCatalogName("   ")).toBeNull();
    expect(slugifyCatalogName("---")).toBeNull();
    expect(slugifyCatalogName("مرحبا")).toBeNull();
  });

  it("always matches server-side SLUG_PATTERN when non-null", () => {
    const samples = [
      "Bridal Formal Dress",
      "Luxury Pret - Raya Collection",
      "XS",
      "a",
    ];
    for (const sample of samples) {
      const slug = slugifyCatalogName(sample);
      expect(slug).not.toBeNull();
      expect(slug!).toMatch(SLUG_PATTERN);
    }
  });
});

describe("nextSlugFromNameChange", () => {
  it("updates slug while untouched", () => {
    expect(
      nextSlugFromNameChange({
        name: "Bridal Formal Dress",
        currentSlug: "old",
        slugManuallyEdited: false,
      }),
    ).toBe("bridal-formal-dress");
  });

  it("does not overwrite a manually edited slug", () => {
    expect(
      nextSlugFromNameChange({
        name: "Bridal Formal Dress",
        currentSlug: "custom-bridal",
        slugManuallyEdited: true,
      }),
    ).toBe("custom-bridal");
  });
});
