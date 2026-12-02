import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  MailConfigurationError,
  sendMail,
} from "@/modules/identity/mail/mailer";
import { sendNewsletterWelcomeEmail } from "@/modules/storefront/newsletter/emails";

vi.mock("@/modules/identity/mail/mailer", async () => {
  const actual = await vi.importActual<
    typeof import("@/modules/identity/mail/mailer")
  >("@/modules/identity/mail/mailer");
  return {
    ...actual,
    sendMail: vi.fn(),
  };
});

describe("newsletter welcome email", () => {
  beforeEach(() => {
    vi.mocked(sendMail).mockReset();
    vi.mocked(sendMail).mockResolvedValue(undefined);
  });

  it("sends acknowledgement with token-only unsubscribe URL", async () => {
    const result = await sendNewsletterWelcomeEmail(
      {
        email: "guest@example.com",
        unsubscribeToken: "token_value_abcdefghijklmnopqrstuvwxyz",
      },
      { AUTH_URL: "https://mehmoodaaftab.com" },
    );

    expect(result).toEqual({ status: "SENT" });
    expect(vi.mocked(sendMail)).toHaveBeenCalledOnce();
    const call = vi.mocked(sendMail).mock.calls[0]![0];
    expect(call.to).toBe("guest@example.com");
    expect(call.text).toContain(
      "/newsletter/unsubscribe?token=token_value_abcdefghijklmnopqrstuvwxyz",
    );
    expect(call.text).not.toContain("guest@example.com?");
    expect(call.html).toContain("Unsubscribe");
  });

  it("skips when SMTP is not configured", async () => {
    vi.mocked(sendMail).mockRejectedValue(
      new MailConfigurationError("SMTP missing"),
    );
    const result = await sendNewsletterWelcomeEmail({
      email: "guest@example.com",
      unsubscribeToken: "token_value_abcdefghijklmnopqrstuvwxyz",
    });
    expect(result).toEqual({
      status: "SKIPPED",
      errorCode: "smtp_not_configured",
    });
  });

  it("marks delivery failed on SMTP transport errors", async () => {
    vi.mocked(sendMail).mockRejectedValue(new Error("connection reset"));
    const result = await sendNewsletterWelcomeEmail({
      email: "guest@example.com",
      unsubscribeToken: "token_value_abcdefghijklmnopqrstuvwxyz",
    });
    expect(result).toEqual({
      status: "FAILED",
      errorCode: "smtp_delivery_failed",
    });
  });
});
