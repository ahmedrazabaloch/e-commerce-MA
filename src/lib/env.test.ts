import { describe, expect, it } from "vitest";
import { parseEnv } from "@/lib/env";

describe("parseEnv", () => {
  it("accepts an empty environment because Step 1 requires no variables", () => {
    const env = parseEnv({});

    expect(env.DATABASE_URL).toBeUndefined();
    expect(env.AUTH_SECRET).toBeUndefined();
    expect(env.REDIS_URL).toBeUndefined();
    expect(env.ELASTICSEARCH_URL).toBeUndefined();
  });

  it("treats blank optional placeholders as unset", () => {
    const env = parseEnv({
      DATABASE_URL: "",
      AUTH_SECRET: "",
      SMTP_HOST: "",
    });

    expect(env.DATABASE_URL).toBeUndefined();
    expect(env.AUTH_SECRET).toBeUndefined();
    expect(env.SMTP_HOST).toBeUndefined();
  });

  it("accepts a well-formed optional database URL when provided", () => {
    const env = parseEnv({
      DATABASE_URL: "postgresql://user:password@localhost:5432/mehmooda_aftab",
    });

    expect(env.DATABASE_URL).toBe(
      "postgresql://user:password@localhost:5432/mehmooda_aftab",
    );
  });

  it("rejects an invalid optional database URL when provided", () => {
    expect(() => parseEnv({ DATABASE_URL: "not-a-valid-url" })).toThrow(
      /Invalid environment configuration/,
    );
  });

  it("accepts optional auth MFA and bootstrap placeholders when well-formed", () => {
    const env = parseEnv({
      AUTH_SECRET: "test-auth-secret",
      STAFF_MFA_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString("base64"),
      BOOTSTRAP_SECRET: "test-bootstrap-secret",
    });

    expect(env.AUTH_SECRET).toBe("test-auth-secret");
    expect(env.STAFF_MFA_ENCRYPTION_KEY).toBeDefined();
    expect(env.BOOTSTRAP_SECRET).toBe("test-bootstrap-secret");
  });

  it("accepts optional isolated test database URLs when well-formed", () => {
    const env = parseEnv({
      SEED_TEST_DATABASE_URL:
        "postgresql://user:password@localhost:5432/mehmooda_aftab_dev_seed_test",
      INTEGRATION_TEST_DATABASE_URL:
        "postgresql://user:password@localhost:5432/mehmooda_aftab_dev_identity_test",
    });

    expect(env.SEED_TEST_DATABASE_URL).toContain("_seed_test");
    expect(env.INTEGRATION_TEST_DATABASE_URL).toContain("_identity_test");
  });

  it("accepts optional appointment notification recipient", () => {
    const env = parseEnv({
      APPOINTMENT_NOTIFY_EMAIL: "appointments@example.com",
      EMAIL_FROM: "Mehmooda Aftab <noreply@example.com>",
    });

    expect(env.APPOINTMENT_NOTIFY_EMAIL).toBe("appointments@example.com");
    expect(env.EMAIL_FROM).toBe("Mehmooda Aftab <noreply@example.com>");
  });
});
