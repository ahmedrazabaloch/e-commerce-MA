import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function readSrc(...parts: string[]): string {
  return fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");
}

describe("Admin Phase D4 — catalog create-page polish", () => {
  it("aligns product create chrome with Phase A without changing form wiring", () => {
    const page = readSrc("src/app/(admin)/admin/products/new/page.tsx");
    expect(page).toContain("AdminLinkButton");
    expect(page).toContain("AdminPageHeader");
    expect(page).toContain("AdminPanel");
    expect(page).toContain('mode="create"');
    expect(page).toContain("<ProductForm");
    expect(page).toContain("Creates as DRAFT");
    expect(page).toContain("requireAdminCatalogPageAccess");
    expect(page).toContain("includeInactive: false");
    expect(page).toContain("space-y-6");
    expect(page).not.toContain("text-stone-");
    expect(page).not.toContain('from "next/link"');
  });

  it("aligns category create chrome and keeps create-only form mount", () => {
    const page = readSrc("src/app/(admin)/admin/categories/new/page.tsx");
    expect(page).toContain("AdminLinkButton");
    expect(page).toContain('<CategoryForm mode="create" />');
    expect(page).toContain("lowercase kebab-case");
    expect(page).toContain("requireAdminCatalogPageAccess");
    expect(page).not.toContain("text-stone-");
    expect(page).not.toContain("CategoryActivationControls");
    expect(page).not.toContain('from "next/link"');
  });

  it("aligns fabric create chrome and preserves exact-code guidance", () => {
    const page = readSrc("src/app/(admin)/admin/fabrics/new/page.tsx");
    expect(page).toContain("AdminLinkButton");
    expect(page).toContain('<FabricForm mode="create" />');
    expect(page).toContain("preserved exactly");
    expect(page).toContain("requireAdminCatalogPageAccess");
    expect(page).not.toContain("text-stone-");
    expect(page).not.toContain("FabricActivationControls");
    expect(page).not.toContain('from "next/link"');
  });

  it("does not modify shared forms, edit pages, listings, or shell in D4", () => {
    const productForm = readSrc("src/components/admin/product-form.tsx");
    const categoryForm = readSrc("src/components/admin/category-form.tsx");
    const fabricForm = readSrc("src/components/admin/fabric-form.tsx");
    const productEdit = readSrc(
      "src/app/(admin)/admin/products/[productId]/edit/page.tsx",
    );
    const categoryEdit = readSrc(
      "src/app/(admin)/admin/categories/[categoryId]/edit/page.tsx",
    );
    const productsList = readSrc("src/app/(admin)/admin/products/page.tsx");
    const shell = readSrc("src/components/admin/admin-shell.tsx");

    expect(productForm).toContain("ProductFormSection");
    expect(categoryForm).toContain("CategoryFormSection");
    expect(fabricForm).toContain("FabricFormSection");
    expect(productEdit).toContain('mode="edit"');
    expect(categoryEdit).toContain("CategoryActivationControls");
    expect(productsList).toContain("AdminDataTable");
    expect(shell).toContain("AdminShell");
  });
});
