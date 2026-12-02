import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function readSrc(...parts: string[]): string {
  return fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");
}

describe("Admin Phase C2 — appointments and quotations listings", () => {
  it("wires appointments listing to shared primitives with Review action", () => {
    const source = readSrc("src/app/(admin)/admin/appointments/page.tsx");
    expect(source).toContain("AdminFilterBar");
    expect(source).toContain("AdminDataTable");
    expect(source).toContain("AdminPagination");
    expect(source).toContain("AdminEmptyState");
    expect(source).toContain("AdminLinkButton");
    expect(source).toContain("AdminButton");
    expect(source).toContain("StatusBadge");
    expect(source).toContain("humanizeAdminStatusLabel");
    expect(source).toContain("emailDeliveryWarningStatus");
    expect(source).toContain("`/admin/appointments/${row.id}`");
    expect(source).toMatch(/>\s*Review\s*</);
    expect(source).toContain("PAGE_SIZE = 25");
    expect(source).toContain('name="status"');
    expect(source).toContain("isAppointmentSchemaUnavailable");
    expect(source).toContain("adminListAppointmentRequests");
  });

  it("wires quotations listing to shared primitives with Review action", () => {
    const source = readSrc("src/app/(admin)/admin/quotations/page.tsx");
    expect(source).toContain("AdminFilterBar");
    expect(source).toContain("AdminDataTable");
    expect(source).toContain("AdminPagination");
    expect(source).toContain("AdminEmptyState");
    expect(source).toContain("AdminLinkButton");
    expect(source).toContain("StatusBadge");
    expect(source).toContain("humanizeAdminStatusLabel");
    expect(source).toContain("emailDeliveryWarningStatus");
    expect(source).toContain("`/admin/quotations/${row.id}`");
    expect(source).toMatch(/>\s*Review\s*</);
    expect(source).toContain("PAGE_SIZE = 25");
    expect(source).toContain('name="status"');
    expect(source).toContain("isQuotationSchemaUnavailable");
    expect(source).toContain("adminListQuotationInquiries");
  });

  it("keeps customer name links and does not alter detail-page modules", () => {
    const appointments = readSrc("src/app/(admin)/admin/appointments/page.tsx");
    const quotations = readSrc("src/app/(admin)/admin/quotations/page.tsx");
    const appointmentDetail = readSrc(
      "src/app/(admin)/admin/appointments/[appointmentId]/page.tsx",
    );
    const quotationDetail = readSrc(
      "src/app/(admin)/admin/quotations/[inquiryId]/page.tsx",
    );

    expect(appointments).toContain("{row.customerName}");
    expect(quotations).toContain("{row.customerName}");
    expect(appointmentDetail).toContain("AppointmentStatusActions");
    expect(quotationDetail).toContain("QuotationStatusActions");
  });

  it("leaves product forms untouched by CRM listing migration", () => {
    const productForm = readSrc("src/components/admin/product-form.tsx");
    expect(productForm).not.toContain("AdminDataTable");
  });
});
