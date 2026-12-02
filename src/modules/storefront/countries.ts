import isoAlpha2 from "@/modules/storefront/data/iso-3166-1-alpha2.json";
import isoAlpha2En from "@/modules/storefront/data/iso-3166-1-alpha2-en.json";

export const DEFAULT_COUNTRY_CODE = "PK";

export type CountryOption = {
  code: string;
  label: string;
};

const CODE_SET = new Set(
  (isoAlpha2 as string[]).map((code) => code.toUpperCase()),
);

const ENGLISH_LABELS = isoAlpha2En as Record<string, string>;

export function isValidCountryCode(code: string | null | undefined): boolean {
  if (!code) return false;
  const normalized = code.trim().toUpperCase();
  if (normalized.length !== 2) return false;
  if (normalized === "XX" || normalized === "T1") return false;
  return CODE_SET.has(normalized);
}

export function normalizeCountryCode(
  code: string | null | undefined,
  fallback: string = DEFAULT_COUNTRY_CODE,
): string {
  if (isValidCountryCode(code)) {
    return code!.trim().toUpperCase();
  }
  return isValidCountryCode(fallback) ? fallback.toUpperCase() : "PK";
}

/**
 * ISO 3166-1 alpha-2 options with checked-in English labels.
 * Deterministic across Node SSR and browser hydration (no Intl.DisplayNames).
 * Sorted alphabetically by label. Does not imply delivery availability.
 */
export function listCountryOptions(): CountryOption[] {
  const options: CountryOption[] = [];
  for (const code of isoAlpha2 as string[]) {
    const label = ENGLISH_LABELS[code];
    if (!label || label === code) continue;
    options.push({ code, label });
  }
  options.sort((a, b) => a.label.localeCompare(b.label, "en"));
  return options;
}

/** Exported for hydration-parity tests — never uses runtime ICU. */
export function getCountryEnglishLabel(code: string): string | undefined {
  return ENGLISH_LABELS[code.trim().toUpperCase()];
}
