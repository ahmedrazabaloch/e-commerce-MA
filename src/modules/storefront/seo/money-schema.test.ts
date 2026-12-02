import { describe, expect, it } from "vitest";
import { paisaDigitStringToPkrOfferAmount } from "@/modules/storefront/seo/money-schema";

describe("paisaDigitStringToPkrOfferAmount", () => {
  it("converts positive paisa to decimal PKR", () => {
    expect(paisaDigitStringToPkrOfferAmount("125050")).toBe("1250.50");
    expect(paisaDigitStringToPkrOfferAmount("100")).toBe("1.00");
  });

  it("rejects missing, non-digit, and non-positive values", () => {
    expect(paisaDigitStringToPkrOfferAmount(null)).toBeNull();
    expect(paisaDigitStringToPkrOfferAmount("")).toBeNull();
    expect(paisaDigitStringToPkrOfferAmount("12.5")).toBeNull();
    expect(paisaDigitStringToPkrOfferAmount("0")).toBeNull();
  });
});
