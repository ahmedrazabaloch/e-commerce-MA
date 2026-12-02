/**
 * CSV helpers for newsletter export — formula-injection safe.
 */

const FORMULA_PREFIX = /^[\t\r\n\f\v ]*[=+\-@]/;

/**
 * Neutralizes spreadsheet formula injection while preserving the original
 * characters (prefixed with a single quote per common CSV hardening practice).
 */
export function neutralizeCsvFormulaInjection(value: string): string {
  if (FORMULA_PREFIX.test(value) || /^[\t\r]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

export function csvEscapeField(value: string): string {
  const safe = neutralizeCsvFormulaInjection(value);
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}
