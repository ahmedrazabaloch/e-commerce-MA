import { DatabaseConfigurationError } from "@/lib/db";
import { AuthorizationError } from "@/modules/identity/rbac/authorize";
import { AuthRateLimitedError } from "@/modules/identity/rate-limit";
import { SessionControlError } from "@/modules/identity/session/session-control";
import type { AdminQuotationMutationResult } from "@/modules/storefront/quotations/admin-service";
import type { QuotationInquiryAdminDto } from "@/modules/storefront/quotations/dto";
import { QuotationDomainError } from "@/modules/storefront/quotations/errors";

export type QuotationAdminSuccess<T> = { ok: true; data: T };
export type QuotationAdminFailure = {
  ok: false;
  error: string;
  code:
    | "UNAUTHORIZED"
    | "FORBIDDEN"
    | "VALIDATION"
    | "NOT_FOUND"
    | "CONFLICT"
    | "INVALID_TRANSITION"
    | "RATE_LIMITED"
    | "INTERNAL";
  httpStatus: number;
};

export type QuotationAdminResult<T> =
  QuotationAdminSuccess<T> | QuotationAdminFailure;

export type QuotationAdminMutationPayload = AdminQuotationMutationResult & {
  inquiry: QuotationInquiryAdminDto;
};

export function quotationAdminOk<T>(data: T): QuotationAdminSuccess<T> {
  return { ok: true, data };
}

export function mapQuotationAdminError(error: unknown): QuotationAdminFailure {
  if (error instanceof AuthorizationError) {
    const message = error.message;
    const unauthorized =
      /authentication required|mfa challenge|session subject|session control|revoked|expired|idle/i.test(
        message,
      );
    return {
      ok: false,
      error: message,
      code: unauthorized ? "UNAUTHORIZED" : "FORBIDDEN",
      httpStatus: unauthorized ? 401 : 403,
    };
  }

  if (error instanceof SessionControlError) {
    return {
      ok: false,
      error: "Authentication required.",
      code: "UNAUTHORIZED",
      httpStatus: 401,
    };
  }

  if (error instanceof QuotationDomainError) {
    const httpStatus =
      error.code === "NOT_FOUND"
        ? 404
        : error.code === "CONFLICT"
          ? 409
          : error.code === "INVALID_TRANSITION" ||
              error.code === "VALIDATION" ||
              error.code === "ACTOR_REQUIRED"
            ? 400
            : 400;
    return {
      ok: false,
      error: error.message,
      code:
        error.code === "NOT_FOUND"
          ? "NOT_FOUND"
          : error.code === "CONFLICT"
            ? "CONFLICT"
            : error.code === "INVALID_TRANSITION"
              ? "INVALID_TRANSITION"
              : "VALIDATION",
      httpStatus,
    };
  }

  if (error instanceof AuthRateLimitedError) {
    return {
      ok: false,
      error: error.message,
      code: "RATE_LIMITED",
      httpStatus: 429,
    };
  }

  if (error instanceof DatabaseConfigurationError) {
    return {
      ok: false,
      error: "Service unavailable.",
      code: "INTERNAL",
      httpStatus: 503,
    };
  }

  return {
    ok: false,
    error: "Unable to complete quotation admin request.",
    code: "INTERNAL",
    httpStatus: 500,
  };
}
