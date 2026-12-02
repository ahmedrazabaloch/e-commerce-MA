import path from "node:path";
import { parseEnv } from "@/lib/env";

/**
 * Resolves the server-side media root. Absolute paths are used only internally.
 * Never expose the returned path to clients.
 *
 * Production requires an absolute MEDIA_ROOT on a persistent volume.
 * Development/test may use the relative default `./media`.
 */
export function resolveMediaRoot(
  source: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): string {
  const parsed = parseEnv(source);
  const configured = parsed.MEDIA_ROOT?.trim();
  const nodeEnv = parsed.NODE_ENV ?? process.env.NODE_ENV;
  const isProduction = nodeEnv === "production";

  if (isProduction) {
    if (!configured || configured.length === 0) {
      throw new Error(
        "MEDIA_ROOT must be set to an absolute filesystem path in production.",
      );
    }
    if (!path.isAbsolute(configured)) {
      throw new Error(
        "MEDIA_ROOT must be an absolute filesystem path in production.",
      );
    }
    return path.resolve(configured);
  }

  const root = configured && configured.length > 0 ? configured : "media";
  return path.resolve(root);
}
