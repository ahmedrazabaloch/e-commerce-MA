import { describe, expect, it } from "vitest";
import { resolveAppointmentBusinessNotifyRecipient } from "@/modules/storefront/appointments/notify-recipient";

describe("resolveAppointmentBusinessNotifyRecipient", () => {
  it("prefers APPOINTMENT_NOTIFY_EMAIL over EMAIL_FROM", () => {
    expect(
      resolveAppointmentBusinessNotifyRecipient({
        APPOINTMENT_NOTIFY_EMAIL: "appointments@example.com",
        EMAIL_FROM: "Mehmooda Aftab <noreply@example.com>",
      }),
    ).toBe("appointments@example.com");
  });

  it("falls back to EMAIL_FROM when notify email is unset", () => {
    expect(
      resolveAppointmentBusinessNotifyRecipient({
        EMAIL_FROM: "Mehmooda Aftab <noreply@example.com>",
      }),
    ).toBe("Mehmooda Aftab <noreply@example.com>");
  });

  it("returns null when neither recipient source is configured", () => {
    expect(resolveAppointmentBusinessNotifyRecipient({})).toBeNull();
  });
});
