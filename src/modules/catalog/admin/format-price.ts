/** Formats paisa digit-string as PKR for display. Never serializes BigInt. */
export function formatPkrFromPaisa(pricePaisa: string | null): string {
  if (!pricePaisa) return "—";
  const paisa = BigInt(pricePaisa);
  const rupees = paisa / 100n;
  const rem = Number(paisa % 100n);
  if (rem === 0) {
    return `PKR ${rupees.toLocaleString("en-PK")}`;
  }
  return `PKR ${rupees.toLocaleString("en-PK")}.${rem.toString().padStart(2, "0")}`;
}
