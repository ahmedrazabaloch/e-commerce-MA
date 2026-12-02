import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function readSrc(...parts: string[]): string {
  return fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");
}

describe("Phase D4-B2 hero slides admin toast contracts", () => {
  it("wires confirmed success and typed failure toasts through the shared helper", () => {
    const source = readSrc("src/components/admin/hero-slides-manager.tsx");

    expect(source).toContain("notifyAdminMutationSuccess");
    expect(source).toContain("notifyAdminMutationFailure");
    expect(source).toContain('id: "admin-hero-create"');
    expect(source).toContain("admin-hero-create-${result.data.id}");
    expect(source).toContain('id: "admin-hero-meta"');
    expect(source).toContain("admin-hero-meta-${result.data.id}");
    expect(source).toContain('id: "admin-hero-publish"');
    expect(source).toContain("admin-hero-publish-${result.data.id}");
    expect(source).toContain('id: "admin-hero-unpublish"');
    expect(source).toContain("admin-hero-unpublish-${result.data.id}");
    expect(source).toContain('id: "admin-hero-enable"');
    expect(source).toContain('id: "admin-hero-reorder"');
    expect(source).toContain('admin-hero-reorder-${orderedSlideIds.join("-")}');
    expect(source).toContain('id: "admin-hero-delete"');
    expect(source).toContain("admin-hero-delete-${slideId}");
    expect(source).toContain("Desktop image uploaded.");
    expect(source).toContain("Mobile image uploaded.");
    expect(source).toContain("admin-hero-upload-${slot}-${result.data.id}");
    expect(source).toMatch(
      /if \(!result\.ok\) \{\s*notifyAdminMutationFailure/,
    );
  });

  it("keeps client file and count validation inline without toast helpers", () => {
    const source = readSrc("src/components/admin/hero-slides-manager.tsx");

    expect(source).toContain("validateClientFile");
    expect(source).toContain("Image exceeds the 12 MB hero size limit.");
    expect(source).toContain("HERO_SLIDE_MAX_COUNT");
    expect(source).toContain("setProgress(`Uploading ${slot} image…`)");
    expect(source).toContain('aria-live="polite"');

    const createBlock = source.slice(
      source.indexOf("function onCreateSlide"),
      source.indexOf("function onUploadSlot"),
    );
    const maxCountGuard = createBlock.match(
      /if \(slides\.length >= HERO_SLIDE_MAX_COUNT\) \{[\s\S]*?\n    \}/,
    )?.[0];
    expect(maxCountGuard).toBeTruthy();
    expect(maxCountGuard).toContain("setError(");
    expect(maxCountGuard).toContain("return;");
    expect(maxCountGuard).not.toContain("notifyAdminMutation");

    const uploadBlock = source.slice(
      source.indexOf("function onUploadSlot"),
      source.indexOf("function onSaveMeta"),
    );
    const clientGuard = uploadBlock.match(
      /if \(clientError\) \{[\s\S]*?\n    \}/,
    )?.[0];
    expect(uploadBlock).toContain(
      "const clientError = validateClientFile(file)",
    );
    expect(clientGuard).toBeTruthy();
    expect(clientGuard).toContain("setError(clientError)");
    expect(clientGuard).toContain("return;");
    expect(clientGuard).not.toContain("notifyAdminMutation");
  });

  it("avoids duplicate screen-reader announcements for server errors", () => {
    const source = readSrc("src/components/admin/hero-slides-manager.tsx");
    expect(source).toContain("errorFromServer");
    expect(source).toContain(
      "aria-hidden={errorFromServer ? true : undefined}",
    );
    expect(source).toContain('role={errorFromServer ? undefined : "alert"}');
  });

  it("preserves delete confirmation, upload slots, and motion polish", () => {
    const source = readSrc("src/components/admin/hero-slides-manager.tsx");
    expect(source).toContain("Delete hero slide?");
    expect(source).toContain("setDeleteTargetId");
    expect(source).toContain('slot: "desktop" | "mobile"');
    expect(source).toContain("uploadHomepageHeroSlotAdminAction");
    expect(source).toContain("motion-reduce:animate-none");
    expect(source).not.toContain("hero-carousel");
  });

  it("does not alter HomepageAdminResult contracts or public carousel modules", () => {
    const result = readSrc("src/modules/storefront/hero/result.ts");
    const actions = readSrc("src/modules/storefront/hero/actions.ts");
    const carousel = readSrc(
      "src/components/storefront/home/hero-carousel.tsx",
    );
    const pkg = JSON.parse(readSrc("package.json")) as {
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
    };

    expect(result).toContain("export type HomepageAdminResult");
    expect(result).toContain("SCHEMA_UNAVAILABLE");
    expect(result).toContain("RATE_LIMITED");
    expect(actions).toContain("createHomepageHeroSlideAdminAction");
    expect(actions).toContain("uploadHomepageHeroSlotAdminAction");
    expect(carousel).toContain("HERO_AUTOPLAY_MS");
    expect(carousel).not.toContain("notifyAdminMutation");
    expect(
      { ...pkg.dependencies, ...pkg.devDependencies }.sonner,
    ).toBeUndefined();
  });
});
