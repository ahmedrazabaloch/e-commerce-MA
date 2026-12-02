import { randomBytes, randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Adapter } from "@auth/core/adapters";
import type { PrismaClient } from "@/generated/prisma/client";
import { createAuthAdapter } from "@/modules/identity/adapter/create-auth-adapter";
import { handleGoogleTrustedEmailSignInEvent } from "@/modules/identity/google-trusted-email";
import {
  createIntegrationTestPrismaClient,
  resetIdentityIntegrationFixtures,
} from "@/modules/identity/testing/integration-test-database";

function uniqueEmail(domain: string): string {
  return `gtrust-${randomBytes(6).toString("hex")}@${domain}`;
}

describe("Google trusted email events.signIn (isolated PostgreSQL)", () => {
  let prisma: PrismaClient;
  let adapter: Adapter;

  beforeAll(async () => {
    const client = await createIntegrationTestPrismaClient();
    prisma = client.prisma;
    adapter = createAuthAdapter(prisma);
  }, 120_000);

  afterAll(async () => {
    if (prisma) {
      await resetIdentityIntegrationFixtures(prisma);
      await prisma.$disconnect();
    }
  });

  beforeEach(async () => {
    await resetIdentityIntegrationFixtures(prisma);
  });

  it("new OAuth user: adapter createUser leaves emailVerified null, then events.signIn persists", async () => {
    const email = uniqueEmail("gmail.com");
    // Auth.js AdapterUser typing requires id; OAuth createUser ignores the
    // ephemeral id and the database assigns the durable primary key.
    const created = await adapter.createUser!({
      id: randomUUID(),
      email,
      emailVerified: null,
      name: "New Google User",
      image: null,
    });

    expect(created.emailVerified).toBeNull();

    const before = await prisma.user.findUniqueOrThrow({
      where: { id: created.id },
    });
    expect(before.emailVerified).toBeNull();
    const createdAt = before.createdAt;

    const eventResult = await handleGoogleTrustedEmailSignInEvent(prisma, {
      user: {
        id: created.id,
        email: created.email,
        emailVerified: created.emailVerified,
      },
      account: { provider: "google" },
      profile: {
        email,
        email_verified: true,
        sub: `google-sub-${randomBytes(4).toString("hex")}`,
      },
      isNewUser: true,
    });

    expect(eventResult.handled).toBe(true);
    expect(eventResult.updated).toBe(true);

    const after = await prisma.user.findUniqueOrThrow({
      where: { id: created.id },
    });
    expect(after.emailVerified).toBeInstanceOf(Date);
    expect(after.createdAt.getTime()).toBe(createdAt.getTime());
  });

  it("existing linked Google user with null emailVerified: events.signIn persists", async () => {
    const email = uniqueEmail("gmail.com");
    const user = await prisma.user.create({
      data: { email, emailVerified: null, name: "Linked User" },
    });
    await prisma.account.create({
      data: {
        userId: user.id,
        type: "oidc",
        provider: "google",
        providerAccountId: `sub-${randomBytes(4).toString("hex")}`,
      },
    });

    const result = await handleGoogleTrustedEmailSignInEvent(prisma, {
      user: { id: user.id, email: user.email, emailVerified: null },
      account: { provider: "google" },
      profile: { email, email_verified: true },
      isNewUser: false,
    });

    expect(result.updated).toBe(true);
    const after = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(after.emailVerified).toBeInstanceOf(Date);
  });

  it("persists for verified Gmail", async () => {
    const email = uniqueEmail("gmail.com");
    const user = await prisma.user.create({
      data: { email, emailVerified: null },
    });

    const result = await handleGoogleTrustedEmailSignInEvent(prisma, {
      user: { id: user.id, email },
      account: { provider: "google" },
      profile: { email, email_verified: true },
    });

    expect(result.updated).toBe(true);
  });

  it("persists for verified Workspace with matching hd", async () => {
    const email = uniqueEmail("atelier.example");
    const user = await prisma.user.create({
      data: { email, emailVerified: null },
    });

    const result = await handleGoogleTrustedEmailSignInEvent(prisma, {
      user: { id: user.id, email },
      account: { provider: "google" },
      profile: {
        email,
        email_verified: true,
        hd: "atelier.example",
      },
    });

    expect(result.updated).toBe(true);
    const after = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(after.emailVerified).toBeInstanceOf(Date);
  });

  it("does not persist for unverified Google profiles", async () => {
    const email = uniqueEmail("gmail.com");
    const user = await prisma.user.create({
      data: { email, emailVerified: null },
    });

    const result = await handleGoogleTrustedEmailSignInEvent(prisma, {
      user: { id: user.id, email },
      account: { provider: "google" },
      profile: { email, email_verified: false },
    });

    expect(result.updated).toBe(false);
    expect(result.reason).toBe("email_unverified_by_google");
    const after = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(after.emailVerified).toBeNull();
  });

  it("does not persist for third-party domains without trusted hd", async () => {
    const email = uniqueEmail("outlook.com");
    const user = await prisma.user.create({
      data: { email, emailVerified: null },
    });

    const result = await handleGoogleTrustedEmailSignInEvent(prisma, {
      user: { id: user.id, email },
      account: { provider: "google" },
      profile: { email, email_verified: true },
    });

    expect(result.updated).toBe(false);
    expect(result.reason).toBe("workspace_hd_missing");
    const after = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(after.emailVerified).toBeNull();
  });

  it("does not persist when provider and database emails mismatch", async () => {
    const email = uniqueEmail("gmail.com");
    const user = await prisma.user.create({
      data: { email, emailVerified: null },
    });

    const result = await handleGoogleTrustedEmailSignInEvent(prisma, {
      user: { id: user.id, email },
      account: { provider: "google" },
      profile: {
        email: uniqueEmail("gmail.com"),
        email_verified: true,
      },
    });

    expect(result.updated).toBe(false);
    expect(result.reason).toBe("email_mismatch");
    const after = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(after.emailVerified).toBeNull();
  });

  it("never downgrades an existing verified timestamp", async () => {
    const email = uniqueEmail("gmail.com");
    const existing = new Date("2024-06-01T12:00:00.000Z");
    const user = await prisma.user.create({
      data: { email, emailVerified: existing },
    });

    const result = await handleGoogleTrustedEmailSignInEvent(prisma, {
      user: { id: user.id, email, emailVerified: existing },
      account: { provider: "google" },
      profile: { email, email_verified: true },
    });

    expect(result.updated).toBe(false);
    expect(result.reason).toBe("already_verified");

    const after = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(after.emailVerified?.toISOString()).toBe(existing.toISOString());
  });

  it("repeated concurrent sign-ins leave a single verified timestamp", async () => {
    const email = uniqueEmail("gmail.com");
    const user = await prisma.user.create({
      data: { email, emailVerified: null },
    });

    const message = {
      user: { id: user.id, email },
      account: { provider: "google" as const },
      profile: { email, email_verified: true as const },
    };

    const results = await Promise.all([
      handleGoogleTrustedEmailSignInEvent(prisma, message),
      handleGoogleTrustedEmailSignInEvent(prisma, message),
      handleGoogleTrustedEmailSignInEvent(prisma, message),
    ]);

    const updates = results.filter((row) => row.updated);
    expect(updates.length).toBe(1);

    const after = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(after.emailVerified).toBeInstanceOf(Date);

    const secondWave = await Promise.all([
      handleGoogleTrustedEmailSignInEvent(prisma, message),
      handleGoogleTrustedEmailSignInEvent(prisma, message),
    ]);
    expect(secondWave.every((row) => row.updated === false)).toBe(true);

    const finalRow = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(finalRow.emailVerified?.toISOString()).toBe(
      after.emailVerified?.toISOString(),
    );
  });

  it("client/JWT-shaped emailVerified on user cannot trigger verification", async () => {
    const email = uniqueEmail("gmail.com");
    const user = await prisma.user.create({
      data: { email, emailVerified: null },
    });

    const result = await handleGoogleTrustedEmailSignInEvent(prisma, {
      user: {
        id: user.id,
        email,
        emailVerified: new Date("2099-01-01T00:00:00.000Z"),
      },
      account: { provider: "google" },
      profile: {
        email,
        // Missing / false provider verification — JWT claim on user must not count
        email_verified: false,
      },
    });

    expect(result.updated).toBe(false);
    const after = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(after.emailVerified).toBeNull();
  });

  it("non-Google providers do not use the Google verification policy", async () => {
    const email = uniqueEmail("gmail.com");
    const user = await prisma.user.create({
      data: { email, emailVerified: null },
    });

    for (const provider of [
      "nodemailer",
      "credentials",
      "mfa-upgrade",
    ] as const) {
      const result = await handleGoogleTrustedEmailSignInEvent(prisma, {
        user: { id: user.id, email },
        account: { provider },
        profile: { email, email_verified: true },
      });
      expect(result).toEqual({
        handled: false,
        updated: false,
        reason: "not_google",
      });
    }

    const after = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(after.emailVerified).toBeNull();
  });
});
