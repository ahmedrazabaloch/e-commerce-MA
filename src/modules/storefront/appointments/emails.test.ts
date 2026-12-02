import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  MailConfigurationError,
  sendMail,
} from "@/modules/identity/mail/mailer";
import {
  sendBusinessAppointmentNotification,
  sendCustomerAppointmentAcknowledgement,
  sendCustomerAppointmentStatusNotification,
} from "@/modules/storefront/appointments/emails";

vi.mock("@/modules/identity/mail/mailer", async () => {
  const actual = await vi.importActual<
    typeof import("@/modules/identity/mail/mailer")
  >("@/modules/identity/mail/mailer");
  return {
    ...actual,
    sendMail: vi.fn(),
  };
});

const payload = {
  requestId: "req_test_1",
  customerName: "Ayesha <script>",
  email: "ayesha@example.com",
  phone: "+92 300 1234567",
  preferredDateLabel: "2026-12-01",
  preferredTimeRange: "11:00 AM – 1:00 PM",
  purpose: "BRIDAL" as const,
  message: "Hello <b>there</b>",
};

describe("appointment emails", () => {
  beforeEach(() => {
    vi.mocked(sendMail).mockReset();
  });

  it("sends a PENDING customer acknowledgement with escaped HTML", async () => {
    vi.mocked(sendMail).mockResolvedValue(undefined);

    const result = await sendCustomerAppointmentAcknowledgement(payload);

    expect(result).toEqual({ status: "SENT" });
    expect(sendMail).toHaveBeenCalledOnce();
    const call = vi.mocked(sendMail).mock.calls[0]?.[0];
    expect(call?.to).toBe("ayesha@example.com");
    expect(call?.text).toMatch(/PENDING/);
    expect(call?.text).not.toMatch(/confirmed booking/i);
    expect(call?.html).toContain("PENDING");
    expect(call?.html).toContain("&lt;script&gt;");
    expect(call?.html).not.toContain("<script>");
  });

  it("notifies the business recipient and records SMTP skip when unconfigured", async () => {
    vi.mocked(sendMail).mockRejectedValue(
      new MailConfigurationError("SMTP not configured"),
    );

    const result = await sendBusinessAppointmentNotification(payload, {
      EMAIL_FROM: "Mehmooda Aftab <noreply@example.com>",
    });

    expect(result).toEqual({
      status: "SKIPPED",
      errorCode: "smtp_not_configured",
    });
  });

  it("records smtp_delivery_failed without throwing", async () => {
    vi.mocked(sendMail).mockRejectedValue(new Error("connection reset"));

    const result = await sendCustomerAppointmentAcknowledgement(payload);

    expect(result).toEqual({
      status: "FAILED",
      errorCode: "smtp_delivery_failed",
    });
  });

  it("sends a confirmed status notification with optional admin note", async () => {
    vi.mocked(sendMail).mockResolvedValue(undefined);

    const result = await sendCustomerAppointmentStatusNotification({
      ...payload,
      status: "CONFIRMED",
      adminNote: "Please arrive 10 minutes early <b>thanks</b>",
    });

    expect(result).toEqual({ status: "SENT" });
    const call = vi.mocked(sendMail).mock.calls[0]?.[0];
    expect(call?.text).toMatch(/CONFIRMED/);
    expect(call?.text).not.toMatch(/calendar system connected/i);
    expect(call?.html).toContain("&lt;b&gt;thanks&lt;/b&gt;");
    expect(call?.html).not.toContain("<b>thanks</b>");
  });
});
