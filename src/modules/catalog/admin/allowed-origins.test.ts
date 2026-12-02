import { describe, expect, it } from "vitest";
import {
  getAdminCatalogAllowedOrigins,
  isAllowedAdminCatalogOrigin,
} from "@/modules/catalog/admin/allowed-origins";

describe("admin catalog allowed origins", () => {
  it("parses ADMIN_CATALOG_ALLOWED_ORIGINS when set", () => {
    expect(
      getAdminCatalogAllowedOrigins({
        ADMIN_CATALOG_ALLOWED_ORIGINS:
          "http://localhost:3000, https://admin.example.com",
        AUTH_URL: "http://ignored.example",
      }),
    ).toEqual(["http://localhost:3000", "https://admin.example.com"]);
  });

  it("falls back to AUTH_URL origin", () => {
    expect(
      getAdminCatalogAllowedOrigins({
        AUTH_URL: "http://localhost:3000/auth",
      }),
    ).toEqual(["http://localhost:3000"]);
  });

  it("rejects missing or non-allowlisted origins", () => {
    const env = {
      ADMIN_CATALOG_ALLOWED_ORIGINS: "http://localhost:3000",
    };
    expect(isAllowedAdminCatalogOrigin(null, env)).toBe(false);
    expect(isAllowedAdminCatalogOrigin("https://evil.example", env)).toBe(
      false,
    );
    expect(isAllowedAdminCatalogOrigin("http://localhost:3000", env)).toBe(
      true,
    );
  });
});
