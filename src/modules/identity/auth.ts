import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import Nodemailer from "next-auth/providers/nodemailer";
import { z } from "zod";
import { SessionKind } from "@/generated/prisma/client";
import { getPrismaClient } from "@/lib/db";
import { parseEnv } from "@/lib/env";
import { createLazyAuthAdapter } from "@/modules/identity/adapter/lazy-auth-adapter";
import {
  getGoogleAuthCredentials,
  getMagicLinkProviderConfig,
} from "@/modules/identity/auth-config";
import { redactAuthLogMessage } from "@/modules/identity/auth-error-messages";
import {
  DEFAULT_CUSTOMER_PATH,
  sanitizeAuthJsRedirectPath,
} from "@/modules/identity/auth-redirect";
import {
  MAGIC_LINK_MAX_AGE_SECONDS,
  MFA_PENDING_TYP,
} from "@/modules/identity/constants";
import { verifyPassword } from "@/modules/identity/crypto/password";
import { sendVerificationRequest } from "@/modules/identity/mail/send-verification-request";
import { verifyStaffSessionUpgradeToken } from "@/modules/identity/mfa/staff-session-upgrade-token";
import { handleGoogleTrustedEmailSignInEvent } from "@/modules/identity/google-trusted-email";
import { establishCustomerOrMfaPendingClaims } from "@/modules/identity/post-login-claims";
import {
  isStaffRole,
  loadUserRoleNames,
} from "@/modules/identity/rbac/authorize";
import {
  AuthRateLimitedError,
  consumeRateLimit,
} from "@/modules/identity/rate-limit";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const mfaUpgradeSchema = z.object({
  upgradeToken: z.string().min(1),
});

function buildProviders() {
  const providers = [];

  providers.push(
    Credentials({
      id: "credentials",
      name: "Email and Password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(rawCredentials, request) {
        const parsed = credentialsSchema.safeParse(rawCredentials);
        if (!parsed.success) {
          return null;
        }

        const prisma = getPrismaClient();
        const email = parsed.data.email.normalize("NFKC").toLowerCase().trim();
        const ip =
          request?.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
          "unknown";

        try {
          await consumeRateLimit(prisma, {
            bucketKey: `credentials:${email}:${ip}`,
            limit: 20,
            windowMs: 15 * 60 * 1000,
          });
        } catch (error: unknown) {
          if (error instanceof AuthRateLimitedError) {
            return null;
          }
          throw error;
        }

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user?.passwordHash) {
          return null;
        }

        const valid = await verifyPassword(
          user.passwordHash,
          parsed.data.password,
        );
        if (!valid || !user.email) {
          return null;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          emailVerified: user.emailVerified,
        };
      },
    }),
  );

  /**
   * Consumes a server-minted HMAC upgrade token only.
   * Does not accept client-supplied userId/challengeId/TOTP.
   */
  providers.push(
    Credentials({
      id: "mfa-upgrade",
      name: "Staff MFA Upgrade",
      credentials: {
        upgradeToken: { label: "Upgrade token", type: "text" },
      },
      async authorize(rawCredentials) {
        const parsed = mfaUpgradeSchema.safeParse(rawCredentials);
        if (!parsed.success) {
          return null;
        }

        const secret = parseEnv().AUTH_SECRET;
        if (!secret) {
          return null;
        }

        let claims: { userId: string; sid: string };
        try {
          claims = verifyStaffSessionUpgradeToken(
            parsed.data.upgradeToken,
            secret,
          );
        } catch {
          return null;
        }

        const prisma = getPrismaClient();
        const control = await prisma.authSessionControl.findUnique({
          where: { id: claims.sid },
        });
        if (
          !control ||
          control.userId !== claims.userId ||
          control.kind !== SessionKind.STAFF ||
          control.revokedAt !== null ||
          control.absoluteExpiresAt.getTime() <= Date.now()
        ) {
          return null;
        }

        const roles = await loadUserRoleNames(prisma, claims.userId);
        if (!isStaffRole(roles)) {
          return null;
        }

        const profile = await prisma.staffProfile.findUnique({
          where: { userId: claims.userId },
        });
        if (!profile || !profile.isActive) {
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { id: claims.userId },
        });
        if (!user?.email) {
          return null;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          emailVerified: user.emailVerified,
          staffSessionId: control.id,
        };
      },
    }),
  );

  const google = getGoogleAuthCredentials();
  if (google) {
    providers.push(
      Google({
        clientId: google.clientId,
        clientSecret: google.clientSecret,
        allowDangerousEmailAccountLinking: false,
        profile(googleProfile) {
          // emailVerified is forced null by Auth.js OAuth createUser.
          // Trusted persistence runs in events.signIn after the DB user resolves.
          return {
            id: googleProfile.sub,
            name: googleProfile.name,
            email:
              typeof googleProfile.email === "string"
                ? googleProfile.email
                : "",
            image: googleProfile.picture,
            emailVerified: null,
          };
        },
      }),
    );
  }

  const magicLink = getMagicLinkProviderConfig();
  if (magicLink) {
    providers.push(
      Nodemailer({
        id: "nodemailer",
        name: "Magic Link",
        server: {
          host: magicLink.host,
          port: magicLink.port,
          auth: {
            user: magicLink.user,
            pass: magicLink.password,
          },
        },
        from: magicLink.from,
        maxAge: MAGIC_LINK_MAX_AGE_SECONDS,
        sendVerificationRequest,
      }),
    );
  }

  return providers;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt" },
  pages: {
    signIn: "/auth/login",
    verifyRequest: "/auth/verify-request",
    error: "/auth/login",
  },
  adapter: createLazyAuthAdapter(),
  providers: buildProviders(),
  events: {
    /**
     * Runs after handleLoginOrRegister resolves the database user.
     * Google trusted emailVerified persistence must not live in callbacks.signIn
     * (that callback runs before createUser and may receive a non-DB user id).
     */
    async signIn(message) {
      await handleGoogleTrustedEmailSignInEvent(getPrismaClient(), message);
    },
  },
  callbacks: {
    async signIn({ user, account }) {
      if (
        account?.provider === "credentials" ||
        account?.provider === "mfa-upgrade"
      ) {
        return Boolean(user.id);
      }

      return true;
    },

    async jwt({ token, user, account }) {
      if (user?.id && account) {
        if (account.provider === "mfa-upgrade") {
          const staffSessionId = user.staffSessionId;
          if (typeof staffSessionId !== "string" || !staffSessionId) {
            return token;
          }
          token.sub = user.id;
          token.typ = "session";
          token.sid = staffSessionId;
          token.kind = "STAFF";
          token.challengeId = undefined;
          return token;
        }

        const claims = await establishCustomerOrMfaPendingClaims(
          getPrismaClient(),
          user.id,
        );
        token.sub = user.id;
        token.typ = claims.typ;
        token.sid = claims.sid;
        token.challengeId = claims.challengeId;
        token.kind = claims.kind;
      }
      return token;
    },

    async session({ session, token }) {
      if (typeof token.sub === "string") {
        session.user.id = token.sub;
      }

      if (
        token.typ === MFA_PENDING_TYP ||
        token.typ === "session" ||
        token.typ === undefined
      ) {
        session.typ = token.typ;
      }

      if (typeof token.sid === "string" || token.sid === undefined) {
        session.sid = token.sid;
      }

      if (
        typeof token.challengeId === "string" ||
        token.challengeId === undefined
      ) {
        session.challengeId = token.challengeId;
      }

      if (
        token.kind === "CUSTOMER" ||
        token.kind === "STAFF" ||
        token.kind === undefined
      ) {
        session.kind = token.kind;
      }

      return session;
    },

    /**
     * Only allows same-origin relative redirects. Privilege routing is handled
     * by /auth/continue using server-verified session claims.
     */
    async redirect({ url, baseUrl }) {
      if (url.startsWith("/")) {
        return `${baseUrl}${sanitizeAuthJsRedirectPath(
          url,
          DEFAULT_CUSTOMER_PATH,
        )}`;
      }
      try {
        const target = new URL(url);
        const base = new URL(baseUrl);
        if (target.origin === base.origin) {
          return `${base.origin}${sanitizeAuthJsRedirectPath(
            `${target.pathname}${target.search}`,
            DEFAULT_CUSTOMER_PATH,
          )}`;
        }
      } catch {
        // fall through
      }
      return baseUrl;
    },
  },
  // AUTH_SECRET only — never MFA/bootstrap keys. Undefined triggers Auth.js
  // MissingSecret at request time; route handlers map that to a clear error.
  secret: parseEnv().AUTH_SECRET,
  logger: {
    error(code, ...messages) {
      const safe = messages
        .map((entry: unknown) => {
          if (
            entry &&
            typeof entry === "object" &&
            "message" in entry &&
            typeof (entry as { message: unknown }).message === "string"
          ) {
            const name =
              "name" in entry &&
              typeof (entry as { name: unknown }).name === "string"
                ? (entry as { name: string }).name
                : "Error";
            return redactAuthLogMessage(
              `${name}: ${(entry as { message: string }).message}`,
            );
          }
          if (typeof entry === "string") {
            return redactAuthLogMessage(entry);
          }
          try {
            return redactAuthLogMessage(JSON.stringify(entry));
          } catch {
            return "[unserializable]";
          }
        })
        .join(" ");
      console.error(`[auth][${String(code)}] ${safe}`);
    },
    warn(code, ...messages) {
      if (process.env.NODE_ENV === "development") {
        console.warn(`[auth][${String(code)}]`, ...messages);
      }
    },
    debug() {
      // Intentionally quiet in all environments.
    },
  },
});
