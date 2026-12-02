import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("global interactive cursor policy", () => {
  const globalsCss = fs.readFileSync(
    path.join(process.cwd(), "src/app/globals.css"),
    "utf8",
  );

  it("applies pointer cursor to genuine interactive selectors only", () => {
    expect(globalsCss).toContain('a[href]:not([aria-disabled="true"])');
    expect(globalsCss).toContain(
      'button:not(:disabled):not([aria-disabled="true"])',
    );
    expect(globalsCss).toContain(
      '[role="button"]:not(:disabled):not([aria-disabled="true"])',
    );
    expect(globalsCss).toContain(
      'select:not(:disabled):not([aria-disabled="true"])',
    );
    expect(globalsCss).toContain('summary:not([aria-disabled="true"])');
    expect(globalsCss).toMatch(
      /a\[href\]:not\(\[aria-disabled="true"\]\)[\s\S]*?\{\s*cursor:\s*pointer;/,
    );
    expect(globalsCss).toMatch(
      /select:not\(:disabled\):not\(\[aria-disabled="true"\]\)[\s\S]*?\{\s*cursor:\s*pointer;/,
    );
  });

  it("forces non-pointer cursor for disabled and aria-disabled controls", () => {
    expect(globalsCss).toContain('a[href][aria-disabled="true"]');
    expect(globalsCss).toContain("button:disabled");
    expect(globalsCss).toContain('button[aria-disabled="true"]');
    expect(globalsCss).toContain('[role="button"][aria-disabled="true"]');
    expect(globalsCss).toContain("select:disabled");
    expect(globalsCss).toContain('select[aria-disabled="true"]');
    expect(globalsCss).toContain('summary[aria-disabled="true"]');
    expect(globalsCss).toMatch(
      /a\[href\]\[aria-disabled="true"\][\s\S]*?\{\s*cursor:\s*default;/,
    );
    expect(globalsCss).toMatch(
      /select:disabled[\s\S]*?select\[aria-disabled="true"\][\s\S]*?\{\s*cursor:\s*default;/,
    );
  });

  it("does not apply a universal pointer cursor", () => {
    expect(globalsCss).not.toMatch(/\*\s*\{[^}]*cursor:\s*pointer/);
    expect(globalsCss).not.toContain("* { cursor: pointer");
    expect(globalsCss).not.toContain("cursor: pointer !important");
  });
});
