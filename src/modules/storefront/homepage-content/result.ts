import { DatabaseConfigurationError } from "@/lib/db";
import { AuthorizationError } from "@/modules/identity/rbac/authorize";
import { AuthRateLimitedError } from "@/modules/identity/rate-limit";
import { SessionControlError } from "@/modules/identity/session/session-control";
import { HomepageContentDomainError } from "@/modules/storefront/homepage-content/errors";
import { isHomepageContentSchemaUnavailable } from "@/modules/storefront/homepage-content/schema-availability";

export type HomepageContentAdminSuccess<T> = { ok: true; data: T };
export type HomepageContentAdminFailure = {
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
    | "SCHEMA_UNAVAILABLE"
    | "INTERNAL";
  httpStatus: number;
};

export type HomepageContentAdminResult<T> =
  | HomepageContentAdminSuccess<T>
  | HomepageContentAdminFailure;

export function homepageContentAdminOk<T>(
  data: T,
): HomepageContentAdminSuccess<T> {
  return { ok: true, data };
}

export function mapHomepageContentAdminError(
  error: unknown,
): HomepageContentAdminFailure {
  if (isHomepageContentSchemaUnavailable(error)) {
    return {
      ok: false,
      error:
        "Homepage content tables are not available yet. Apply the additive homepage content migration before managing these sections.",
      code: "SCHEMA_UNAVAILABLE",
      httpStatus: 503,
    };
  }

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

  if (error instanceof HomepageContentDomainError) {
    const httpStatus =
      error.code === "NOT_FOUND"
        ? 404
        : error.code === "CONFLICT"
          ? 409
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
      error: "Database is temporarily unavailable.",
      code: "INTERNAL",
      httpStatus: 503,
    };
  }

  return {
    ok: false,
    error: "An unexpected error occurred.",
    code: "INTERNAL",
    httpStatus: 500,
  };
}
