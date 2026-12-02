import { describe, expect, it } from "vitest";
import { resolveIntegrationTestDatabaseUrl } from "@/modules/identity/testing/integration-test-database";

const DEV_URL = "postgresql://user:password@localhost:5432/mehmooda_aftab_dev";
const SEED_URL =
  "postgresql://user:password@localhost:5432/mehmooda_aftab_dev_seed_test";
const INTEGRATION_URL =
  "postgresql://user:password@localhost:5432/mehmooda_aftab_dev_identity_test";

describe("resolveIntegrationTestDatabaseUrl", () => {
  it("fails closed when INTEGRATION_TEST_DATABASE_URL is missing", () => {
    expect(() =>
      resolveIntegrationTestDatabaseUrl({
        DATABASE_URL: DEV_URL,
      }),
    ).toThrow(/INTEGRATION_TEST_DATABASE_URL is required/);
  });

  it("rejects a test URL equal to DATABASE_URL", () => {
    expect(() =>
      resolveIntegrationTestDatabaseUrl({
        DATABASE_URL: INTEGRATION_URL,
        INTEGRATION_TEST_DATABASE_URL: INTEGRATION_URL,
      }),
    ).toThrow(/must not equal DATABASE_URL/);
  });

  it("rejects a database name that does not end with _test", () => {
    expect(() =>
      resolveIntegrationTestDatabaseUrl({
        DATABASE_URL: DEV_URL,
        INTEGRATION_TEST_DATABASE_URL:
          "postgresql://user:password@localhost:5432/mehmooda_aftab_integration",
      }),
    ).toThrow(/must end with the `_test` suffix/);
  });

  it("rejects a test URL equal to SEED_TEST_DATABASE_URL", () => {
    expect(() =>
      resolveIntegrationTestDatabaseUrl({
        DATABASE_URL: DEV_URL,
        SEED_TEST_DATABASE_URL: SEED_URL,
        INTEGRATION_TEST_DATABASE_URL: SEED_URL,
      }),
    ).toThrow(/must not equal SEED_TEST_DATABASE_URL/);
  });

  it("accepts a valid dedicated integration test URL", () => {
    const resolved = resolveIntegrationTestDatabaseUrl({
      DATABASE_URL: DEV_URL,
      SEED_TEST_DATABASE_URL: SEED_URL,
      INTEGRATION_TEST_DATABASE_URL: INTEGRATION_URL,
    });
    expect(resolved).toBe(INTEGRATION_URL);
  });

  it("never falls back to DATABASE_URL when integration URL is blank", () => {
    expect(() =>
      resolveIntegrationTestDatabaseUrl({
        DATABASE_URL: DEV_URL,
        INTEGRATION_TEST_DATABASE_URL: "",
      }),
    ).toThrow(/INTEGRATION_TEST_DATABASE_URL is required/);
  });
});
