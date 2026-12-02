import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  NEWSLETTER_POPUP_ACTIVATION,
  isNewsletterPopupPubliclyEnabled,
} from "@/modules/storefront/newsletter/constants";

function readSrc(...parts: string[]): string {
  return fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");
}

describe("Phase D4-C2 newsletter public toast contracts", () => {
  it("wires unsubscribe confirm success and failures through toast without load-time toasts", () => {
    const source = readSrc(
      "src/components/storefront/newsletter/newsletter-unsubscribe-form.tsx",
    );

    expect(source).toContain(
      'import { toast } from "@/components/notifications/toast"',
    );
    expect(source).toContain("confirmNewsletterUnsubscribeAction");
    expect(source).toContain("if (pending) return");
    expect(source).toContain("toast.success(result.message");
    expect(source).toContain('id: "storefront-newsletter-unsubscribe-success"');
    expect(source).toContain("toast.error(result.error");
    expect(source).toContain('id: "storefront-newsletter-unsubscribe"');
    expect(source).toContain("messageFromToast");
    expect(source).toContain("errorFromToast");
    expect(source).toContain(
      "aria-hidden={messageFromToast ? true : undefined}",
    );
    expect(source).toContain("aria-hidden={errorFromToast ? true : undefined}");

    // Initial already-unsubscribed copy is state-only — no toast on mount.
    expect(source).toContain("alreadyUnsubscribed");
    expect(source).not.toMatch(/useEffect\([\s\S]*toast\./);
    expect(source.indexOf("toast.success")).toBeGreaterThan(
      source.indexOf("confirmNewsletterUnsubscribeAction(formData)"),
    );
  });

  it("wires popup subscribe toasts while keeping consent inline and Zod-safe", () => {
    const source = readSrc(
      "src/components/storefront/newsletter/newsletter-popup.tsx",
    );
    const summary = "Please review the required fields and try again.";

    expect(source).toContain(
      'import { toast } from "@/components/notifications/toast"',
    );
    expect(source).toContain("submitNewsletterSubscribeAction");
    expect(source).toContain("if (pending) return");
    expect(source).toContain('result.code === "RATE_LIMITED"');
    expect(source).toContain("toast.warning(result.error");
    expect(source).toContain(
      'id: "storefront-newsletter-subscribe-rate-limit"',
    );
    expect(source).toContain('result.code === "VALIDATION"');
    expect(source).toContain(
      `const STOREFRONT_VALIDATION_SUMMARY =\n  "${summary}";`,
    );
    expect(source).toContain("toast.error(STOREFRONT_VALIDATION_SUMMARY");
    expect(source).toContain("setError(STOREFRONT_VALIDATION_SUMMARY)");
    expect(source).toContain("toast.success(result.message");
    expect(source).toContain('id: "storefront-newsletter-subscribe-success"');

    const validationIndex = source.indexOf('result.code === "VALIDATION"');
    const elseIndex = source.indexOf("} else {", validationIndex);
    const validationBranch = source.slice(validationIndex, elseIndex);
    expect(validationBranch).not.toContain("result.error");

    // Consent failure stays inline — never toasted.
    const consentBlockStart = source.indexOf("if (!consentAccepted)");
    const consentBlockEnd = source.indexOf(
      "setPending(true)",
      consentBlockStart,
    );
    const consentBlock = source.slice(consentBlockStart, consentBlockEnd);
    expect(consentBlock).toContain(
      "Please confirm you agree to receive email updates before subscribing.",
    );
    expect(consentBlock).not.toContain("toast.");
    expect(consentBlock).toContain("setErrorFromToast(false)");

    expect(source).toContain("errorFromToast");
    expect(source).toContain("successFromToast");
    expect(source).toContain("aria-hidden={errorFromToast ? true : undefined}");
    expect(source).toContain(
      "aria-hidden={successFromToast ? true : undefined}",
    );
  });

  it("keeps the public popup inactive and does not alter activation gate", () => {
    const constants = readSrc("src/modules/storefront/newsletter/constants.ts");
    const host = readSrc(
      "src/components/storefront/newsletter/newsletter-popup-host.tsx",
    );

    expect(NEWSLETTER_POPUP_ACTIVATION.enabled).toBe(false);
    expect(isNewsletterPopupPubliclyEnabled()).toBe(false);
    expect(constants).toMatch(/enabled:\s*false/);
    expect(host).toContain("isNewsletterPopupPubliclyEnabled");
    expect(host).toContain("return null");
  });

  it("does not alter Server Action result contracts or introduce toast packages", () => {
    const result = readSrc("src/modules/storefront/newsletter/result.ts");
    const actions = readSrc("src/modules/storefront/newsletter/actions.ts");
    const pkg = JSON.parse(readSrc("package.json")) as {
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
    };

    expect(result).toContain("export type NewsletterSubscribeResult");
    expect(result).toContain("export type NewsletterUnsubscribeResult");
    expect(result).toContain("RATE_LIMITED");
    expect(result).toContain("INVALID_TOKEN");
    expect(actions).toContain("submitNewsletterSubscribeAction");
    expect(actions).toContain("confirmNewsletterUnsubscribeAction");
    expect(
      { ...pkg.dependencies, ...pkg.devDependencies }.sonner,
    ).toBeUndefined();
  });
});
