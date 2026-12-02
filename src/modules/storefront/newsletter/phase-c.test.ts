import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PERMISSION_CATALOG } from "@/modules/identity/rbac/permissions-catalog";
import {
  NEWSLETTER_CONSENT_TEXT,
  NEWSLETTER_PRIVACY_POLICY_HREF,
} from "@/modules/storefront/newsletter/consent";
import {
  NEWSLETTER_POPUP_ACTIVATION,
  isNewsletterPopupPubliclyEnabled,
} from "@/modules/storefront/newsletter/constants";

function read(rel: string): string {
  return readFileSync(path.join(process.cwd(), rel), "utf8");
}

describe("Phase C newsletter contracts", () => {
  it("registers admin.newsletter.manage without auto-granting outside seed", () => {
    expect(
      PERMISSION_CATALOG.some((item) => item.key === "admin.newsletter.manage"),
    ).toBe(true);
  });

  it("keeps public popup disabled while consent copy and policy href are prepared", () => {
    expect(NEWSLETTER_POPUP_ACTIVATION.enabled).toBe(false);
    expect(NEWSLETTER_POPUP_ACTIVATION.privacyConsentCopy).toBe(
      NEWSLETTER_CONSENT_TEXT,
    );
    expect(NEWSLETTER_POPUP_ACTIVATION.privacyPolicyHref).toBe(
      NEWSLETTER_PRIVACY_POLICY_HREF,
    );
    expect(isNewsletterPopupPubliclyEnabled()).toBe(false);
  });

  it("wires storefront host, consent checkbox, and admin surfaces", () => {
    const layout = read("src/app/(storefront)/layout.tsx");
    const host = read(
      "src/components/storefront/newsletter/newsletter-popup-host.tsx",
    );
    const popup = read(
      "src/components/storefront/newsletter/newsletter-popup.tsx",
    );
    const nav = read("src/components/admin/nav.ts");
    const migration = read(
      "prisma/migrations/20261107210000_newsletter_subscribers_additive/migration.sql",
    );
    const consentMigration = read(
      "prisma/migrations/20261107220000_newsletter_consent_evidence_additive/migration.sql",
    );

    expect(layout).toContain("NewsletterPopupHost");
    expect(host).toContain("isNewsletterPopupPubliclyEnabled");
    expect(popup).toContain("privacyConsentCopy");
    expect(popup).toContain('type="checkbox"');
    expect(popup).toContain("consentAccepted");
    expect(popup).toContain("NEWSLETTER_CONSENT_VERSION");
    expect(popup).toContain("/hero/slide-01-mobile.webp");
    expect(popup).toContain("Privacy Policy");
    expect(nav).toContain("/admin/newsletter");
    expect(migration).toContain('CREATE TABLE "NewsletterSubscriber"');
    expect(migration).toContain("NOT APPLIED");
    expect(consentMigration).toContain('"consentAcceptedAt"');
    expect(consentMigration).toContain('"consentVersion"');
    expect(consentMigration).toContain("NOT APPLIED");
  });

  it("keeps unsubscribe confirmation as an explicit action (not GET)", () => {
    const page = read("src/app/(storefront)/newsletter/unsubscribe/page.tsx");
    const form = read(
      "src/components/storefront/newsletter/newsletter-unsubscribe-form.tsx",
    );
    const service = read("src/modules/storefront/newsletter/service.ts");

    expect(page).toContain("lookupNewsletterUnsubscribeToken");
    expect(page).not.toContain("confirmNewsletterUnsubscribe(");
    expect(form).toContain("confirmNewsletterUnsubscribeAction");
    expect(service).toContain("GET must not unsubscribe");
  });

  it("applies no-referrer and no-store headers to unsubscribe pages", () => {
    const middleware = read("src/middleware.ts");
    const config = read("next.config.ts");
    expect(middleware).toContain('pathname === "/newsletter/unsubscribe"');
    expect(middleware).toContain('"Referrer-Policy", "no-referrer"');
    expect(middleware).toContain('"Cache-Control", "no-store, private"');
    expect(middleware).toContain("/newsletter/unsubscribe");
    expect(config).toContain('source: "/newsletter/unsubscribe"');
  });

  it("keeps public subscribe responses uniform and rate-limits before lookup", () => {
    const result = read("src/modules/storefront/newsletter/result.ts");
    const actions = read("src/modules/storefront/newsletter/actions.ts");
    const service = read("src/modules/storefront/newsletter/service.ts");

    expect(result).toContain(
      "newsletterSubscribeOk(): NewsletterSubscribeSuccess",
    );
    expect(result).not.toMatch(/outcome:\s*"CREATED"/);
    expect(result).not.toContain("ALREADY_ACTIVE");
    expect(actions).toContain("newsletterSubscribeOk()");
    expect(actions).toContain("resolveNewsletterTrustedClientIp");
    expect(actions).toContain("consentAccepted");
    expect(service).toContain(
      "Rate-limit first so already-active addresses cannot bypass",
    );
    expect(service).toContain("burnNewsletterUnsubscribeTokenHash");
    expect(service).toContain("buildNewsletterConsentEvidence");
    expect(service).not.toMatch(/has expired/);
  });
});
