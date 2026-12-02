/**
 * Converts integer paisa digit-string to a decimal PKR amount for Schema.org Offer.
 * Returns null when missing, non-digit, or not strictly positive.
 */
export function paisaDigitStringToPkrOfferAmount(
  pricePaisa: string | null | undefined,
): string | null {
  if (!pricePaisa || !/^\d+$/.test(pricePaisa)) {
    return null;
  }
  const paisa = BigInt(pricePaisa);
  if (paisa <= 0n) {
    return null;
  }
  const rupees = paisa / 100n;
  const rem = paisa % 100n;
  return `${rupees.toString()}.${rem.toString().padStart(2, "0")}`;
}
