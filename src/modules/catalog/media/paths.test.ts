import path from "node:path";
import { describe, expect, it } from "vitest";
import { CatalogDomainError } from "@/modules/catalog/errors";
import {
  mediaVersionFromChecksum,
  relativeOriginalPath,
  relativeVariantPath,
  resolveSafeMediaAbsolutePath,
} from "@/modules/catalog/media/paths";

describe("media paths", () => {
  it("builds relative locators from trusted ids", () => {
    expect(
      relativeOriginalPath("productid01", "imageid01xxxx", "image/jpeg"),
    ).toBe("products/productid01/original/imageid01xxxx.jpg");
    expect(relativeVariantPath("productid01", "imageid01xxxx", "webp")).toBe(
      "products/productid01/variants/imageid01xxxx.webp",
    );
  });

  it("builds versioned locators for crash-safe replacement", () => {
    const version = mediaVersionFromChecksum("abcdef0123456789deadbeef");
    expect(version).toBe("abcdef0123456789");
    expect(
      relativeOriginalPath(
        "productid01",
        "imageid01xxxx",
        "image/png",
        version,
      ),
    ).toBe("products/productid01/original/imageid01xxxx.abcdef0123456789.png");
    expect(
      relativeVariantPath("productid01", "imageid01xxxx", "avif", version),
    ).toBe("products/productid01/variants/imageid01xxxx.abcdef0123456789.avif");
  });

  it("rejects traversal and absolute paths", () => {
    const root = path.resolve("media-test-root");
    expect(() => resolveSafeMediaAbsolutePath("../etc/passwd", root)).toThrow(
      CatalogDomainError,
    );
    expect(() => resolveSafeMediaAbsolutePath("/tmp/escape", root)).toThrow(
      CatalogDomainError,
    );
    expect(() => resolveSafeMediaAbsolutePath("products\\evil", root)).toThrow(
      CatalogDomainError,
    );
  });
});
