import type { PriceObservation } from "./types";

export type PriceEstimate = {
  cents: number;
  /** How many past sightings the figure rests on. */
  observations: number;
  /** Most recent price seen, for showing movement. */
  latestCents: number;
  latestStore: string | null;
  observedAt: string;
};

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}

/**
 * Groups price history by product.
 *
 * The estimate is a median of the last handful of sightings rather than the
 * most recent one: a single promotion or a mis-scanned line should not reset
 * what the flat thinks olive oil costs.
 */
export function buildPriceIndex(
  history: PriceObservation[],
  windowSize = 5,
): Map<string, PriceEstimate> {
  const grouped = new Map<string, PriceObservation[]>();
  for (const row of history) {
    const list = grouped.get(row.normalized_name) ?? [];
    list.push(row);
    grouped.set(row.normalized_name, list);
  }

  const index = new Map<string, PriceEstimate>();
  for (const [name, rows] of grouped) {
    const recent = rows
      .sort((a, b) => b.observed_at.localeCompare(a.observed_at))
      .slice(0, windowSize);

    index.set(name, {
      cents: median(recent.map((r) => r.unit_price_cents)),
      observations: recent.length,
      latestCents: recent[0].unit_price_cents,
      latestStore: recent[0].store,
      observedAt: recent[0].observed_at,
    });
  }
  return index;
}

export type BasketEstimate = {
  /** Total for the items we have seen before. */
  knownCents: number;
  /** How many items we have no price for. */
  unknownCount: number;
  knownCount: number;
};

export function estimateBasket(
  items: Array<{ normalized_name: string; qty: number }>,
  index: Map<string, PriceEstimate>,
): BasketEstimate {
  let knownCents = 0;
  let knownCount = 0;
  let unknownCount = 0;

  for (const item of items) {
    const estimate = index.get(item.normalized_name);
    if (!estimate) {
      unknownCount++;
      continue;
    }
    knownCents += Math.round(estimate.cents * (item.qty || 1));
    knownCount++;
  }

  return { knownCents, knownCount, unknownCount };
}
