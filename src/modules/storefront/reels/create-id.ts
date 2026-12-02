import { randomBytes } from "node:crypto";

/** Trusted opaque id for HomepageReel rows and storage filenames. */
export function createHomepageReelId(): string {
  return `reel_${randomBytes(16).toString("hex")}`;
}
