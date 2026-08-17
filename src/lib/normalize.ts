// Combining diacritical marks, U+0300–U+036F. Written as escapes so the
// source stays plain ASCII and no editor or tool can mangle it.
const COMBINING_MARKS = /[̀-ͯ]/g;

/**
 * Canonical form for a product name, used both to match a receipt line to a
 * requested item and to key price history.
 *
 * Accents go because a till prints "PLATANO" and a person types "plátano".
 */
export function normalize(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(COMBINING_MARKS, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function tokenize(name: string): string[] {
  return normalize(name).split(" ").filter(Boolean);
}

/**
 * Words that carry no distinguishing information on a Spanish receipt. Dropped
 * before matching so "BOLSA DE PATATAS" and "patatas" line up.
 */
const NOISE = new Set([
  "de",
  "del",
  "la",
  "el",
  "los",
  "las",
  "y",
  "con",
  "sin",
  "para",
  "bolsa",
  "paq",
  "paquete",
  "ud",
  "uds",
  "unidad",
  "kg",
  "gr",
  "g",
  "ml",
  "cl",
  "l",
  "lt",
]);

export function contentTokens(name: string): string[] {
  const tokens = tokenize(name).filter((t) => !NOISE.has(t) && !/^\d+$/.test(t));
  // If a name is nothing but noise and numbers, keep the raw tokens rather
  // than returning an empty set that matches everything.
  return tokens.length > 0 ? tokens : tokenize(name);
}
