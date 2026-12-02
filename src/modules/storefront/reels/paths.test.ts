import { describe, expect, it } from "vitest";
import { ReelDomainError } from "@/modules/storefront/reels/errors";
import {
  assertSafeHomepageReelId,
  publicReelMediaPath,
  relativeReelOriginalPath,
} from "@/modules/storefront/reels/paths";

describe("homepage reel media paths", () => {
  const reelId = `reel_${"a".repeat(32)}`;

  it("builds MEDIA_ROOT-relative original locators under reels/", () => {
    expect(relativeReelOriginalPath(reelId)).toBe(
      `reels/${reelId}/original/${reelId}.mp4`,
    );
    expect(publicReelMediaPath(reelId, new Date(1_700_000_000_000))).toBe(
      `/api/media/reels/${reelId}?v=1700000000000`,
    );
  });

  it("rejects unsafe reel ids", () => {
    expect(() => assertSafeHomepageReelId("img_abc")).toThrow(ReelDomainError);
    expect(() => assertSafeHomepageReelId("../etc")).toThrow(ReelDomainError);
    expect(() => assertSafeHomepageReelId("reel_short")).toThrow(
      ReelDomainError,
    );
  });
});
