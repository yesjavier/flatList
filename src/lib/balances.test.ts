import { test } from "node:test";
import assert from "node:assert/strict";
import { outstandingCents, simplifyDebts, type Balance } from "./balances.ts";

/** Applies the transfers and returns the resulting net positions. */
function applyTransfers(balances: Balance[]) {
  const net = new Map(balances.map((b) => [b.userId, b.netCents]));
  for (const transfer of simplifyDebts(balances)) {
    net.set(transfer.from, (net.get(transfer.from) ?? 0) + transfer.amountCents);
    net.set(transfer.to, (net.get(transfer.to) ?? 0) - transfer.amountCents);
  }
  return net;
}

test("settles everyone to zero", () => {
  const balances: Balance[] = [
    { userId: "ana", netCents: 4210 },
    { userId: "marc", netCents: -1500 },
    { userId: "júlia", netCents: -2710 },
  ];

  for (const [user, net] of applyTransfers(balances)) {
    assert.equal(net, 0, `${user} was left at ${net}`);
  }
});

test("never needs more than one transfer fewer than there are people", () => {
  const balances: Balance[] = [
    { userId: "a", netCents: 5000 },
    { userId: "b", netCents: 2500 },
    { userId: "c", netCents: -3000 },
    { userId: "d", netCents: -4500 },
  ];
  assert.ok(simplifyDebts(balances).length <= balances.length - 1);
});

test("a flat that is square produces no transfers", () => {
  const balances: Balance[] = [
    { userId: "a", netCents: 0 },
    { userId: "b", netCents: 0 },
  ];
  assert.deepEqual(simplifyDebts(balances), []);
  assert.equal(outstandingCents(balances), 0);
});

test("one debtor and one creditor is a single transfer", () => {
  const transfers = simplifyDebts([
    { userId: "ana", netCents: 1299 },
    { userId: "marc", netCents: -1299 },
  ]);
  assert.deepEqual(transfers, [
    { from: "marc", to: "ana", amountCents: 1299 },
  ]);
});

test("odd cents do not strand a transfer", () => {
  const balances: Balance[] = [
    { userId: "a", netCents: 1 },
    { userId: "b", netCents: 1 },
    { userId: "c", netCents: -2 },
  ];
  for (const [user, net] of applyTransfers(balances)) {
    assert.equal(net, 0, `${user} was left at ${net}`);
  }
});

test("outstanding counts each euro once, not twice", () => {
  const balances: Balance[] = [
    { userId: "a", netCents: 3000 },
    { userId: "b", netCents: -1000 },
    { userId: "c", netCents: -2000 },
  ];
  assert.equal(outstandingCents(balances), 3000);
});
