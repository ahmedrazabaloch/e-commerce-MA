import { DatabaseConfigurationError } from "@/lib/db";
import { AuthRateLimitedError } from "@/modules/identity/rate-limit";
import { AppointmentDomainError } from "@/modules/storefront/appointments/errors";
import { APPOINTMENT_SUCCESS_MESSAGE } from "@/modules/storefront/appointments/constants";

export type AppointmentSubmitSuccess = {
  ok: true;
  message: string;
  requestId: string;
};

export type AppointmentSubmitFailure = {
  ok: false;
  error: string;
  code: "VALIDATION" | "RATE_LIMITED" | "INTERNAL";
};

export type AppointmentSubmitResult =
  AppointmentSubmitSuccess | AppointmentSubmitFailure;

export function appointmentSubmitOk(
  requestId: string,
): AppointmentSubmitSuccess {
  return {
    ok: true,
    message: APPOINTMENT_SUCCESS_MESSAGE,
    requestId,
  };
}

export function mapAppointmentSubmitError(
  error: unknown,
): AppointmentSubmitFailure {
  if (error instanceof AppointmentDomainError) {
    return {
      ok: false,
      error: error.message,
      code: error.code === "RATE_LIMITED" ? "RATE_LIMITED" : "VALIDATION",
    };
  }

  if (error instanceof AuthRateLimitedError) {
    return {
      ok: false,
      error: "Too many appointment requests. Please wait and try again later.",
      code: "RATE_LIMITED",
    };
  }

  if (error instanceof DatabaseConfigurationError) {
    return {
      ok: false,
      error: "Unable to submit your appointment request right now.",
      code: "INTERNAL",
    };
  }

  return {
    ok: false,
    error: "Unable to submit your appointment request right now.",
    code: "INTERNAL",
  };
}
