import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";

export const STOREFRONT_TAG_HERO = "storefront:hero";
export const STOREFRONT_TAG_REELS = "storefront:reels";
export const STOREFRONT_TAG_CONTENT = "storefront:homepage-content";
export const STOREFRONT_TAG_CATALOG = "storefront:catalog";

const STOREFRONT_PUBLIC_CACHE_TTL_SECONDS = 60;

function isMissingNextCacheContextError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return (
    error.message.includes("static generation store") ||
    error.message.includes("incrementalCache missing")
  );
}

/**
 * Wraps a public, non-PII storefront data loader in Next.js server cache with
 * explicit cache tags, while falling back transparently in unit-test harnesses.
 */
export function createStorefrontCachedReader<TArgs extends unknown[], TResult>(
  keyParts: string[],
  tags: string[],
  loader: (...args: TArgs) => Promise<TResult>,
  revalidateSeconds = STOREFRONT_PUBLIC_CACHE_TTL_SECONDS,
): (...args: TArgs) => Promise<TResult> {
  const cached = unstable_cache(loader, keyParts, {
    tags,
    revalidate: revalidateSeconds,
  });

  return async (...args: TArgs): Promise<TResult> => {
    try {
      return await cached(...args);
    } catch (error: unknown) {
      if (isMissingNextCacheContextError(error)) {
        return loader(...args);
      }
      throw error;
    }
  };
}

function safeRevalidateTag(tag: string): void {
  try {
    revalidateTag(tag);
  } catch (error: unknown) {
    if (!isMissingNextCacheContextError(error)) {
      throw error;
    }
  }
}

function safeRevalidatePath(path: string, type?: "layout" | "page"): void {
  try {
    if (type) {
      revalidatePath(path, type);
    } else {
      revalidatePath(path);
    }
  } catch (error: unknown) {
    if (!isMissingNextCacheContextError(error)) {
      throw error;
    }
  }
}

export function invalidateStorefrontHeroCache(): void {
  safeRevalidateTag(STOREFRONT_TAG_HERO);
  safeRevalidatePath("/");
  safeRevalidatePath("/admin/homepage/hero");
}

export function invalidateStorefrontReelsCache(): void {
  safeRevalidateTag(STOREFRONT_TAG_REELS);
  safeRevalidatePath("/");
  safeRevalidatePath("/admin/homepage/reels");
}

export function invalidateStorefrontHomepageContentCache(): void {
  safeRevalidateTag(STOREFRONT_TAG_CONTENT);
  safeRevalidatePath("/");
  safeRevalidatePath("/admin/homepage/content");
}

export function invalidateStorefrontCatalogCache(): void {
  safeRevalidateTag(STOREFRONT_TAG_CATALOG);
  safeRevalidatePath("/");
  safeRevalidatePath("/collections/[slug]", "page");
  safeRevalidatePath("/products/[slug]", "page");
}
