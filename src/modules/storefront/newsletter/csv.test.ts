import { describe, expect, it } from "vitest";
import {
  csvEscapeField,
  neutralizeCsvFormulaInjection,
} from "@/modules/storefront/newsletter/csv";

describe("newsletter CSV formula neutralization", () => {
  it("prefixes dangerous formula starters including whitespace", () => {
    expect(neutralizeCsvFormulaInjection("=1+1")).toBe("'=1+1");
    expect(neutralizeCsvFormulaInjection("+cmd")).toBe("'+cmd");
    expect(neutralizeCsvFormulaInjection("-2+3")).toBe("'-2+3");
    expect(neutralizeCsvFormulaInjection("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(neutralizeCsvFormulaInjection('  =HYPERLINK("x")')).toBe(
      '\'  =HYPERLINK("x")',
    );
    expect(neutralizeCsvFormulaInjection("\t=cmd")).toBe("'\t=cmd");
  });

  it("leaves normal emails and ISO dates unchanged", () => {
    expect(neutralizeCsvFormulaInjection("guest@example.com")).toBe(
      "guest@example.com",
    );
    expect(neutralizeCsvFormulaInjection("2026-11-07T00:00:00.000Z")).toBe(
      "2026-11-07T00:00:00.000Z",
    );
    expect(neutralizeCsvFormulaInjection("ACTIVE")).toBe("ACTIVE");
    expect(neutralizeCsvFormulaInjection("")).toBe("");
  });

  it("still quotes commas and embedded quotes after neutralization", () => {
    expect(csvEscapeField('=cmd,"x"')).toBe('"\'=cmd,""x"""');
    expect(csvEscapeField("plain,value")).toBe('"plain,value"');
  });
});
