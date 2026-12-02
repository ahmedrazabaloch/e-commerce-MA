import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function readSrc(...parts: string[]): string {
  return fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");
}

describe("Admin Phase D1 — CRM detail page polish", () => {
  it("groups appointment detail into status, customer, request, notes, email, and actions", () => {
    const page = readSrc(
      "src/app/(admin)/admin/appointments/[appointmentId]/page.tsx",
    );
    expect(page).toContain("AdminDetailSection");
    expect(page).toContain("AdminDetailField");
    expect(page).toContain("AdminLinkButton");
    expect(page).toContain("StatusBadge");
    expect(page).toContain('title="Status"');
    expect(page).toContain('title="Customer"');
    expect(page).toContain('title="Request"');
    expect(page).toContain('title="Internal note"');
    expect(page).toContain('title="Email delivery"');
    expect(page).toContain('title="Actions"');
    expect(page).toContain("AppointmentStatusActions");
    expect(page).toContain("customerAckEmailStatus");
    expect(page).toContain("statusNotifyEmailStatus");
    expect(page).toContain("requireAdminAppointmentsPageAccess");
    expect(page).not.toContain("admin.catalog.manage");
  });

  it("groups quotation detail into status, customer, product, messages, email, and actions", () => {
    const page = readSrc(
      "src/app/(admin)/admin/quotations/[inquiryId]/page.tsx",
    );
    expect(page).toContain("AdminDetailSection");
    expect(page).toContain("AdminDetailField");
    expect(page).toContain("AdminLinkButton");
    expect(page).toContain('title="Product"');
    expect(page).toContain('title="Messages"');
    expect(page).toContain('title="Email delivery"');
    expect(page).toContain("QuotationStatusActions");
    expect(page).toContain("customerAckEmailStatus");
    expect(page).toContain("businessNotifyEmailStatus");
    expect(page).toContain("adminResponse");
    expect(page).toContain("requireAdminQuotationsPageAccess");
  });

  it("keeps status-action contracts and only polishes warning presentation", () => {
    const appointmentActions = readSrc(
      "src/components/admin/appointment-status-actions.tsx",
    );
    const quotationActions = readSrc(
      "src/components/admin/quotation-status-actions.tsx",
    );
    expect(appointmentActions).toContain(
      "confirmAppointmentRequestAdminAction",
    );
    expect(appointmentActions).toContain("rejectAppointmentRequestAdminAction");
    expect(appointmentActions).toContain("cancelAppointmentRequestAdminAction");
    expect(appointmentActions).toContain("emailDeliveryWarning");
    expect(appointmentActions).toContain("bg-destructive/10");
    expect(quotationActions).toContain("respondQuotationInquiryAdminAction");
    expect(quotationActions).toContain("acceptQuotationInquiryAdminAction");
    expect(quotationActions).toContain("rejectQuotationInquiryAdminAction");
    expect(quotationActions).toContain("bg-destructive/10");
    expect(appointmentActions).not.toContain("text-amber-800");
    expect(quotationActions).not.toContain("text-amber-800");
  });

  it("does not redesign listing pages or product forms in D1", () => {
    const products = readSrc("src/app/(admin)/admin/products/page.tsx");
    const newsletter = readSrc("src/app/(admin)/admin/newsletter/page.tsx");
    const productForm = readSrc("src/components/admin/product-form.tsx");
    expect(products).toContain("AdminDataTable");
    expect(newsletter).toContain("AdminDataTable");
    // Product form grouping belongs to D2 (ProductFormSection), not CRM detail primitives.
    expect(productForm).not.toContain("AdminDetailSection");
  });
});
