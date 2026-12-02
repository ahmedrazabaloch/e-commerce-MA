import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function readSrc(...parts: string[]): string {
  return fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");
}

describe("Admin Phase C3 — newsletter listing", () => {
  it("wires newsletter listing to shared filter, table, and pagination primitives", () => {
    const source = readSrc("src/app/(admin)/admin/newsletter/page.tsx");
    expect(source).toContain("AdminFilterBar");
    expect(source).toContain("AdminDataTable");
    expect(source).toContain("AdminPagination");
    expect(source).toContain("AdminEmptyState");
    expect(source).toContain("AdminButton");
    expect(source).toContain("AdminLinkButton");
    expect(source).toContain("StatusBadge");
    expect(source).toContain("humanizeAdminStatusLabel");
    expect(source).toContain("NewsletterCsvExportButton");
    expect(source).toContain("NewsletterSubscriberActions");
    expect(source).toContain("PAGE_SIZE = 25");
    expect(source).toContain('name="status"');
    expect(source).toContain("adminListNewsletterSubscribers");
    expect(source).toContain("isNewsletterSchemaUnavailable");
    expect(source).toContain("`/admin/newsletter/${subscriber.id}`");
    expect(source).toMatch(/>\s*View\s*</);
    expect(source).toContain("confirmationEmailStatus");
  });

  it("preserves CSV export toast download path and subscriber action toasts", () => {
    const exportButton = readSrc(
      "src/components/admin/newsletter-csv-export-button.tsx",
    );
    const actions = readSrc(
      "src/components/admin/newsletter-subscriber-actions.tsx",
    );
    expect(exportButton).toContain("AdminButton");
    expect(exportButton).toContain("/api/admin/newsletter/export.csv");
    expect(exportButton).toContain("notifyAdminMutationFailure");
    expect(exportButton).toContain("notifyAdminMutationWarning");
    expect(actions).toContain("unsubscribeNewsletterSubscriberAdminAction");
    expect(actions).toContain("reactivateNewsletterSubscriberAdminAction");
    expect(actions).toContain("notifyAdminMutationSuccess");
  });

  it("does not alter popup activation or subscriber detail page in C3", () => {
    const constants = readSrc("src/modules/storefront/newsletter/constants.ts");
    const detail = readSrc(
      "src/app/(admin)/admin/newsletter/[subscriberId]/page.tsx",
    );
    expect(constants).toContain("enabled: false");
    expect(detail).not.toContain("AdminDataTable");
  });
});
