/**
 * Turning a pile of shared receipt lines into "Ana pays Marc €14,20".
 */

export type Balance = { userId: string; netCents: number };

export type Transfer = { from: string; to: string; amountCents: number };

/**
 * Reduces everyone's net position to the fewest transfers that clear it.
 *
 * Repeatedly settles the largest debtor against the largest creditor. That is
 * not provably the minimum number of transfers — that problem is NP-hard — but
 * it never produces more than n-1 transfers and in a flat of four or five it
 * is almost always the obvious answer a person would reach for anyway.
 *
 * Nets must sum to zero, which `flat_balances` guarantees.
 */
export function simplifyDebts(
  balances: Balance[],
  minTransferCents = 1,
): Transfer[] {
  const debtors = balances
    .filter((b) => b.netCents < 0)
    .map((b) => ({ userId: b.userId, amount: -b.netCents }))
    .sort((a, b) => b.amount - a.amount);

  const creditors = balances
    .filter((b) => b.netCents > 0)
    .map((b) => ({ userId: b.userId, amount: b.netCents }))
    .sort((a, b) => b.amount - a.amount);

  const transfers: Transfer[] = [];
  let d = 0;
  let c = 0;

  while (d < debtors.length && c < creditors.length) {
    const amount = Math.min(debtors[d].amount, creditors[c].amount);
    if (amount >= minTransferCents) {
      transfers.push({
        from: debtors[d].userId,
        to: creditors[c].userId,
        amountCents: amount,
      });
    }
    debtors[d].amount -= amount;
    creditors[c].amount -= amount;
    if (debtors[d].amount < minTransferCents) d++;
    if (creditors[c].amount < minTransferCents) c++;
  }

  return transfers;
}

/** What one person owes or is owed, for the headline figure on their screen. */
export function netFor(balances: Balance[], userId: string): number {
  return balances.find((b) => b.userId === userId)?.netCents ?? 0;
}

/**
 * Total money in motion — the sum of what everyone in credit is waiting on.
 * Half the sum of absolute nets, since every euro is owed by one person and
 * owed to another.
 */
export function outstandingCents(balances: Balance[]): number {
  return balances.reduce((sum, b) => sum + Math.max(0, b.netCents), 0);
}
