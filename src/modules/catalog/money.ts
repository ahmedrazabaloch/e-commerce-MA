import { CatalogDomainError } from "@/modules/catalog/errors";

export const CATALOG_CURRENCY_PKR = "PKR" as const;

/**
 * JSON-safe monetary representation. Never put raw bigint into JSON.stringify.
 */
export function serializePricePaisa(value: bigint | null): string | null {
  return value === null ? null : value.toString();
}

export function parsePricePaisaInput(
  value: bigint | string | null | undefined,
): bigint | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === "bigint") {
    return value;
  }
  if (typeof value === "string" && /^\d+$/.test(value)) {
    return BigInt(value);
  }
  throw new CatalogDomainError(
    "VALIDATION",
    "pricePaisa must be a non-negative integer paisa value (bigint or digit string).",
  );
}

export function assertPricingConsistency(input: {
  pricingKind: "FIXED" | "QUOTATION";
  pricePaisa: bigint | null;
  currency: string;
}): void {
  if (input.currency !== CATALOG_CURRENCY_PKR) {
    throw new CatalogDomainError(
      "VALIDATION",
      `currency must be ${CATALOG_CURRENCY_PKR}.`,
    );
  }

  if (input.pricingKind === "FIXED") {
    if (input.pricePaisa === null || input.pricePaisa <= 0n) {
      throw new CatalogDomainError(
        "VALIDATION",
        "FIXED pricing requires pricePaisa > 0.",
      );
    }
    return;
  }

  if (input.pricePaisa !== null) {
    throw new CatalogDomainError(
      "VALIDATION",
      "QUOTATION pricing requires pricePaisa to be null.",
    );
  }
}
