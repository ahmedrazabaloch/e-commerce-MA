import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function readSrc(...parts: string[]): string {
  return fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");
}

describe("admin Phase 1 form submission reliability", () => {
  it("product form uses preventDefault submit (not React form action reset)", () => {
    const source = readSrc("src/components/admin/product-form.tsx");
    expect(source).toContain("event.preventDefault()");
    expect(source).toContain("new FormData(event.currentTarget)");
    expect(source).toContain("onSubmit={onSubmit}");
    expect(source).not.toMatch(/<form\s+action=\{onSubmit\}/);
    expect(source).toContain("if (pending)");
    expect(source).toContain("disabled={pending}");
    expect(source).toContain("nextSlugFromNameChange");
    expect(source).toContain("slugManuallyEdited");
    expect(source).toContain("value={name}");
    expect(source).toContain("value={slug}");
  });

  it("product form keeps values on failure and redirects only on success", () => {
    const source = readSrc("src/components/admin/product-form.tsx");
    // Failure path sets error and returns — no reset()/form reset.
    expect(source).toContain("if (!result.ok)");
    expect(source).toContain("setError(result.error)");
    expect(source).not.toContain(".reset(");
    expect(source).not.toContain("form.reset");
    // Success still navigates to the product detail page.
    expect(source).toContain(
      "router.push(`/admin/products/${result.data.id}`)",
    );
    expect(source).toContain("createProductAdminAction(payload)");
  });

  it("category and fabric forms use the same preventDefault pattern", () => {
    for (const file of [
      "src/components/admin/category-form.tsx",
      "src/components/admin/fabric-form.tsx",
    ]) {
      const source = readSrc(file);
      expect(source).toContain("event.preventDefault()");
      expect(source).toContain("new FormData(event.currentTarget)");
      expect(source).toContain("onSubmit={onSubmit}");
      expect(source).not.toMatch(/<form\s+action=\{onSubmit\}/);
      expect(source).toContain("if (pending)");
      expect(source).toContain("disabled={pending}");
      expect(source).toContain("if (!result.ok)");
      expect(source).toContain("setError(result.error)");
      expect(source).not.toContain(".reset(");
      expect(source).not.toContain("form.reset");
    }
  });

  it("product service still creates products as DRAFT", () => {
    const source = readSrc("src/modules/catalog/products/product-service.ts");
    expect(source).toMatch(/status:\s*"DRAFT"/);
  });
});

describe("admin Phase 1 logout chrome", () => {
  it("desktop sidebar and mobile drawer reuse SignOutButton / signOutAction", () => {
    const shell = readSrc("src/components/admin/admin-shell.tsx");
    const signOutButton = readSrc("src/components/auth/sign-out-button.tsx");

    expect(shell).toContain("import { SignOutButton }");
    expect(shell).toContain('label="Logout"');
    // Desktop footer + mobile drawer each render Logout.
    expect(shell.match(/label="Logout"/g)?.length).toBe(2);
    expect(shell).not.toContain('href="/logout"');
    expect(shell).not.toContain("signOut(");

    expect(signOutButton).toContain("signOutAction");
    expect(signOutButton).toContain("<form action={signOutAction}>");
  });

  it("storefront SignOutButton usage remains on the shared component", () => {
    const storefront = readSrc("src/components/storefront/auth-nav-links.tsx");
    expect(storefront).toContain("SignOutButton");
  });

  it("admin page access still redirects unauthenticated users to login", () => {
    const source = readSrc("src/modules/catalog/admin/page-access.ts");
    expect(source).toContain(
      "redirect(`/auth/login?callbackUrl=${encodeURIComponent(callbackPath)}`)",
    );
  });
});
