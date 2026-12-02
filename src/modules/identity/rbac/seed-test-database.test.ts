import { describe, expect, it } from "vitest";
import { resolveSeedTestDatabaseUrl } from "@/modules/identity/rbac/seed-test-database";

const DEV_URL = "postgresql://user:password@localhost:5432/mehmooda_aftab_dev";
const SEED_URL =
  "postgresql://user:password@localhost:5432/mehmooda_aftab_dev_seed_test";
const INTEGRATION_URL =
  "postgresql://user:password@localhost:5432/mehmooda_aftab_dev_identity_test";

describe("resolveSeedTestDatabaseUrl", () => {
  it("derives a *_seed_test sibling and never returns DATABASE_URL", () => {
    const resolved = resolveSeedTestDatabaseUrl({
      DATABASE_URL: DEV_URL,
    });
    expect(resolved).toBe(SEED_URL);
    expect(resolved).not.toBe(DEV_URL);
  });

  it("rejects an explicit seed URL equal to DATABASE_URL", () => {
    expect(() =>
      resolveSeedTestDatabaseUrl({
        DATABASE_URL: DEV_URL,
        SEED_TEST_DATABASE_URL: DEV_URL,
      }),
    ).toThrow(/must not equal DATABASE_URL/);
  });

  it("rejects an explicit seed URL that does not end with _test", () => {
    expect(() =>
      resolveSeedTestDatabaseUrl({
        DATABASE_URL: DEV_URL,
        SEED_TEST_DATABASE_URL:
          "postgresql://user:password@localhost:5432/mehmooda_aftab_seed",
      }),
    ).toThrow(/must end with the `_test` suffix/);
  });

  it("rejects an explicit seed URL equal to INTEGRATION_TEST_DATABASE_URL", () => {
    expect(() =>
      resolveSeedTestDatabaseUrl({
        DATABASE_URL: DEV_URL,
        SEED_TEST_DATABASE_URL: INTEGRATION_URL,
        INTEGRATION_TEST_DATABASE_URL: INTEGRATION_URL,
      }),
    ).toThrow(/must not equal INTEGRATION_TEST_DATABASE_URL/);
  });
});
