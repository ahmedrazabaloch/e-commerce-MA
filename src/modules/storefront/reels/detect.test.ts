import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { REEL_VIDEO_MAX_BYTES } from "@/modules/storefront/reels/constants";
import { detectAllowedReelVideoMime } from "@/modules/storefront/reels/detect";
import { ReelDomainError } from "@/modules/storefront/reels/errors";

describe("detectAllowedReelVideoMime", () => {
  it("accepts a real MP4 under the 40 MB reel limit", async () => {
    const bytes = await readFile(
      path.join(process.cwd(), "public", "reels", "reel-01.mp4"),
    );
    await expect(detectAllowedReelVideoMime(bytes)).resolves.toBe("video/mp4");
  });

  it("rejects buffers larger than 40 MB before magic-byte checks", async () => {
    const huge = Buffer.alloc(REEL_VIDEO_MAX_BYTES + 1, 0xff);
    await expect(detectAllowedReelVideoMime(huge)).rejects.toMatchObject({
      name: "ReelDomainError",
      code: "VALIDATION",
      message: expect.stringContaining("40 MB"),
    } satisfies Partial<ReelDomainError> & { message: unknown });
  });

  it("rejects non-MP4 payloads", async () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    await expect(detectAllowedReelVideoMime(jpeg)).rejects.toBeInstanceOf(
      ReelDomainError,
    );
  });
});
