import { randomBytes } from "node:crypto";

/** Trusted opaque id for HomepageHeroSlide rows and storage filenames. */
export function createHeroSlideId(): string {
  return `hero_${randomBytes(16).toString("hex")}`;
}
