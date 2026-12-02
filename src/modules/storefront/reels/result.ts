import { DatabaseConfigurationError } from "@/lib/db";
import { AuthorizationError } from "@/modules/identity/rbac/authorize";
import { AuthRateLimitedError } from "@/modules/identity/rate-limit";
import { SessionControlError } from "@/modules/identity/session/session-control";
import { ReelDomainError } from "@/modules/storefront/reels/errors";
import { isHomepageReelSchemaUnavailable } from "@/modules/storefront/reels/schema-availability";

export type HomepageReelAdminSuccess<T> = { ok: true; data: T };
export type HomepageReelAdminFailure = {
  ok: false;
  error: string;
  code:
    | "UNAUTHORIZED"
    | "FORBIDDEN"
    | "VALIDATION"
    | "NOT_FOUND"
    | "CONFLICT"
    | "BAD_REQUEST"
    | "RATE_LIMITED"
    | "SCHEMA_UNAVAILABLE"
    | "INTERNAL";
  httpStatus: number;
};

export type HomepageReelAdminResult<T> =
  HomepageReelAdminSuccess<T> | HomepageReelAdminFailure;

export function homepageReelAdminOk<T>(data: T): HomepageReelAdminSuccess<T> {
  return { ok: true, data };
}

export function mapHomepageReelAdminError(
  error: unknown,
): HomepageReelAdminFailure {
  if (isHomepageReelSchemaUnavailable(error)) {
    return {
      ok: false,
      error:
        "Homepage reel tables are not available yet. Apply the homepage reels migration before managing clips.",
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

  if (error instanceof ReelDomainError) {
    const httpStatus =
      error.code === "NOT_FOUND" ? 404 : error.code === "CONFLICT" ? 409 : 400;
    return {
      ok: false,
      error: error.message,
      code:
        error.code === "NOT_FOUND"
          ? "NOT_FOUND"
          : error.code === "CONFLICT"
            ? "CONFLICT"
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
    error: "Unable to complete homepage reel admin request.",
    code: "INTERNAL",
    httpStatus: 500,
  };
}
