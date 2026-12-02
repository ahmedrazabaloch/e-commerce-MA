import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { humanizeAdminStatusLabel } from "@/components/admin/admin-status";

function readSrc(...parts: string[]): string {
  return fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");
}

describe("Admin Phase C1 — catalog listing primitives", () => {
  it("wires products listing to shared filter, table, pagination, and dual actions", () => {
    const source = readSrc("src/app/(admin)/admin/products/page.tsx");
    expect(source).toContain("AdminFilterBar");
    expect(source).toContain("AdminDataTable");
    expect(source).toContain("AdminPagination");
    expect(source).toContain("AdminLinkButton");
    expect(source).toContain("AdminButton");
    expect(source).toContain("StatusBadge");
    expect(source).toContain("humanizeAdminStatusLabel");
    expect(source).toContain("`/admin/products/${product.id}`");
    expect(source).toContain("`/admin/products/${product.id}/edit`");
    expect(source).toMatch(/>\s*View\s*</);
    expect(source).toMatch(/>\s*Edit\s*</);
    expect(source).toContain("PAGE_SIZE = 20");
    expect(source).toContain('name="q"');
    expect(source).toContain('name="status"');
    expect(source).toContain("includeArchived");
    expect(source).not.toContain("text-stone-");
  });

  it("wires categories listing to shared table with Edit and activation controls", () => {
    const source = readSrc("src/app/(admin)/admin/categories/page.tsx");
    expect(source).toContain("AdminDataTable");
    expect(source).toContain("AdminLinkButton");
    expect(source).toContain("StatusBadge");
    expect(source).toContain("CategoryActivationControls");
    expect(source).toContain("href={`/admin/categories/${category.id}/edit`}");
    expect(source).toContain(
      'status={category.isActive ? "ACTIVE" : "INACTIVE"}',
    );
    expect(source).toContain("includeInactive: true");
    expect(source).not.toContain("text-stone-");
    expect(source).not.toContain("text-emerald");
  });

  it("wires fabrics listing to shared filter/table and preserves code search", () => {
    const source = readSrc("src/app/(admin)/admin/fabrics/page.tsx");
    expect(source).toContain("AdminFilterBar");
    expect(source).toContain("AdminDataTable");
    expect(source).toContain("AdminLinkButton");
    expect(source).toContain("FabricActivationControls");
    expect(source).toContain('name="q"');
    expect(source).toContain("fabric.code.toLowerCase().includes(q)");
    expect(source).toContain("href={`/admin/fabrics/${fabric.id}/edit`}");
    expect(source).not.toContain("text-stone-");
  });

  it("humanizes INACTIVE for taxonomy badges", () => {
    expect(humanizeAdminStatusLabel("INACTIVE")).toBe("Inactive");
    expect(humanizeAdminStatusLabel("ACTIVE")).toBe("Active");
  });
});
