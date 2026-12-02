import type {
  Adapter,
  AdapterAccount,
  AdapterSession,
  AdapterUser,
  VerificationToken,
} from "@auth/core/adapters";
import type { PrismaClient } from "@/generated/prisma/client";
import {
  createVerificationToken,
  redeemVerificationToken,
} from "@/modules/identity/tokens/verification-tokens";

function toAdapterUser(user: {
  id: string;
  name: string | null;
  email: string | null;
  emailVerified: Date | null;
  image: string | null;
}): AdapterUser {
  if (!user.email) {
    throw new Error("Auth.js AdapterUser requires a non-null email.");
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified,
    image: user.image,
  };
}

function toLowercaseTokenType(
  value: string | null,
): Lowercase<string> | undefined {
  if (!value) {
    return undefined;
  }
  const lowered = value.toLowerCase();
  // Auth.js brands token_type as Lowercase<string>; runtime value is already lowercased.
  return lowered as Lowercase<string>;
}

function toAdapterAccount(account: {
  userId: string;
  type: string;
  provider: string;
  providerAccountId: string;
  refresh_token: string | null;
  access_token: string | null;
  expires_at: number | null;
  token_type: string | null;
  scope: string | null;
  id_token: string | null;
  session_state: string | null;
}): AdapterAccount {
  if (
    account.type !== "oauth" &&
    account.type !== "oidc" &&
    account.type !== "email" &&
    account.type !== "webauthn"
  ) {
    throw new Error(`Unsupported account type: ${account.type}`);
  }

  return {
    userId: account.userId,
    type: account.type,
    provider: account.provider,
    providerAccountId: account.providerAccountId,
    refresh_token: account.refresh_token ?? undefined,
    access_token: account.access_token ?? undefined,
    expires_at: account.expires_at ?? undefined,
    token_type: toLowercaseTokenType(account.token_type),
    scope: account.scope ?? undefined,
    id_token: account.id_token ?? undefined,
    session_state: account.session_state ?? undefined,
  };
}

function toAdapterSession(session: {
  sessionToken: string;
  userId: string;
  expires: Date;
}): AdapterSession {
  return {
    sessionToken: session.sessionToken,
    userId: session.userId,
    expires: session.expires,
  };
}

/**
 * Typed Auth.js adapter for the Prisma 7 generated client.
 * Verification tokens use tokenHash + advisory-locked tombstone rules.
 * Session table methods exist for Auth.js schema compatibility only;
 * runtime enforcement uses AuthSessionControl under JWT strategy.
 */
export function createAuthAdapter(prisma: PrismaClient): Adapter {
  return {
    async createUser(data) {
      const user = await prisma.user.create({
        data: {
          name: data.name ?? null,
          email: data.email,
          emailVerified: data.emailVerified,
          image: data.image ?? null,
        },
      });
      return toAdapterUser(user);
    },

    async getUser(id) {
      const user = await prisma.user.findUnique({ where: { id } });
      return user ? toAdapterUser(user) : null;
    },

    async getUserByEmail(email) {
      const user = await prisma.user.findUnique({ where: { email } });
      return user ? toAdapterUser(user) : null;
    },

    async getUserByAccount({ provider, providerAccountId }) {
      const account = await prisma.account.findUnique({
        where: {
          provider_providerAccountId: { provider, providerAccountId },
        },
        include: { user: true },
      });
      return account ? toAdapterUser(account.user) : null;
    },

    async updateUser({ id, ...data }) {
      const user = await prisma.user.update({
        where: { id },
        data: {
          name: data.name === undefined ? undefined : (data.name ?? null),
          email: data.email,
          emailVerified:
            data.emailVerified === undefined ? undefined : data.emailVerified,
          image: data.image === undefined ? undefined : (data.image ?? null),
        },
      });
      return toAdapterUser(user);
    },

    async deleteUser(userId) {
      const user = await prisma.user.delete({ where: { id: userId } });
      return toAdapterUser(user);
    },

    async linkAccount(account) {
      const created = await prisma.account.create({
        data: {
          userId: account.userId,
          type: account.type,
          provider: account.provider,
          providerAccountId: account.providerAccountId,
          refresh_token: account.refresh_token ?? null,
          access_token: account.access_token ?? null,
          expires_at: account.expires_at ?? null,
          token_type: account.token_type ?? null,
          scope: account.scope ?? null,
          id_token: account.id_token ?? null,
          session_state:
            typeof account.session_state === "string"
              ? account.session_state
              : null,
        },
      });
      return toAdapterAccount(created);
    },

    async unlinkAccount({ provider, providerAccountId }) {
      const account = await prisma.account.delete({
        where: {
          provider_providerAccountId: { provider, providerAccountId },
        },
      });
      return toAdapterAccount(account);
    },

    async createSession(session) {
      const created = await prisma.session.create({
        data: {
          sessionToken: session.sessionToken,
          userId: session.userId,
          expires: session.expires,
        },
      });
      return toAdapterSession(created);
    },

    async getSessionAndUser(sessionToken) {
      const session = await prisma.session.findUnique({
        where: { sessionToken },
        include: { user: true },
      });
      if (!session) {
        return null;
      }
      return {
        session: toAdapterSession(session),
        user: toAdapterUser(session.user),
      };
    },

    async updateSession(session) {
      const updated = await prisma.session.update({
        where: { sessionToken: session.sessionToken },
        data: {
          expires: session.expires,
          userId: session.userId,
        },
      });
      return toAdapterSession(updated);
    },

    async deleteSession(sessionToken) {
      const deleted = await prisma.session.delete({
        where: { sessionToken },
      });
      return toAdapterSession(deleted);
    },

    async createVerificationToken(token: VerificationToken) {
      return createVerificationToken(prisma, token);
    },

    async useVerificationToken(params) {
      return redeemVerificationToken(prisma, params);
    },

    async getAccount(providerAccountId, provider) {
      const account = await prisma.account.findUnique({
        where: {
          provider_providerAccountId: { provider, providerAccountId },
        },
      });
      return account ? toAdapterAccount(account) : null;
    },
  };
}
