import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function readSrc(...parts: string[]): string {
  return fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");
}

describe("Phase D4-C1 appointment and quotation storefront toast contracts", () => {
  it("wires appointment submit success and typed failures through toast", () => {
    const source = readSrc(
      "src/components/storefront/appointment-request-form.tsx",
    );

    expect(source).toContain(
      'import { toast } from "@/components/notifications/toast"',
    );
    expect(source).toContain("submitAppointmentRequestAction");
    expect(source).toContain("if (pending) return");
    expect(source).toContain('result.code === "RATE_LIMITED"');
    expect(source).toContain("toast.warning(result.error");
    expect(source).toContain("toast.error(result.error");
    expect(source).toContain("toast.success(message");
    expect(source).toContain(
      "`storefront-appointment-submit-${result.requestId}`",
    );
    expect(source).toContain('id: "storefront-appointment-rate-limit"');
    expect(source).toContain('id: "storefront-appointment-submit"');
    expect(source).toContain("setIdempotencyKey(createIdempotencyKey())");
    expect(source).toContain("setValues(EMPTY_VALUES)");
  });

  it("wires quotation submit success and typed failures through toast", () => {
    const source = readSrc(
      "src/components/storefront/quotation-request-form.tsx",
    );

    expect(source).toContain(
      'import { toast } from "@/components/notifications/toast"',
    );
    expect(source).toContain("submitQuotationInquiryAction");
    expect(source).toContain("if (pending) return");
    expect(source).toContain('result.code === "RATE_LIMITED"');
    expect(source).toContain("toast.warning(result.error");
    expect(source).toContain("toast.error(result.error");
    expect(source).toContain("toast.success(message");
    expect(source).toContain(
      "`storefront-quotation-submit-${result.inquiryId}`",
    );
    expect(source).toContain('id: "storefront-quotation-rate-limit"');
    expect(source).toContain('id: "storefront-quotation-submit"');
    expect(source).toContain("setIdempotencyKey(createIdempotencyKey())");
    expect(source).toContain("setValues(EMPTY_VALUES)");
  });

  it("uses a friendly VALIDATION summary instead of raw result.error", () => {
    const summary = "Please review the required fields and try again.";

    for (const file of [
      "src/components/storefront/appointment-request-form.tsx",
      "src/components/storefront/quotation-request-form.tsx",
    ] as const) {
      const source = readSrc(file);
      expect(source).toContain(
        `const STOREFRONT_VALIDATION_SUMMARY =\n  "${summary}";`,
      );
      expect(source).toContain('result.code === "VALIDATION"');
      expect(source).toContain("toast.error(STOREFRONT_VALIDATION_SUMMARY");
      expect(source).toContain("setError(STOREFRONT_VALIDATION_SUMMARY)");

      const validationIndex = source.indexOf('result.code === "VALIDATION"');
      expect(validationIndex).toBeGreaterThan(-1);
      const elseIndex = source.indexOf("} else {", validationIndex);
      expect(elseIndex).toBeGreaterThan(validationIndex);
      const validationBranch = source.slice(validationIndex, elseIndex);
      expect(validationBranch).not.toContain("result.error");
      expect(validationBranch).toContain("STOREFRONT_VALIDATION_SUMMARY");
    }
  });

  it("avoids duplicate live-region announcements for toasted banners", () => {
    for (const file of [
      "src/components/storefront/appointment-request-form.tsx",
      "src/components/storefront/quotation-request-form.tsx",
    ] as const) {
      const source = readSrc(file);
      expect(source).toContain("errorFromToast");
      expect(source).toContain("successFromToast");
      expect(source).toContain(
        "aria-hidden={errorFromToast ? true : undefined}",
      );
      expect(source).toContain(
        "aria-hidden={successFromToast ? true : undefined}",
      );
      expect(source).toContain('role={errorFromToast ? undefined : "alert"}');
      expect(source).toContain(
        'role={successFromToast ? undefined : "status"}',
      );
    }
  });

  it("does not alter Server Action result contracts or adjacent storefront domains", () => {
    const appointmentResult = readSrc(
      "src/modules/storefront/appointments/result.ts",
    );
    const quotationResult = readSrc(
      "src/modules/storefront/quotations/result.ts",
    );
    const pkg = JSON.parse(readSrc("package.json")) as {
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
    };

    expect(appointmentResult).toContain("export type AppointmentSubmitResult");
    expect(appointmentResult).toContain("RATE_LIMITED");
    expect(quotationResult).toContain("export type QuotationSubmitResult");
    expect(quotationResult).toContain("RATE_LIMITED");
    expect(
      { ...pkg.dependencies, ...pkg.devDependencies }.sonner,
    ).toBeUndefined();
  });
});
