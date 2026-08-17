/**
 * Money is integer cents everywhere in this app. Floats are fine for a price
 * tag and wrong for a ledger: split €10.00 three ways in floating point and
 * the balances stop summing to zero.
 */

const eur = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
});

const eurPlain = new Intl.NumberFormat("es-ES", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 1234 -> "12,34 €" */
export function formatCents(cents: number): string {
  return eur.format(cents / 100);
}

/** 1234 -> "12,34" — for table columns where the € sits in the header. */
export function formatCentsPlain(cents: number): string {
  return eurPlain.format(cents / 100);
}

/** Always signed, for balances: 1234 -> "+12,34 €", -1234 -> "−12,34 €" */
export function formatCentsSigned(cents: number): string {
  const sign = cents < 0 ? "−" : "+";
  return `${sign}${eur.format(Math.abs(cents) / 100)}`;
}

/**
 * Reads what someone typed into a price box. Accepts both separators, because
 * a Spanish keyboard gives you "3,49" and a numeric keypad gives you "3.49".
 * Returns null rather than NaN so callers must handle bad input.
 */
export function parseEurosToCents(input: string): number | null {
  const cleaned = input
    .replace(/[€\s]/g, "")
    .replace(/\.(?=\d{3}\b)/g, "") // thousands dot: 1.234,50
    .replace(",", ".");
  if (cleaned === "" || !/^-?\d*\.?\d*$/.test(cleaned)) return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value)) return null;
  return Math.round(value * 100);
}

/**
 * Splits an amount across n people so the parts always add back to the whole.
 * The remainder cents go to the first people in the list rather than being
 * rounded away — €10.00 across three becomes 3.34 / 3.33 / 3.33.
 */
export function splitCents(total: number, n: number): number[] {
  if (n <= 0) return [];
  const base = Math.trunc(total / n);
  let remainder = total - base * n;
  const step = remainder >= 0 ? 1 : -1;
  return Array.from({ length: n }, () => {
    if (remainder !== 0) {
      remainder -= step;
      return base + step;
    }
    return base;
  });
}
