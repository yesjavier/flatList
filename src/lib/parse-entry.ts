import { UNITS, type Unit } from "./types";

export type ParsedEntry = { qty: number; unit: Unit; name: string };

const UNIT_SET = new Set<string>(UNITS);

const LEADING_QTY =
  /^(\d+(?:[.,]\d+)?)\s*([a-zA-Z]{1,4})?\s+(.*\S)$/;

/**
 * Lets someone type the way they'd write on a fridge note — "2 leche",
 * "500g pasta", "1,5l aceite" — instead of filling in three fields.
 *
 * Anything it can't read confidently is left alone as a plain name, so the
 * worst case is a quantity of one rather than a mangled entry.
 */
export function parseEntry(raw: string): ParsedEntry {
  const text = raw.trim().replace(/\s+/g, " ");
  const fallback: ParsedEntry = { qty: 1, unit: "ud", name: text };
  if (!text) return fallback;

  const match = LEADING_QTY.exec(text);
  if (!match) return fallback;

  const [, qtyText, maybeUnit, rest] = match;
  const qty = Number(qtyText.replace(",", "."));
  if (!Number.isFinite(qty) || qty <= 0) return fallback;

  if (maybeUnit) {
    const unit = maybeUnit.toLowerCase();
    if (UNIT_SET.has(unit)) {
      return { qty, unit: unit as Unit, name: rest };
    }
    // A word that isn't a unit is part of the name: "2 barras de pan".
    return { qty, unit: "ud", name: `${maybeUnit} ${rest}` };
  }

  return { qty, unit: "ud", name: rest };
}

/** "2 ud" reads as noise; "2" alone is enough. */
export function formatQty(qty: number, unit: string): string {
  const n = Number.isInteger(qty) ? String(qty) : String(qty).replace(".", ",");
  return unit === "ud" ? `${n}` : `${n} ${unit}`;
}
