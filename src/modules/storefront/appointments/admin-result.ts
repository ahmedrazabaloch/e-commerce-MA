import { DatabaseConfigurationError } from "@/lib/db";
import { AuthorizationError } from "@/modules/identity/rbac/authorize";
import { AuthRateLimitedError } from "@/modules/identity/rate-limit";
import { SessionControlError } from "@/modules/identity/session/session-control";
import { AppointmentDomainError } from "@/modules/storefront/appointments/errors";
import type { AdminAppointmentMutationResult } from "@/modules/storefront/appointments/admin-service";
import type { AppointmentRequestAdminDto } from "@/modules/storefront/appointments/dto";

export type AppointmentAdminSuccess<T> = { ok: true; data: T };
export type AppointmentAdminFailure = {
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

export type AppointmentAdminResult<T> =
  AppointmentAdminSuccess<T> | AppointmentAdminFailure;

export type AppointmentAdminMutationPayload = AdminAppointmentMutationResult & {
  appointment: AppointmentRequestAdminDto;
};

export function appointmentAdminOk<T>(data: T): AppointmentAdminSuccess<T> {
  return { ok: true, data };
}

export function mapAppointmentAdminError(
  error: unknown,
): AppointmentAdminFailure {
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

  if (error instanceof AppointmentDomainError) {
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
    error: "Unable to complete appointment admin request.",
    code: "INTERNAL",
    httpStatus: 500,
  };
}
