import type { Adapter } from "@auth/core/adapters";
import { getPrismaClient } from "@/lib/db";
import { createAuthAdapter } from "@/modules/identity/adapter/create-auth-adapter";

/**
 * Defers Prisma client construction until an adapter method runs so static
 * routes and builds can import auth without requiring DATABASE_URL at boot.
 */
export function createLazyAuthAdapter(): Adapter {
  const resolve = (): Adapter => createAuthAdapter(getPrismaClient());

  return {
    createUser: (user) => {
      const method = resolve().createUser;
      if (!method) {
        throw new Error("createUser is not implemented.");
      }
      return method(user);
    },
    getUser: (id) => {
      const method = resolve().getUser;
      if (!method) {
        throw new Error("getUser is not implemented.");
      }
      return method(id);
    },
    getUserByEmail: (email) => {
      const method = resolve().getUserByEmail;
      if (!method) {
        throw new Error("getUserByEmail is not implemented.");
      }
      return method(email);
    },
    getUserByAccount: (providerAccountId) => {
      const method = resolve().getUserByAccount;
      if (!method) {
        throw new Error("getUserByAccount is not implemented.");
      }
      return method(providerAccountId);
    },
    updateUser: (user) => {
      const method = resolve().updateUser;
      if (!method) {
        throw new Error("updateUser is not implemented.");
      }
      return method(user);
    },
    deleteUser: (userId) => {
      const method = resolve().deleteUser;
      if (!method) {
        throw new Error("deleteUser is not implemented.");
      }
      return method(userId);
    },
    linkAccount: (account) => {
      const method = resolve().linkAccount;
      if (!method) {
        throw new Error("linkAccount is not implemented.");
      }
      return method(account);
    },
    unlinkAccount: (providerAccountId) => {
      const method = resolve().unlinkAccount;
      if (!method) {
        throw new Error("unlinkAccount is not implemented.");
      }
      return method(providerAccountId);
    },
    createSession: (session) => {
      const method = resolve().createSession;
      if (!method) {
        throw new Error("createSession is not implemented.");
      }
      return method(session);
    },
    getSessionAndUser: (sessionToken) => {
      const method = resolve().getSessionAndUser;
      if (!method) {
        throw new Error("getSessionAndUser is not implemented.");
      }
      return method(sessionToken);
    },
    updateSession: (session) => {
      const method = resolve().updateSession;
      if (!method) {
        throw new Error("updateSession is not implemented.");
      }
      return method(session);
    },
    deleteSession: (sessionToken) => {
      const method = resolve().deleteSession;
      if (!method) {
        throw new Error("deleteSession is not implemented.");
      }
      return method(sessionToken);
    },
    createVerificationToken: (token) => {
      const method = resolve().createVerificationToken;
      if (!method) {
        throw new Error("createVerificationToken is not implemented.");
      }
      return method(token);
    },
    useVerificationToken: (params) => {
      const method = resolve().useVerificationToken;
      if (!method) {
        throw new Error("useVerificationToken is not implemented.");
      }
      return method(params);
    },
    getAccount: (providerAccountId, provider) => {
      const method = resolve().getAccount;
      if (!method) {
        throw new Error("getAccount is not implemented.");
      }
      return method(providerAccountId, provider);
    },
  };
}
