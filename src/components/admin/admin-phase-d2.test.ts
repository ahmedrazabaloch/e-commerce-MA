import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function readSrc(...parts: string[]): string {
  return fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");
}

describe("Admin Phase D2 — product detail & edit polish", () => {
  it("sections product detail with Phase A primitives and keeps read-only vs lifecycle split", () => {
    const detail = readSrc(
      "src/app/(admin)/admin/products/[productId]/page.tsx",
    );
    expect(detail).toContain("AdminDetailSection");
    expect(detail).toContain("AdminDetailField");
    expect(detail).toContain("AdminLinkButton");
    expect(detail).toContain('title="Media"');
    expect(detail).toContain('title="Status"');
    expect(detail).toContain('title="Catalog"');
    expect(detail).toContain('title="SEO"');
    expect(detail).toContain('title="Lifecycle"');
    expect(detail).toContain("Catalog fields below are read-only");
    expect(detail).toContain("Edit Product Details");
    expect(detail).toContain("ProductImageManager");
    expect(detail).toContain("ProductLifecycleControls");
    expect(detail).toContain("RelatedProductsForm");
    expect(detail).not.toContain("ProductForm");
    expect(detail).not.toContain("text-stone-");
    expect(
      (detail.match(/Edit Product Details/g) ?? []).length,
    ).toBeGreaterThanOrEqual(2);
  });

  it("keeps edit page wired to ProductForm with clear back navigation", () => {
    const edit = readSrc(
      "src/app/(admin)/admin/products/[productId]/edit/page.tsx",
    );
    expect(edit).toContain('mode="edit"');
    expect(edit).toContain("<ProductForm");
    expect(edit).toContain("AdminLinkButton");
    expect(edit).toContain("Back to detail");
    expect(edit).toContain("adminGetProduct");
    expect(edit).toContain("requireAdminCatalogPageAccess");
    expect(edit).not.toContain("text-stone-");
  });

  it("groups ProductForm fields without changing save contracts", () => {
    const form = readSrc("src/components/admin/product-form.tsx");
    expect(form).toContain("ProductFormSection");
    expect(form).toContain('title="Identity"');
    expect(form).toContain('title="Content"');
    expect(form).toContain('title="Classification"');
    expect(form).toContain('title="Pricing & availability"');
    expect(form).toContain('title="SEO"');
    expect(form).toContain("createProductAdminAction");
    expect(form).toContain("updateProductAdminAction");
    expect(form).toContain("FIXED products require a positive PKR price.");
    expect(form).toContain("notifyAdminMutationSuccess");
    expect(form).toContain("notifyAdminMutationFailure");
    expect(form).toContain('option value="FIXED"');
    expect(form).toContain('option value="QUOTATION"');
    expect(form).toContain('option value="AVAILABLE"');
    expect(form).toContain('option value="MADE_TO_ORDER"');
    expect(form).toContain("bg-destructive/10");
    expect(form).not.toContain("AdminDetailSection");
    expect(form).not.toContain("text-rose-");
  });

  it("does not redesign category/fabric pages or the admin shell in D2", () => {
    const categories = readSrc("src/app/(admin)/admin/categories/page.tsx");
    const fabrics = readSrc("src/app/(admin)/admin/fabrics/page.tsx");
    const shell = readSrc("src/components/admin/admin-shell.tsx");
    expect(categories).toContain("AdminDataTable");
    expect(fabrics).toContain("AdminDataTable");
    expect(shell).toContain("AdminShell");
  });
});
