import { describe, expect, it } from "vitest";
import {
  DEFAULT_COUNTRY_CODE,
  getCountryEnglishLabel,
  isValidCountryCode,
  listCountryOptions,
  normalizeCountryCode,
} from "@/modules/storefront/countries";

describe("countries", () => {
  it("defaults to Pakistan", () => {
    expect(DEFAULT_COUNTRY_CODE).toBe("PK");
    expect(normalizeCountryCode(null)).toBe("PK");
    expect(normalizeCountryCode("nope")).toBe("PK");
    expect(normalizeCountryCode("XX")).toBe("PK");
  });

  it("accepts valid ISO alpha-2 codes case-insensitively", () => {
    expect(isValidCountryCode("pk")).toBe(true);
    expect(normalizeCountryCode("gb")).toBe("GB");
    expect(normalizeCountryCode("US")).toBe("US");
  });

  it("lists comprehensive ISO options including Pakistan, sorted by label", () => {
    const options = listCountryOptions();
    expect(options.length).toBeGreaterThan(200);
    expect(options.some((row) => row.code === "PK")).toBe(true);
    expect(options.some((row) => row.code === "US")).toBe(true);
    const labels = options.map((row) => row.label);
    const sorted = [...labels].sort((a, b) => a.localeCompare(b, "en"));
    expect(labels).toEqual(sorted);
  });

  it("uses deterministic checked-in English labels (SSR/client parity)", () => {
    const first = listCountryOptions();
    const second = listCountryOptions();
    expect(first).toEqual(second);

    const fk = first.find((row) => row.code === "FK");
    expect(fk?.label).toBe("Falkland Islands");
    expect(getCountryEnglishLabel("FK")).toBe("Falkland Islands");
    expect(getCountryEnglishLabel("fk")).toBe("Falkland Islands");
  });

  it("does not depend on runtime Intl.DisplayNames for listing", () => {
    const source = listCountryOptions.toString();
    expect(source).not.toMatch(/Intl\.DisplayNames/);
    expect(listCountryOptions().find((row) => row.code === "FK")?.label).toBe(
      "Falkland Islands",
    );
  });
});
