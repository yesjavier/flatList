import { contentTokens } from "./normalize";

/**
 * Matching a receipt line to a requested item.
 *
 * Claude does the primary matching during the scan, because it can read
 * "L.ENTERA PASCUAL 1L" as milk and a string comparison cannot. This module is
 * the fallback: it runs on lines Claude left unmatched, and it is the whole
 * matching story when a trip is entered by hand.
 *
 * Spanish tills abbreviate aggressively and truncate to the printer width, so
 * prefix agreement is weighted nearly as highly as an exact token match.
 */

function levenshtein(a: string, b: string, cap = 2): number {
  if (Math.abs(a.length - b.length) > cap) return cap + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      rowMin = Math.min(rowMin, curr[j]);
    }
    if (rowMin > cap) return cap + 1;
    prev = curr;
  }
  return prev[b.length];
}

function tokenSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  const short = a.length <= b.length ? a : b;
  const long = a.length <= b.length ? b : a;
  // "ENT" against "entera" — the till ran out of characters, not a mismatch.
  if (short.length >= 3 && long.startsWith(short)) return 0.9;
  if (short.length >= 4 && long.includes(short)) return 0.75;
  if (short.length >= 4 && levenshtein(a, b) <= 1) return 0.7;
  return 0;
}

/**
 * 0 to 1. Asymmetric on purpose: it asks how much of the *requested* item is
 * accounted for by the receipt line, so a long till description containing a
 * short request still scores high.
 */
export function similarity(receiptLine: string, requestedItem: string): number {
  const lineTokens = contentTokens(receiptLine);
  const itemTokens = contentTokens(requestedItem);
  if (lineTokens.length === 0 || itemTokens.length === 0) return 0;

  let total = 0;
  for (const item of itemTokens) {
    let best = 0;
    for (const line of lineTokens) {
      best = Math.max(best, tokenSimilarity(item, line));
      if (best === 1) break;
    }
    total += best;
  }
  const coverage = total / itemTokens.length;

  // A single-token request matching one token of a six-token line is weaker
  // evidence than a two-token request matching two, so taper by line length.
  const lengthPenalty = itemTokens.length === 1 && lineTokens.length > 4 ? 0.85 : 1;
  return Math.min(1, coverage * lengthPenalty);
}

export type MatchCandidate = { id: string; name: string };

export type MatchResult = {
  itemId: string;
  confidence: number;
} | null;

/**
 * Best candidate above the threshold, or null. 0.62 was chosen so that
 * "leche" matches "LECHE ENTERA 1L" but not "LECHUGA".
 */
export function bestMatch(
  receiptLine: string,
  candidates: MatchCandidate[],
  threshold = 0.62,
): MatchResult {
  let best: MatchResult = null;
  for (const candidate of candidates) {
    const confidence = similarity(receiptLine, candidate.name);
    if (confidence >= threshold && (!best || confidence > best.confidence)) {
      best = { itemId: candidate.id, confidence };
    }
  }
  return best;
}

/**
 * Assigns lines to items without letting two lines claim the same request.
 * Strongest pairings are committed first, so a confident match wins the item
 * over a marginal one that happened to be considered earlier.
 */
export function matchLines<L extends { id: string; name: string }>(
  lines: L[],
  candidates: MatchCandidate[],
  threshold = 0.62,
): Map<string, { itemId: string; confidence: number }> {
  const scored: Array<{ lineId: string; itemId: string; confidence: number }> = [];
  for (const line of lines) {
    for (const candidate of candidates) {
      const confidence = similarity(line.name, candidate.name);
      if (confidence >= threshold) {
        scored.push({ lineId: line.id, itemId: candidate.id, confidence });
      }
    }
  }
  scored.sort((a, b) => b.confidence - a.confidence);

  const assigned = new Map<string, { itemId: string; confidence: number }>();
  const claimedItems = new Set<string>();
  for (const pair of scored) {
    if (assigned.has(pair.lineId) || claimedItems.has(pair.itemId)) continue;
    assigned.set(pair.lineId, {
      itemId: pair.itemId,
      confidence: pair.confidence,
    });
    claimedItems.add(pair.itemId);
  }
  return assigned;
}
