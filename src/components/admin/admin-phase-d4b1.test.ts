import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function readSrc(...parts: string[]): string {
  return fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");
}

const CLIENTS = [
  "src/components/admin/product-form.tsx",
  "src/components/admin/product-lifecycle-controls.tsx",
  "src/components/admin/related-products-form.tsx",
  "src/components/admin/product-image-manager.tsx",
  "src/components/admin/category-form.tsx",
  "src/components/admin/category-activation-controls.tsx",
  "src/components/admin/fabric-form.tsx",
  "src/components/admin/fabric-activation-controls.tsx",
] as const;

describe("Phase D4-B1 catalog admin toast contracts", () => {
  it("wires confirmed success and typed failure toasts through the shared helper", () => {
    for (const file of CLIENTS) {
      const source = readSrc(file);
      expect(source).toContain("notifyAdminMutationSuccess");
      expect(source).toContain("notifyAdminMutationFailure");
      expect(source).toContain("if (!result.ok)");
      expect(source).toMatch(
        /notifyAdminMutationSuccess[\s\S]*?result\.ok|if \(!result\.ok\)[\s\S]*?notifyAdminMutationFailure/,
      );
    }
  });

  it("keeps client field/file validation inline without toast helpers", () => {
    const product = readSrc("src/components/admin/product-form.tsx");
    const category = readSrc("src/components/admin/category-form.tsx");
    const images = readSrc("src/components/admin/product-image-manager.tsx");

    expect(product).toContain("FIXED products require a positive PKR price.");
    expect(product).toContain("Client-side validation");
    expect(product).toContain(
      "} catch (err: unknown) {\n        // Client-side validation (price format, etc.) — inline only.\n        setErrorFromServer(false);",
    );
    expect(product).not.toMatch(
      /catch \(err: unknown\) \{[\s\S]*notifyAdminMutation/,
    );

    expect(category).toContain("Sort order must be a non-negative integer.");
    expect(category).toContain("setErrorFromServer(false)");

    expect(images).toContain("validateClientFile");
    expect(images).toContain("Image exceeds the 15 MB size limit.");
    expect(images).toContain('aria-live="polite"');
    expect(images).toContain("setProgress");
  });

  it("avoids duplicate screen-reader announcements for server errors", () => {
    const product = readSrc("src/components/admin/product-form.tsx");
    const images = readSrc("src/components/admin/product-image-manager.tsx");
    const lifecycle = readSrc(
      "src/components/admin/product-lifecycle-controls.tsx",
    );

    expect(product).toContain("errorFromServer");
    expect(product).toContain(
      "aria-hidden={errorFromServer ? true : undefined}",
    );
    expect(images).toContain(
      "aria-hidden={errorFromServer ? true : undefined}",
    );
    expect(lifecycle).toContain('aria-hidden="true"');
  });

  it("does not alter CatalogAdminResult contracts or install toast libraries", () => {
    const result = readSrc("src/modules/catalog/admin/result.ts");
    const pkg = JSON.parse(readSrc("package.json")) as {
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
    };
    expect(result).toContain("export type CatalogAdminResult");
    expect(result).toContain("RATE_LIMITED");
    expect(
      { ...pkg.dependencies, ...pkg.devDependencies }.sonner,
    ).toBeUndefined();
  });
});
