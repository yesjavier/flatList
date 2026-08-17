"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useFlat } from "@/components/FlatProvider";
import { netFor, outstandingCents, simplifyDebts, type Balance } from "@/lib/balances";
import { formatCents } from "@/lib/money";
import type { Payment } from "@/lib/types";
import { SettleCard } from "./SettleCard";
import {
  EmptyState,
  ErrorNote,
  LeaderRow,
  Stamp,
  Tile,
  cx,
} from "@/components/ui";

const dateFormat = new Intl.DateTimeFormat("es-ES", {
  day: "numeric",
  month: "short",
});

export function BalanceScreen({
  balances,
  payments,
  shopCounts,
  lookback,
}: {
  balances: Balance[];
  payments: Payment[];
  /** Shops done per person over the recent window, keyed by user id. */
  shopCounts: Record<string, number>;
  lookback: number;
}) {
  const router = useRouter();
  const { flat, members, me, memberById } = useFlat();
  const supabase = useMemo(() => createClient(), []);

  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const transfers = useMemo(() => simplifyDebts(balances), [balances]);
  const myNet = netFor(balances, me.id);
  const outstanding = outstandingCents(balances);

  const mine = transfers.filter((t) => t.from === me.id || t.to === me.id);
  const others = transfers.filter((t) => t.from !== me.id && t.to !== me.id);

  async function recordPayment(
    from: string,
    to: string,
    amountCents: number,
    key: string,
  ) {
    setBusy(key);
    setError(null);

    const { error: insertError } = await supabase.from("payments").insert({
      flat_id: flat.id,
      from_user: from,
      to_user: to,
      amount_cents: amountCents,
      created_by: me.id,
    });

    setBusy(null);
    if (insertError) {
      setError(insertError.message);
      return;
    }
    router.refresh();
  }

  const settled = outstanding === 0;
  const totalShops = Object.values(shopCounts).reduce((a, b) => a + b, 0);

  return (
    <div>
      <div className="pt-1">
        <h1 className="display text-[2.25rem] text-ink">Balance</h1>
        <Stamp className="mt-0.5 block">who owes what</Stamp>
      </div>

      {/* The one number that matters to the person holding the phone. */}
      <div className="mt-5 rounded-2xl bg-surface px-5 py-6 text-center shadow-tile">
        <Stamp>
          {myNet > 0
            ? "You are owed"
            : myNet < 0
              ? "You owe"
              : "You are square"}
        </Stamp>
        <p
          className={cx(
            "tnum mt-2 text-[2.75rem] leading-none font-medium",
            myNet > 0 ? "text-moss" : myNet < 0 ? "text-clay" : "text-ink",
          )}
        >
          {formatCents(Math.abs(myNet))}
        </p>
        {outstanding > 0 ? (
          <p className="mt-2.5 text-[13px] text-slate">
            {formatCents(outstanding)} moving around the flat in total
          </p>
        ) : null}
      </div>

      {error ? (
        <div className="mt-4">
          <ErrorNote>{error}</ErrorNote>
        </div>
      ) : null}

      {settled ? (
        <EmptyState title="Nobody owes anybody">
          Everything so far is squared up. Scan the next ticket and it will
          start again.
        </EmptyState>
      ) : (
        <>
          {mine.length > 0 ? (
            <section className="mt-7">
              <Stamp>Your settle-up</Stamp>
              <div className="mt-2 space-y-2">
                {mine.map((transfer) => {
                  const owing = transfer.from === me.id;
                  const other = memberById(owing ? transfer.to : transfer.from);
                  const key = `${transfer.from}-${transfer.to}`;
                  return (
                    <SettleCard
                      key={key}
                      other={other}
                      amountCents={transfer.amountCents}
                      owing={owing}
                      busy={busy === key}
                      onConfirm={() =>
                        recordPayment(
                          transfer.from,
                          transfer.to,
                          transfer.amountCents,
                          key,
                        )
                      }
                    />
                  );
                })}
              </div>
            </section>
          ) : null}

          {others.length > 0 ? (
            <section className="mt-7">
              <Stamp>Between the others</Stamp>
              <Tile className="mt-2 divide-y divide-hairline">
                {others.map((transfer) => {
                  const from = memberById(transfer.from);
                  const to = memberById(transfer.to);
                  return (
                    <div
                      key={`${transfer.from}-${transfer.to}`}
                      className="px-4 py-3"
                    >
                      <LeaderRow
                        label={
                          <span className="flex items-center gap-1.5 text-[14px]">
                            <span aria-hidden>{from?.avatar_emoji}</span>
                            {from?.display_name}
                            <span className="text-slate">→</span>
                            <span aria-hidden>{to?.avatar_emoji}</span>
                            {to?.display_name}
                          </span>
                        }
                        value={formatCents(transfer.amountCents)}
                      />
                    </div>
                  );
                })}
              </Tile>
            </section>
          ) : null}
        </>
      )}

      {/* Standing position, so people can see the whole picture. */}
      <section className="mt-7">
        <Stamp>Everyone</Stamp>
        <Tile className="mt-2 divide-y divide-hairline">
          {members.map((member) => {
            const net = netFor(balances, member.id);
            return (
              <div key={member.id} className="px-4 py-3">
                <LeaderRow
                  label={
                    <span className="flex items-center gap-2 text-[15px]">
                      <span aria-hidden>{member.avatar_emoji}</span>
                      {member.id === me.id ? "You" : member.display_name}
                    </span>
                  }
                  value={
                    <span
                      className={cx(
                        net > 0 ? "text-moss" : net < 0 ? "text-clay" : "text-slate",
                      )}
                    >
                      {net === 0 ? "—" : formatCents(Math.abs(net))}
                    </span>
                  }
                  sub={
                    net === 0
                      ? "square"
                      : net > 0
                        ? "is owed"
                        : "owes"
                  }
                />
              </div>
            );
          })}
        </Tile>
      </section>

      {/* Money settles itself. The legwork does not, and it is the thing
          people quietly resent — so it gets shown, plainly, without scoring
          anyone. */}
      {totalShops > 0 ? (
        <section className="mt-7">
          <Stamp>Who has been going</Stamp>
          <Tile className="mt-2 space-y-2.5 px-4 py-4">
            {members.map((member) => {
              const trips = shopCounts[member.id] ?? 0;
              const share = totalShops > 0 ? trips / totalShops : 0;
              return (
                <div key={member.id}>
                  <div className="flex items-baseline gap-2 text-[14px]">
                    <span aria-hidden>{member.avatar_emoji}</span>
                    <span className="flex-1 truncate text-ink">
                      {member.id === me.id ? "You" : member.display_name}
                    </span>
                    <span className="tnum text-slate">
                      {trips} of {totalShops}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-sunk">
                    <div
                      className="h-full rounded-full bg-cobalt"
                      style={{ width: `${Math.round(share * 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
            <p className="pt-1 text-[13px] leading-relaxed text-slate">
              The last {totalShops === 1 ? "shop" : `${totalShops} shops`}
              {totalShops >= lookback ? ` (most recent ${lookback})` : ""}.
            </p>
          </Tile>
        </section>
      ) : null}

      {payments.length > 0 ? (
        <section className="mt-7">
          <Stamp>Payments</Stamp>
          <Tile className="mt-2 divide-y divide-hairline">
            {payments.map((payment) => {
              const from = memberById(payment.from_user);
              const to = memberById(payment.to_user);
              return (
                <div key={payment.id} className="px-4 py-3">
                  <LeaderRow
                    label={
                      <span className="text-[14px]">
                        {from?.display_name ?? "Someone"} paid{" "}
                        {to?.display_name ?? "someone"}
                      </span>
                    }
                    sub={dateFormat.format(new Date(payment.created_at))}
                    value={formatCents(payment.amount_cents)}
                  />
                </div>
              );
            })}
          </Tile>
        </section>
      ) : null}
    </div>
  );
}
