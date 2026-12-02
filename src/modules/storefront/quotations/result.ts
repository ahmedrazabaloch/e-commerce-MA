import { DatabaseConfigurationError } from "@/lib/db";
import { AuthRateLimitedError } from "@/modules/identity/rate-limit";
import { QuotationDomainError } from "@/modules/storefront/quotations/errors";
import { QUOTATION_SUCCESS_MESSAGE } from "@/modules/storefront/quotations/constants";

export type QuotationSubmitSuccess = {
  ok: true;
  message: string;
  inquiryId: string;
};

export type QuotationSubmitFailure = {
  ok: false;
  error: string;
  code: "VALIDATION" | "RATE_LIMITED" | "INTERNAL";
};

export type QuotationSubmitResult =
  QuotationSubmitSuccess | QuotationSubmitFailure;

export function quotationSubmitOk(inquiryId: string): QuotationSubmitSuccess {
  return {
    ok: true,
    message: QUOTATION_SUCCESS_MESSAGE,
    inquiryId,
  };
}

export function mapQuotationSubmitError(
  error: unknown,
): QuotationSubmitFailure {
  if (error instanceof QuotationDomainError) {
    return {
      ok: false,
      error: error.message,
      code: error.code === "RATE_LIMITED" ? "RATE_LIMITED" : "VALIDATION",
    };
  }

  if (error instanceof AuthRateLimitedError) {
    return {
      ok: false,
      error: "Too many quotation requests. Please wait and try again later.",
      code: "RATE_LIMITED",
    };
  }

  if (error instanceof DatabaseConfigurationError) {
    return {
      ok: false,
      error: "Unable to submit your quotation request right now.",
      code: "INTERNAL",
    };
  }

  return {
    ok: false,
    error: "Unable to submit your quotation request right now.",
    code: "INTERNAL",
  };
}
