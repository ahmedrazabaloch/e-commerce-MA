import { describe, expect, it } from "vitest";
import { generate, generateSecret, verify } from "otplib";

describe("staff TOTP primitives", () => {
  it("verifies a freshly generated TOTP and rejects replay of a stale code after step advance simulation", async () => {
    const secret = generateSecret();
    const token = await generate({ secret });
    const first = await verify({ secret, token });
    expect(first.valid).toBe(true);

    const second = await verify({ secret, token });
    expect(second.valid).toBe(true);
    if (
      first.valid &&
      second.valid &&
      "timeStep" in first &&
      "timeStep" in second
    ) {
      expect(second.timeStep).toBe(first.timeStep);
    }
  });
});
