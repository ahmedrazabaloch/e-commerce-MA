import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function readSrc(...parts: string[]): string {
  return fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");
}

describe("Admin Phase D3 — category & fabric edit polish", () => {
  it("sections category edit with overview, editable form, and reused activation controls", () => {
    const edit = readSrc(
      "src/app/(admin)/admin/categories/[categoryId]/edit/page.tsx",
    );
    expect(edit).toContain("AdminDetailSection");
    expect(edit).toContain("AdminDetailField");
    expect(edit).toContain("AdminLinkButton");
    expect(edit).toContain("StatusBadge");
    expect(edit).toContain('title="Overview"');
    expect(edit).toContain('title="Status"');
    expect(edit).toContain("CategoryForm");
    expect(edit).toContain('mode="edit"');
    expect(edit).toContain("CategoryActivationControls");
    expect(edit).toContain("category.createdAt");
    expect(edit).toContain("category.updatedAt");
    expect(edit).toContain("category.isActive");
    expect(edit).toContain("requireAdminCatalogPageAccess");
    expect(edit).not.toContain("text-stone-");
    expect(edit).not.toContain("adminListCategories");
  });

  it("sections fabric edit with overview, editable form, and reused activation controls", () => {
    const edit = readSrc(
      "src/app/(admin)/admin/fabrics/[fabricCodeId]/edit/page.tsx",
    );
    expect(edit).toContain("AdminDetailSection");
    expect(edit).toContain("AdminLinkButton");
    expect(edit).toContain("StatusBadge");
    expect(edit).toContain("FabricForm");
    expect(edit).toContain('mode="edit"');
    expect(edit).toContain("FabricActivationControls");
    expect(edit).toContain("fabric.createdAt");
    expect(edit).toContain("fabric.updatedAt");
    expect(edit).toContain("fabric.isActive");
    expect(edit).not.toContain("text-stone-");
  });

  it("groups category/fabric forms without changing save contracts", () => {
    const category = readSrc("src/components/admin/category-form.tsx");
    const fabric = readSrc("src/components/admin/fabric-form.tsx");

    expect(category).toContain("CategoryFormSection");
    expect(category).toContain('title="Identity"');
    expect(category).toContain('title="Content"');
    expect(category).toContain('title="Display & order"');
    expect(category).toContain("createCategoryAdminAction");
    expect(category).toContain("updateCategoryAdminAction");
    expect(category).toContain("Sort order must be a non-negative integer.");
    expect(category).toContain("notifyAdminMutationSuccess");
    expect(category).toContain("bg-destructive/10");
    expect(category).not.toContain("AdminDetailSection");
    expect(category).not.toContain("text-rose-");

    expect(fabric).toContain("FabricFormSection");
    expect(fabric).toContain('title="Identity"');
    expect(fabric).toContain('title="Details"');
    expect(fabric).toContain("createFabricCodeAdminAction");
    expect(fabric).toContain("updateFabricCodeAdminAction");
    expect(fabric).toContain("Distinct codes are preserved exactly");
    expect(fabric).toContain("bg-destructive/10");
    expect(fabric).not.toContain("AdminDetailSection");
    expect(fabric).not.toContain("text-rose-");
  });

  it("does not redesign listings, product pages, create routes, or activation logic in D3", () => {
    const categories = readSrc("src/app/(admin)/admin/categories/page.tsx");
    const fabrics = readSrc("src/app/(admin)/admin/fabrics/page.tsx");
    const categoryNew = readSrc(
      "src/app/(admin)/admin/categories/new/page.tsx",
    );
    const fabricNew = readSrc("src/app/(admin)/admin/fabrics/new/page.tsx");
    const productDetail = readSrc(
      "src/app/(admin)/admin/products/[productId]/page.tsx",
    );
    const categoryActivation = readSrc(
      "src/components/admin/category-activation-controls.tsx",
    );
    const fabricActivation = readSrc(
      "src/components/admin/fabric-activation-controls.tsx",
    );

    expect(categories).toContain("AdminDataTable");
    expect(fabrics).toContain("AdminDataTable");
    expect(categoryNew).toContain('mode="create"');
    expect(fabricNew).toContain('mode="create"');
    expect(productDetail).toContain("ProductLifecycleControls");
    expect(categoryActivation).toContain("activateCategoryAdminAction");
    expect(categoryActivation).toContain("deactivateCategoryAdminAction");
    expect(fabricActivation).toContain("activateFabricCodeAdminAction");
    expect(fabricActivation).toContain("deactivateFabricCodeAdminAction");
  });
});
