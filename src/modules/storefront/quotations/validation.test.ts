import { describe, expect, it } from "vitest";
import { QuotationDomainError } from "@/modules/storefront/quotations/errors";
import { parseCreateQuotationInquiryInput } from "@/modules/storefront/quotations/validation";

describe("parseCreateQuotationInquiryInput", () => {
  const base = {
    idempotencyKey: "abcdef12",
    productSlug: "Silk-Robe",
    selectedSize: "M",
    customerName: "Ayesha Khan",
    email: "Ayesha@Example.COM",
    phone: "+92 300 1234567",
    message: "Need for wedding",
    clientIp: "203.0.113.10",
  };

  it("normalizes slug and email", () => {
    const parsed = parseCreateQuotationInquiryInput(base);
    expect(parsed.productSlug).toBe("silk-robe");
    expect(parsed.email).toBe("ayesha@example.com");
    expect(parsed.selectedSize).toBe("M");
  });

  it("allows null size and empty message", () => {
    const parsed = parseCreateQuotationInquiryInput({
      ...base,
      selectedSize: "",
      message: "   ",
    });
    expect(parsed.selectedSize).toBeNull();
    expect(parsed.message).toBeNull();
  });

  it("rejects invalid email", () => {
    expect(() =>
      parseCreateQuotationInquiryInput({ ...base, email: "nope" }),
    ).toThrow(QuotationDomainError);
  });
});
