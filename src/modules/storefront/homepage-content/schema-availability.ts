/**
 * Detects when the HomepageContentItem table/relation is not available yet
 * (additive migration pending). Other DB errors are never masked as missing schema.
 */
export function isHomepageContentSchemaUnavailable(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }

  const code =
    "code" in error && error.code !== undefined ? String(error.code) : "";
  if (code === "P2021" || code === "P2010") {
    return true;
  }

  const message =
    "message" in error && error.message !== undefined
      ? String(error.message)
      : "";

  return (
    /HomepageContentItem|HomepageContentSectionKey/i.test(message) &&
    /(does not exist|unavailable|unknown.*(table|model|arg|field)|relation)/i.test(
      message,
    )
  );
}
