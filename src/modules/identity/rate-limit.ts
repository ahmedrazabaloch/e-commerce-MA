import type { PrismaClient } from "@/generated/prisma/client";

export class AuthRateLimitedError extends Error {
  constructor(message = "Too many authentication attempts. Try again later.") {
    super(message);
    this.name = "AuthRateLimitedError";
  }
}

/**
 * Durable fixed-window rate limiter backed by AuthRateLimit.
 * Returns the updated hit count. Throws when the limit is exceeded.
 */
export async function consumeRateLimit(
  prisma: PrismaClient,
  params: {
    bucketKey: string;
    limit: number;
    windowMs: number;
  },
): Promise<number> {
  const windowStart = new Date(
    Math.floor(Date.now() / params.windowMs) * params.windowMs,
  );

  const row = await prisma.authRateLimit.upsert({
    where: {
      bucketKey_windowStart: {
        bucketKey: params.bucketKey,
        windowStart,
      },
    },
    create: {
      bucketKey: params.bucketKey,
      windowStart,
      hitCount: 1,
    },
    update: {
      hitCount: { increment: 1 },
    },
  });

  if (row.hitCount > params.limit) {
    throw new AuthRateLimitedError();
  }

  return row.hitCount;
}
