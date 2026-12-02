import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Generates a deterministic, valid HTML DOM id shared identically across SSR
 * and client hydration regardless of streaming/Next.js App Router dev wrappers.
 */
export function deterministicDomId(prefix: string, seed: string): string {
  const safePrefix =
    prefix
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^[^a-z]+/, "")
      .replace(/-+$/g, "") || "id";

  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${safePrefix}-${(hash >>> 0).toString(36)}`;
}
