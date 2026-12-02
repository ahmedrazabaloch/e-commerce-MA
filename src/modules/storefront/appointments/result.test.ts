import { describe, expect, it } from "vitest";
import { AuthRateLimitedError } from "@/modules/identity/rate-limit";
import { AppointmentDomainError } from "@/modules/storefront/appointments/errors";
import {
  appointmentSubmitOk,
  mapAppointmentSubmitError,
} from "@/modules/storefront/appointments/result";
import { APPOINTMENT_SUCCESS_MESSAGE } from "@/modules/storefront/appointments/constants";

describe("appointment submit result mapping", () => {
  it("returns the approved success acknowledgement", () => {
    expect(appointmentSubmitOk("req_1")).toEqual({
      ok: true,
      message: APPOINTMENT_SUCCESS_MESSAGE,
      requestId: "req_1",
    });
  });

  it("maps validation and rate-limit errors without leaking internals", () => {
    expect(
      mapAppointmentSubmitError(
        new AppointmentDomainError(
          "VALIDATION",
          "Enter a valid email address.",
        ),
      ),
    ).toEqual({
      ok: false,
      error: "Enter a valid email address.",
      code: "VALIDATION",
    });

    expect(mapAppointmentSubmitError(new AuthRateLimitedError())).toMatchObject(
      {
        ok: false,
        code: "RATE_LIMITED",
      },
    );

    expect(mapAppointmentSubmitError(new Error("ECONNREFUSED smtp"))).toEqual({
      ok: false,
      error: "Unable to submit your appointment request right now.",
      code: "INTERNAL",
    });
  });
});
