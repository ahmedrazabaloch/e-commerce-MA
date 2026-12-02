import { describe, expect, it } from "vitest";
import { AppointmentDomainError } from "@/modules/storefront/appointments/errors";
import {
  parseCreateAppointmentRequestInput,
  parsePreferredDateOnly,
} from "@/modules/storefront/appointments/validation";

function futureDateLabel(daysAhead = 7): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysAhead);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

describe("appointment validation", () => {
  it("parses a valid request", () => {
    const parsed = parseCreateAppointmentRequestInput({
      idempotencyKey: "idempotency-key-001",
      customerName: "  Ayesha Khan  ",
      email: " Ayesha@Example.com ",
      phone: "+92 300 1234567",
      preferredDate: futureDateLabel(),
      preferredTimeRange: "11:00 AM – 1:00 PM",
      purpose: "BRIDAL",
      message: "Looking for a fitting.",
      clientIp: "203.0.113.10",
    });

    expect(parsed.customerName).toBe("Ayesha Khan");
    expect(parsed.email).toBe("ayesha@example.com");
    expect(parsed.purpose).toBe("BRIDAL");
    expect(parsed.message).toBe("Looking for a fitting.");
  });

  it("rejects invalid calendar dates", () => {
    expect(() => parsePreferredDateOnly("2026-02-31")).toThrow(
      AppointmentDomainError,
    );
  });

  it("rejects past preferred dates", () => {
    expect(() =>
      parseCreateAppointmentRequestInput({
        idempotencyKey: "idempotency-key-002",
        customerName: "Ayesha Khan",
        email: "ayesha@example.com",
        phone: "+92 300 1234567",
        preferredDate: "2020-01-01",
        preferredTimeRange: "Morning",
        purpose: "GENERAL",
      }),
    ).toThrow(/past/i);
  });

  it("rejects oversized fields and unknown purposes", () => {
    expect(() =>
      parseCreateAppointmentRequestInput({
        idempotencyKey: "idempotency-key-003",
        customerName: "A".repeat(200),
        email: "ayesha@example.com",
        phone: "+92 300 1234567",
        preferredDate: futureDateLabel(),
        preferredTimeRange: "Morning",
        purpose: "BRIDAL",
      }),
    ).toThrow(AppointmentDomainError);

    expect(() =>
      parseCreateAppointmentRequestInput({
        idempotencyKey: "idempotency-key-004",
        customerName: "Ayesha Khan",
        email: "ayesha@example.com",
        phone: "+92 300 1234567",
        preferredDate: futureDateLabel(),
        preferredTimeRange: "Morning",
        purpose: "FORMAL_CONSULTATION",
      }),
    ).toThrow(AppointmentDomainError);
  });
});
