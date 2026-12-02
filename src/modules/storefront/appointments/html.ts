/**
 * Escapes text for safe inclusion in HTML email bodies.
 * Does not attempt full sanitization of markup — never pass untrusted HTML.
 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Strips CR/LF and other control characters that could enable header injection
 * when values are placed into email headers (To / Subject / From display).
 */
export function sanitizeEmailHeaderValue(value: string): string {
  return value
    .replace(/[\0\r\n\u2028\u2029]/g, " ")
    .replace(/ {2,}/g, " ")
    .trim();
}
