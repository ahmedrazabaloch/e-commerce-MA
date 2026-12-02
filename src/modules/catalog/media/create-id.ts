import { randomBytes } from "node:crypto";

/** Trusted opaque id for ProductImage rows and storage filenames. */
export function createId(): string {
  return `img_${randomBytes(16).toString("hex")}`;
}
