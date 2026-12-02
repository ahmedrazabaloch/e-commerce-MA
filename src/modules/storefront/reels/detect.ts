import { fileTypeFromBuffer } from "file-type";
import {
  REEL_VIDEO_ALLOWED_MIME,
  REEL_VIDEO_MAX_BYTES,
  type ReelVideoAllowedMime,
} from "@/modules/storefront/reels/constants";
import { ReelDomainError } from "@/modules/storefront/reels/errors";

const ALLOWED = new Set<string>(REEL_VIDEO_ALLOWED_MIME);

/**
 * Validates byte length and magic-byte signature for reel video uploads.
 * Does not trust Content-Type or filename extensions.
 */
export async function detectAllowedReelVideoMime(
  buffer: Buffer,
): Promise<ReelVideoAllowedMime> {
  if (buffer.byteLength <= 0) {
    throw new ReelDomainError("VALIDATION", "Empty video file.");
  }
  if (buffer.byteLength > REEL_VIDEO_MAX_BYTES) {
    throw new ReelDomainError(
      "VALIDATION",
      "Video exceeds the 40 MB reel size limit.",
    );
  }

  const detected = await fileTypeFromBuffer(buffer);
  if (!detected) {
    throw new ReelDomainError(
      "VALIDATION",
      "Unrecognized or unsupported video file.",
    );
  }

  if (!ALLOWED.has(detected.mime)) {
    throw new ReelDomainError(
      "VALIDATION",
      "Only MP4 (H.264) reel videos are supported.",
    );
  }

  return detected.mime as ReelVideoAllowedMime;
}
