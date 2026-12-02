import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function readSrc(...parts: string[]): string {
  return fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");
}

describe("Phase D4-B4 newsletter admin toast contracts", () => {
  it("wires unsubscribe and reactivate through shared toast helpers", () => {
    const source = readSrc(
      "src/components/admin/newsletter-subscriber-actions.tsx",
    );

    expect(source).toContain("notifyAdminMutationSuccess");
    expect(source).toContain("notifyAdminMutationFailure");
    expect(source).toContain("Subscriber unsubscribed.");
    expect(source).toContain("Subscriber reactivated.");
    expect(source).toContain("`admin-newsletter-${action}`");
    expect(source).toContain(
      "`admin-newsletter-${action}-${result.data.subscriber.id}`",
    );
    expect(source).toContain("unsubscribeNewsletterSubscriberAdminAction");
    expect(source).toContain("reactivateNewsletterSubscriberAdminAction");
    expect(source).toContain("router.refresh()");
    expect(source).toContain("errorFromServer");
    expect(source).toContain(
      "aria-hidden={errorFromServer ? true : undefined}",
    );
  });

  it("surfaces CSV export failures via a client download path without success spam", () => {
    const button = readSrc(
      "src/components/admin/newsletter-csv-export-button.tsx",
    );
    const page = readSrc("src/app/(admin)/admin/newsletter/page.tsx");

    expect(page).toContain("NewsletterCsvExportButton");
    expect(page).not.toMatch(
      /href=\{`\/api\/admin\/newsletter\/export\.csv\$\{exportQuery\}`\}/,
    );

    expect(button).toContain("/api/admin/newsletter/export.csv");
    expect(button).toContain("notifyAdminMutationFailure");
    expect(button).toContain("notifyAdminMutationWarning");
    expect(button).toContain("URL.createObjectURL");
    expect(button).toContain("anchor.download = filename");
    expect(button).not.toContain("notifyAdminMutationSuccess");
    expect(button).toContain(
      "Too many admin actions. Please wait and try again.",
    );
    expect(button).toContain("Newsletter schema is not available yet.");
  });

  it("preserves newsletter mutation result contracts and keeps popup inactive", () => {
    const result = readSrc("src/modules/storefront/newsletter/admin-result.ts");
    const activation = readSrc(
      "src/modules/storefront/newsletter/constants.ts",
    );
    const host = readSrc(
      "src/components/storefront/newsletter/newsletter-popup-host.tsx",
    );
    const pkg = JSON.parse(readSrc("package.json")) as {
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
    };

    expect(result).toContain("export type NewsletterAdminMutationResult");
    expect(result).toContain("RATE_LIMITED");
    expect(result).toContain("UNAUTHORIZED");
    expect(activation).toContain("NEWSLETTER_POPUP_ACTIVATION");
    expect(activation).toMatch(/enabled:\s*false/);
    expect(host).toContain("NEWSLETTER_POPUP_ACTIVATION");
    expect(
      { ...pkg.dependencies, ...pkg.devDependencies }.sonner,
    ).toBeUndefined();
  });

  it("does not alter CSV export route authorization or email modules", () => {
    const route = readSrc("src/app/api/admin/newsletter/export.csv/route.ts");
    const emails = readSrc("src/modules/storefront/newsletter/emails.ts");

    expect(route).toContain("authorizeNewsletterAdmin");
    expect(route).toContain("adminExportNewsletterSubscribersCsv");
    expect(route).not.toContain("notifyAdminMutation");
    expect(emails).not.toContain("notifyAdminMutation");
  });
});
