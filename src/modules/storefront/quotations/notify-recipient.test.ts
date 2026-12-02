import { describe, expect, it } from "vitest";
import { resolveQuotationBusinessNotifyRecipient } from "@/modules/storefront/quotations/notify-recipient";

describe("resolveQuotationBusinessNotifyRecipient", () => {
  it("prefers QUOTE_NOTIFY_EMAIL over EMAIL_FROM", () => {
    expect(
      resolveQuotationBusinessNotifyRecipient({
        QUOTE_NOTIFY_EMAIL: "quotations@example.com",
        EMAIL_FROM: "Mehmooda Aftab <noreply@example.com>",
      }),
    ).toBe("quotations@example.com");
  });

  it("falls back to EMAIL_FROM when notify email is unset", () => {
    expect(
      resolveQuotationBusinessNotifyRecipient({
        EMAIL_FROM: "Mehmooda Aftab <noreply@example.com>",
      }),
    ).toBe("Mehmooda Aftab <noreply@example.com>");
  });

  it("returns null when neither recipient source is configured", () => {
    expect(resolveQuotationBusinessNotifyRecipient({})).toBeNull();
  });
});
