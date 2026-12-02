/**
 * Detects when the QuotationInquiry relation/table is not available yet
 * (migration not applied). Other database failures must not be treated as
 * "schema missing".
 */
export function isQuotationSchemaUnavailable(error: unknown): boolean {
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
    /QuotationInquiry/i.test(message) &&
    /(does not exist|unavailable|unknown.*(table|model|arg|field)|relation|column)/i.test(
      message,
    )
  );
}
