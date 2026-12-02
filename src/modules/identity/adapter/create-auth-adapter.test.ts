import type { Adapter } from "@auth/core/adapters";
import { describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { createAuthAdapter } from "@/modules/identity/adapter/create-auth-adapter";

describe("createAuthAdapter typing contract", () => {
  it("returns an Auth.js Adapter with verification token methods", () => {
    const prisma = {} as PrismaClient;
    const adapter: Adapter = createAuthAdapter(prisma);

    expect(typeof adapter.createVerificationToken).toBe("function");
    expect(typeof adapter.useVerificationToken).toBe("function");
    expect(typeof adapter.createUser).toBe("function");
    expect(typeof adapter.linkAccount).toBe("function");
  });
});
