import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function readSrc(...parts: string[]): string {
  return fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");
}

describe("Phase D4-B3 appointment and quotation toast contracts", () => {
  it("wires appointment confirm/reject/cancel through shared toast helpers", () => {
    const source = readSrc(
      "src/components/admin/appointment-status-actions.tsx",
    );

    expect(source).toContain("notifyAdminMutationSuccess");
    expect(source).toContain("notifyAdminMutationFailure");
    expect(source).toContain("notifyAdminMutationWarning");
    expect(source).toContain("Appointment confirmed.");
    expect(source).toContain("Appointment rejected.");
    expect(source).toContain("Appointment cancelled.");
    expect(source).toContain("`admin-appointment-${action}`");
    expect(source).toContain("`admin-appointment-${action}-${entityId}`");
    expect(source).toContain("`admin-appointment-${action}-email-${entityId}`");
    expect(source).toContain("confirmAppointmentRequestAdminAction");
    expect(source).toContain("rejectAppointmentRequestAdminAction");
    expect(source).toContain("cancelAppointmentRequestAdminAction");
    expect(source).toContain("router.refresh()");
  });

  it("wires quotation respond/accept/reject through shared toast helpers", () => {
    const source = readSrc("src/components/admin/quotation-status-actions.tsx");

    expect(source).toContain("notifyAdminMutationSuccess");
    expect(source).toContain("notifyAdminMutationFailure");
    expect(source).toContain("notifyAdminMutationWarning");
    expect(source).toContain("Quotation response sent.");
    expect(source).toContain("Quotation accepted.");
    expect(source).toContain("Quotation rejected.");
    expect(source).toContain("`admin-quotation-${action}`");
    expect(source).toContain("`admin-quotation-${action}-${entityId}`");
    expect(source).toContain("`admin-quotation-${action}-email-${entityId}`");
    expect(source).toContain("respondQuotationInquiryAdminAction");
    expect(source).toContain("acceptQuotationInquiryAdminAction");
    expect(source).toContain("rejectQuotationInquiryAdminAction");
    expect(source).toContain("router.refresh()");
  });

  it("shows only a warning toast when mutation succeeds with emailDeliveryWarning", () => {
    for (const file of [
      "src/components/admin/appointment-status-actions.tsx",
      "src/components/admin/quotation-status-actions.tsx",
    ] as const) {
      const source = readSrc(file);
      expect(source).toContain("emailDeliveryWarning");
      expect(source).toMatch(
        /if \(result\.data\.emailDeliveryWarning\) \{\s*notifyAdminMutationWarning/,
      );
      expect(source).toMatch(
        /if \(result\.data\.emailDeliveryWarning\) \{[\s\S]*?\} else \{\s*notifyAdminMutationSuccess/,
      );
      expect(source).not.toMatch(
        /emailDeliveryWarning[\s\S]{0,120}notifyAdminMutationSuccess[\s\S]{0,80}notifyAdminMutationWarning/,
      );
    }
  });

  it("avoids duplicate live-region announcements for toasted errors and warnings", () => {
    for (const file of [
      "src/components/admin/appointment-status-actions.tsx",
      "src/components/admin/quotation-status-actions.tsx",
    ] as const) {
      const source = readSrc(file);
      expect(source).toContain("errorFromServer");
      expect(source).toContain("warningFromToast");
      expect(source).toContain(
        "aria-hidden={errorFromServer ? true : undefined}",
      );
      expect(source).toContain(
        "aria-hidden={warningFromToast ? true : undefined}",
      );
      expect(source).toContain('role={errorFromServer ? undefined : "alert"}');
      expect(source).toContain(
        'role={warningFromToast ? undefined : "status"}',
      );
    }
  });

  it("preserves status gates, notes/response fields, and typed result contracts", () => {
    const appointment = readSrc(
      "src/components/admin/appointment-status-actions.tsx",
    );
    const quotation = readSrc(
      "src/components/admin/quotation-status-actions.tsx",
    );
    const appointmentResult = readSrc(
      "src/modules/storefront/appointments/admin-result.ts",
    );
    const quotationResult = readSrc(
      "src/modules/storefront/quotations/admin-result.ts",
    );

    expect(appointment).toContain('appointment.status === "PENDING"');
    expect(appointment).toContain('appointment.status === "CONFIRMED"');
    expect(appointment).toContain("adminNote");
    expect(quotation).toContain('inquiry.status === "PENDING"');
    expect(quotation).toContain('inquiry.status === "RESPONDED"');
    expect(quotation).toContain("adminResponse");
    expect(quotation).toContain("adminNote");

    expect(appointmentResult).toContain("export type AppointmentAdminResult");
    expect(appointmentResult).toContain("INVALID_TRANSITION");
    expect(appointmentResult).toContain("RATE_LIMITED");
    expect(quotationResult).toContain("export type QuotationAdminResult");
    expect(quotationResult).toContain("INVALID_TRANSITION");
    expect(quotationResult).toContain("RATE_LIMITED");
  });

  it("does not alter email services, hero, reels, or install toast libraries", () => {
    const appointmentEmails = readSrc(
      "src/modules/storefront/appointments/emails.ts",
    );
    const quotationEmails = readSrc(
      "src/modules/storefront/quotations/emails.ts",
    );
    const heroCarousel = readSrc(
      "src/components/storefront/home/hero-carousel.tsx",
    );
    const pkg = JSON.parse(readSrc("package.json")) as {
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
    };

    expect(appointmentEmails).not.toContain("notifyAdminMutation");
    expect(quotationEmails).not.toContain("notifyAdminMutation");
    expect(heroCarousel).not.toContain("notifyAdminMutation");
    expect(
      { ...pkg.dependencies, ...pkg.devDependencies }.sonner,
    ).toBeUndefined();
  });
});
