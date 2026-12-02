import { describe, expect, it, vi } from "vitest";
import {
  evaluateGoogleTrustedEmailVerification,
  handleGoogleTrustedEmailSignInEvent,
  normalizeEmailAddress,
  persistTrustedGoogleEmailVerification,
} from "@/modules/identity/google-trusted-email";

describe("evaluateGoogleTrustedEmailVerification", () => {
  it("trusts verified Gmail when emails match", () => {
    expect(
      evaluateGoogleTrustedEmailVerification({
        authenticatedUserEmail: "Person.Name@gmail.com",
        profile: {
          email: "person.name@gmail.com",
          email_verified: true,
        },
      }),
    ).toEqual({ trusted: true });
  });

  it("trusts verified Google Workspace email with matching hd", () => {
    expect(
      evaluateGoogleTrustedEmailVerification({
        authenticatedUserEmail: "tailor@atelier.example",
        profile: {
          email: "tailor@atelier.example",
          email_verified: true,
          hd: "atelier.example",
        },
      }),
    ).toEqual({ trusted: true });
  });

  it("rejects unverified Google profiles", () => {
    expect(
      evaluateGoogleTrustedEmailVerification({
        authenticatedUserEmail: "person@gmail.com",
        profile: {
          email: "person@gmail.com",
          email_verified: false,
        },
      }),
    ).toEqual({ trusted: false, reason: "email_unverified_by_google" });
  });

  it("rejects third-party emails without a matching trusted hd", () => {
    expect(
      evaluateGoogleTrustedEmailVerification({
        authenticatedUserEmail: "person@outlook.com",
        profile: {
          email: "person@outlook.com",
          email_verified: true,
        },
      }),
    ).toEqual({ trusted: false, reason: "workspace_hd_missing" });

    expect(
      evaluateGoogleTrustedEmailVerification({
        authenticatedUserEmail: "person@outlook.com",
        profile: {
          email: "person@outlook.com",
          email_verified: true,
          hd: "some-other.example",
        },
      }),
    ).toEqual({ trusted: false, reason: "workspace_hd_mismatch" });
  });

  it("rejects mismatched profile and authenticated emails", () => {
    expect(
      evaluateGoogleTrustedEmailVerification({
        authenticatedUserEmail: "one@gmail.com",
        profile: {
          email: "two@gmail.com",
          email_verified: true,
        },
      }),
    ).toEqual({ trusted: false, reason: "email_mismatch" });
  });

  it("normalizes emails before comparison", () => {
    expect(normalizeEmailAddress("  Foo.Bar@Gmail.COM ")).toBe(
      "foo.bar@gmail.com",
    );
  });
});

describe("persistTrustedGoogleEmailVerification", () => {
  it("persists a timestamp for trusted Gmail when currently unverified", async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          email: "person@gmail.com",
          emailVerified: null,
        }),
        updateMany,
      },
    };

    const result = await persistTrustedGoogleEmailVerification(
      prisma as never,
      {
        userId: "user-1",
        authenticatedUserEmail: "person@gmail.com",
        profile: { email: "person@gmail.com", email_verified: true },
      },
    );

    expect(result.updated).toBe(true);
    expect(updateMany).toHaveBeenCalledTimes(1);
    const args = updateMany.mock.calls[0]?.[0] as {
      where: { id: string; emailVerified: null };
      data: { emailVerified: Date };
    };
    expect(args.where).toEqual({ id: "user-1", emailVerified: null });
    expect(args.data.emailVerified).toBeInstanceOf(Date);
  });

  it("does not downgrade an existing verified timestamp", async () => {
    const existing = new Date("2024-01-01T00:00:00.000Z");
    const updateMany = vi.fn();
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          email: "person@gmail.com",
          emailVerified: existing,
        }),
        updateMany,
      },
    };

    const result = await persistTrustedGoogleEmailVerification(
      prisma as never,
      {
        userId: "user-1",
        authenticatedUserEmail: "person@gmail.com",
        profile: { email: "person@gmail.com", email_verified: true },
      },
    );

    expect(result).toEqual({ updated: false, reason: "already_verified" });
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("treats a lost conditional race as non-updating", async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 0 });
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          email: "person@gmail.com",
          emailVerified: null,
        }),
        updateMany,
      },
    };

    const result = await persistTrustedGoogleEmailVerification(
      prisma as never,
      {
        userId: "user-1",
        authenticatedUserEmail: "person@gmail.com",
        profile: { email: "person@gmail.com", email_verified: true },
      },
    );

    expect(result).toEqual({
      updated: false,
      reason: "already_verified_or_race",
    });
  });

  it("never marks verified from untrusted client-like profile data", async () => {
    const updateMany = vi.fn();
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          email: "person@gmail.com",
          emailVerified: null,
        }),
        updateMany,
      },
    };

    const result = await persistTrustedGoogleEmailVerification(
      prisma as never,
      {
        userId: "user-1",
        authenticatedUserEmail: "person@gmail.com",
        profile: {
          email: "person@gmail.com",
          email_verified: false,
        },
      },
    );

    expect(result.updated).toBe(false);
    expect(updateMany).not.toHaveBeenCalled();
  });
});

describe("handleGoogleTrustedEmailSignInEvent (unit)", () => {
  it("ignores non-Google providers", async () => {
    const prisma = { user: { findUnique: vi.fn(), updateMany: vi.fn() } };
    const result = await handleGoogleTrustedEmailSignInEvent(prisma as never, {
      user: { id: "user-1", email: "person@gmail.com", emailVerified: null },
      account: { provider: "nodemailer" },
      profile: { email: "person@gmail.com", email_verified: true },
    });
    expect(result).toEqual({
      handled: false,
      updated: false,
      reason: "not_google",
    });
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it("does not trust user.emailVerified without provider email_verified", async () => {
    const updateMany = vi.fn();
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          email: "person@gmail.com",
          emailVerified: null,
        }),
        updateMany,
      },
    };

    const result = await handleGoogleTrustedEmailSignInEvent(prisma as never, {
      user: {
        id: "user-1",
        email: "person@gmail.com",
        emailVerified: new Date("2099-01-01T00:00:00.000Z"),
      },
      account: { provider: "google" },
      profile: {
        email: "person@gmail.com",
        email_verified: false,
      },
    });

    expect(result.updated).toBe(false);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("fail-closes verification when persistence throws", async () => {
    const prisma = {
      user: {
        findUnique: vi
          .fn()
          .mockRejectedValue(new Error("access_token=secret-token-value")),
      },
    };
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await handleGoogleTrustedEmailSignInEvent(prisma as never, {
      user: { id: "user-1", email: "person@gmail.com" },
      account: { provider: "google" },
      profile: { email: "person@gmail.com", email_verified: true },
    });

    expect(result).toEqual({
      handled: true,
      updated: false,
      reason: "persist_failed",
    });
    expect(errorSpy).toHaveBeenCalled();
    const logged = String(errorSpy.mock.calls[0]?.[0] ?? "");
    expect(logged).toContain("[REDACTED]");
    expect(logged).not.toContain("secret-token-value");
    errorSpy.mockRestore();
  });
});
