import { describe, expect, it } from "vitest";
import { AuthRateLimitedError } from "@/modules/identity/rate-limit";
import { QuotationDomainError } from "@/modules/storefront/quotations/errors";
import {
  mapQuotationSubmitError,
  quotationSubmitOk,
} from "@/modules/storefront/quotations/result";

describe("quotation submit result mapping", () => {
  it("returns success payload", () => {
    const ok = quotationSubmitOk("inq_1");
    expect(ok.ok).toBe(true);
    expect(ok.inquiryId).toBe("inq_1");
    expect(ok.message).toMatch(/not a confirmed purchase/i);
  });

  it("maps domain validation errors", () => {
    const result = mapQuotationSubmitError(
      new QuotationDomainError("VALIDATION", "Select a size."),
    );
    expect(result).toEqual({
      ok: false,
      error: "Select a size.",
      code: "VALIDATION",
    });
  });

  it("maps rate limit errors", () => {
    const result = mapQuotationSubmitError(
      new AuthRateLimitedError("Too many"),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("RATE_LIMITED");
    }
  });
});
