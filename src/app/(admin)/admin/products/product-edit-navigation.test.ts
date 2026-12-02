import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function readSrc(...parts: string[]): string {
  return fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");
}

describe("admin product edit navigation CTAs", () => {
  it("lists an Edit action that opens the edit form route", () => {
    const list = readSrc("src/app/(admin)/admin/products/page.tsx");
    expect(list).toContain("Actions");
    expect(list).toContain("`/admin/products/${product.id}/edit`");
    // Phase C1 listing CTAs use AdminLinkButton; label remains Edit.
    expect(list).toMatch(/>\s*Edit\s*<\/AdminLinkButton>/);
    expect(list).toContain("`/admin/products/${product.id}`");
    expect(list).toContain("AdminDataTable");
  });

  it("keeps product name linking to the detail page", () => {
    const list = readSrc("src/app/(admin)/admin/products/page.tsx");
    const nameLinkIndex = list.indexOf(
      "href={`/admin/products/${product.id}`}",
    );
    const editLinkIndex = list.indexOf(
      "href={`/admin/products/${product.id}/edit`}",
    );
    expect(nameLinkIndex).toBeGreaterThan(-1);
    expect(editLinkIndex).toBeGreaterThan(-1);
    expect(nameLinkIndex).toBeLessThan(editLinkIndex);
  });

  it("places a prominent Edit Product Details CTA near read-only fields", () => {
    const detail = readSrc(
      "src/app/(admin)/admin/products/[productId]/page.tsx",
    );
    expect(detail).toContain("Edit Product Details");
    expect(detail).toContain("Catalog fields below are read-only");
    expect(detail).toContain("ProductImageManager");
    expect(detail).toContain("ProductLifecycleControls");
    expect(detail).toContain("RelatedProductsForm");
    expect(detail).not.toContain("ProductForm");
    expect(
      (detail.match(/Edit Product Details/g) ?? []).length,
    ).toBeGreaterThanOrEqual(2);
  });

  it("preserves the dedicated edit page ProductForm wiring", () => {
    const edit = readSrc(
      "src/app/(admin)/admin/products/[productId]/edit/page.tsx",
    );
    expect(edit).toContain('mode="edit"');
    expect(edit).toContain("<ProductForm");
    expect(edit).toContain("adminGetProduct");
  });
});
