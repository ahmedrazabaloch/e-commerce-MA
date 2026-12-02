import path from "node:path";
import { describe, expect, it } from "vitest";
import { resolveMediaRoot } from "@/modules/catalog/media/media-root";

describe("resolveMediaRoot", () => {
  it("allows relative MEDIA_ROOT outside production", () => {
    const root = resolveMediaRoot({
      NODE_ENV: "development",
      MEDIA_ROOT: "media",
    });
    expect(path.isAbsolute(root)).toBe(true);
    expect(root.endsWith(`${path.sep}media`)).toBe(true);
  });

  it("defaults to ./media outside production when unset", () => {
    const root = resolveMediaRoot({ NODE_ENV: "test" });
    expect(root.endsWith(`${path.sep}media`)).toBe(true);
  });

  it("requires absolute MEDIA_ROOT in production", () => {
    expect(() =>
      resolveMediaRoot({
        NODE_ENV: "production",
        MEDIA_ROOT: "media",
      }),
    ).toThrow(/absolute/i);

    expect(() =>
      resolveMediaRoot({
        NODE_ENV: "production",
      }),
    ).toThrow(/MEDIA_ROOT must be set/i);

    const absolute = path.resolve("/var/lib/mehmooda-aftab/media");
    expect(
      resolveMediaRoot({
        NODE_ENV: "production",
        MEDIA_ROOT: absolute,
      }),
    ).toBe(absolute);
  });
});
