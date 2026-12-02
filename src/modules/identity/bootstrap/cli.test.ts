import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  normalizeBootstrapArgv,
  parseBootstrapEmailArg,
  resolveBootstrapSecret,
} from "@/modules/identity/bootstrap/cli";

describe("bootstrap Super Admin CLI helpers", () => {
  it("loads dotenv/config before database or secret access in the CLI entrypoint", () => {
    const source = fs.readFileSync(
      path.join(process.cwd(), "scripts/bootstrap-super-admin.ts"),
      "utf8",
    );
    const dotenvImport = source.indexOf('import "dotenv/config"');
    const secretResolve = source.indexOf("resolveBootstrapSecret");
    const prismaClient = source.indexOf("getPrismaClient");
    expect(dotenvImport).toBeGreaterThanOrEqual(0);
    expect(secretResolve).toBeGreaterThan(dotenvImport);
    expect(prismaClient).toBeGreaterThan(dotenvImport);
    expect(source).not.toContain("AUTH_SECRET");
    expect(source).not.toContain("STAFF_MFA_ENCRYPTION_KEY");
  });

  it("strips a lone pnpm -- separator from argv", () => {
    expect(normalizeBootstrapArgv(["--", "--email", "a@b.com"])).toEqual([
      "--email",
      "a@b.com",
    ]);
  });

  it("parses --email for direct tsx and pnpm -- invocations", () => {
    expect(parseBootstrapEmailArg(["--email", "Verified@Example.COM"])).toBe(
      "verified@example.com",
    );
    expect(
      parseBootstrapEmailArg(["--", "--email", "Verified@Example.COM"]),
    ).toBe("verified@example.com");
  });

  it("rejects missing or invalid --email without mentioning secrets", () => {
    expect(() => parseBootstrapEmailArg([])).toThrow(/Usage:/);
    expect(() => parseBootstrapEmailArg(["--email"])).toThrow(/Usage:/);
    expect(() => parseBootstrapEmailArg(["--email", "--flag"])).toThrow(
      /Usage:/,
    );
    expect(() => parseBootstrapEmailArg(["--email", "not-an-email"])).toThrow(
      /Invalid --email/,
    );

    for (const argv of [[], ["--email"], ["--email", "bad"]]) {
      try {
        parseBootstrapEmailArg(argv);
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        const message = (error as Error).message;
        expect(message).not.toMatch(/BOOTSTRAP_SECRET|AUTH_SECRET|password/i);
      }
    }
  });

  it("requires BOOTSTRAP_SECRET and never substitutes auth/MFA secrets", () => {
    expect(() => resolveBootstrapSecret({})).toThrow(
      /BOOTSTRAP_SECRET is required/,
    );
    expect(() =>
      resolveBootstrapSecret({
        AUTH_SECRET: "auth-only",
        STAFF_MFA_ENCRYPTION_KEY: "mfa-only",
      }),
    ).toThrow(/BOOTSTRAP_SECRET is required/);

    expect(
      resolveBootstrapSecret({
        BOOTSTRAP_SECRET: "  bootstrap-value  ",
        AUTH_SECRET: "auth-only",
      }),
    ).toBe("bootstrap-value");
  });

  it("preserves an already-set BOOTSTRAP_SECRET over a later simulated dotenv fill", () => {
    const env: Record<string, string | undefined> = {
      BOOTSTRAP_SECRET: "process-level-wins",
    };
    // Simulate dotenv default non-override: only set when missing.
    if (!env.BOOTSTRAP_SECRET) {
      env.BOOTSTRAP_SECRET = "from-dotenv-file";
    }
    expect(resolveBootstrapSecret(env)).toBe("process-level-wins");
  });
});
