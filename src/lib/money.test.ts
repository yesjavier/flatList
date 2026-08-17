import { test } from "node:test";
import assert from "node:assert/strict";
import { parseEurosToCents, splitCents } from "./money.ts";

test("parses the ways a price actually gets typed", () => {
  assert.equal(parseEurosToCents("3,49"), 349);
  assert.equal(parseEurosToCents("3.49"), 349);
  assert.equal(parseEurosToCents("3,49 €"), 349);
  assert.equal(parseEurosToCents("0,90"), 90);
  assert.equal(parseEurosToCents("12"), 1200);
  // Thousands separator, as a long Mercadona ticket total prints it.
  assert.equal(parseEurosToCents("1.234,50"), 123450);
});

test("rejects nonsense rather than returning NaN", () => {
  assert.equal(parseEurosToCents(""), null);
  assert.equal(parseEurosToCents("abc"), null);
  assert.equal(parseEurosToCents("3,4,5"), null);
});

test("a split always adds back up to the whole", () => {
  for (const total of [1000, 1001, 999, 1, 7, 12345]) {
    for (const n of [1, 2, 3, 4, 5, 7]) {
      const parts = splitCents(total, n);
      assert.equal(parts.length, n);
      assert.equal(
        parts.reduce((a, b) => a + b, 0),
        total,
        `${total} split ${n} ways lost cents`,
      );
    }
  }
});

test("remainder cents go to the front, not into thin air", () => {
  assert.deepEqual(splitCents(1000, 3), [334, 333, 333]);
  assert.deepEqual(splitCents(100, 4), [25, 25, 25, 25]);
  assert.deepEqual(splitCents(10, 4), [3, 3, 2, 2]);
});

test("negative lines split without drifting", () => {
  // Discounts and deposit refunds arrive as negative totals.
  const parts = splitCents(-1000, 3);
  assert.equal(
    parts.reduce((a, b) => a + b, 0),
    -1000,
  );
  assert.deepEqual(parts, [-334, -333, -333]);
});

test("splitting nothing is not an error", () => {
  assert.deepEqual(splitCents(0, 3), [0, 0, 0]);
  assert.deepEqual(splitCents(100, 0), []);
});
