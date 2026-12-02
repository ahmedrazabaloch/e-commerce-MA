import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  MailConfigurationError,
  sendMail,
} from "@/modules/identity/mail/mailer";
import {
  sendBusinessQuotationNotification,
  sendCustomerQuotationAcknowledgement,
  sendCustomerQuotationStatusNotification,
} from "@/modules/storefront/quotations/emails";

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
  inquiryId: "inq_1",
  customerName: "Ayesha Khan",
  email: "ayesha@example.com",
  phone: "+92 300 1234567",
  productName: "Ivory Robe",
  productSlug: "ivory-robe",
  fabricCode: "FAB01",
  fabricName: "Silk",
  selectedSize: "M",
  message: "Wedding",
};

describe("quotation emails", () => {
  beforeEach(() => {
    vi.mocked(sendMail).mockReset();
    vi.mocked(sendMail).mockResolvedValue(undefined);
  });

  it("sends customer acknowledgement without purchase language", async () => {
    const result = await sendCustomerQuotationAcknowledgement(payload);
    expect(result).toEqual({ status: "SENT" });
    expect(vi.mocked(sendMail)).toHaveBeenCalledOnce();
    const call = vi.mocked(sendMail).mock.calls[0]![0];
    expect(call.text).toMatch(/not a confirmed purchase/i);
    expect(call.text).not.toMatch(/payment|checkout/i);
  });

  it("skips business notify when recipient missing", async () => {
    const result = await sendBusinessQuotationNotification(payload, {});
    expect(result).toEqual({
      status: "SKIPPED",
      errorCode: "notify_recipient_missing",
    });
    expect(vi.mocked(sendMail)).not.toHaveBeenCalled();
  });

  it("classifies SMTP configuration errors as skipped", async () => {
    vi.mocked(sendMail).mockRejectedValue(
      new MailConfigurationError("missing smtp"),
    );
    const result = await sendCustomerQuotationStatusNotification({
      ...payload,
      status: "RESPONDED",
      adminResponse: "We can prepare a quote.",
    });
    expect(result).toEqual({
      status: "SKIPPED",
      errorCode: "smtp_not_configured",
    });
  });
});
