import { randomBytes } from "node:crypto";

/** Opaque identifier for HomepageContentItem records and media folders. */
export function createHomepageContentId(): string {
  return `hcontent_${randomBytes(16).toString("hex")}`;
}
