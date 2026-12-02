import { describe, expect, it } from "vitest";
import { CatalogDomainError } from "@/modules/catalog/errors";
import {
  assertPricingConsistency,
  parsePricePaisaInput,
  serializePricePaisa,
} from "@/modules/catalog/money";

describe("catalog money helpers", () => {
  it("serializes bigint pricePaisa for JSON-safe transport", () => {
    expect(serializePricePaisa(12500n)).toBe("12500");
    expect(serializePricePaisa(null)).toBeNull();
    expect(() =>
      JSON.stringify({ pricePaisa: serializePricePaisa(99n) }),
    ).not.toThrow();
  });

  it("enforces FIXED and QUOTATION pricing rules", () => {
    expect(() =>
      assertPricingConsistency({
        pricingKind: "FIXED",
        pricePaisa: 100n,
        currency: "PKR",
      }),
    ).not.toThrow();

    expect(() =>
      assertPricingConsistency({
        pricingKind: "QUOTATION",
        pricePaisa: null,
        currency: "PKR",
      }),
    ).not.toThrow();

    expect(() =>
      assertPricingConsistency({
        pricingKind: "FIXED",
        pricePaisa: 0n,
        currency: "PKR",
      }),
    ).toThrow(CatalogDomainError);

    expect(() =>
      assertPricingConsistency({
        pricingKind: "QUOTATION",
        pricePaisa: 10n,
        currency: "PKR",
      }),
    ).toThrow(CatalogDomainError);

    expect(() =>
      assertPricingConsistency({
        pricingKind: "FIXED",
        pricePaisa: 10n,
        currency: "USD",
      }),
    ).toThrow(/PKR/);
  });

  it("rejects non-integer monetary strings", () => {
    expect(parsePricePaisaInput("1500")).toBe(1500n);
    expect(() => parsePricePaisaInput("15.5")).toThrow(CatalogDomainError);
    expect(() => parsePricePaisaInput("-1")).toThrow(CatalogDomainError);
  });
});
