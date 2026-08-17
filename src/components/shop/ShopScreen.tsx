"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useFlat } from "@/components/FlatProvider";
import { AnnounceRun } from "@/components/runs/AnnounceRun";
import { buildPriceIndex, estimateBasket } from "@/lib/price-estimate";
import { formatCents } from "@/lib/money";
import { formatQty } from "@/lib/parse-entry";
import { normalize } from "@/lib/normalize";
import { PRIORITY_ORDER, type Item, type PriceObservation } from "@/lib/types";
import { Button, EmptyState, Stamp, cx } from "@/components/ui";

export function ShopScreen({
  items,
  history,
}: {
  items: Item[];
  history: PriceObservation[];
}) {
  const { me, memberById } = useFlat();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [onlyUrgent, setOnlyUrgent] = useState(false);

  const priceIndex = useMemo(() => buildPriceIndex(history), [history]);

  const sorted = useMemo(() => {
    const rows = onlyUrgent
      ? items.filter((i) => i.priority === "urgent" || i.priority === "high")
      : items;
    return [...rows].sort((a, b) => {
      const byPriority = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      if (byPriority !== 0) return byPriority;
      return a.name.localeCompare(b.name, "es");
    });
  }, [items, onlyUrgent]);

  const basket = useMemo(
    () =>
      estimateBasket(
        sorted.map((i) => ({
          normalized_name: i.normalized_name || normalize(i.name),
          qty: Number(i.qty),
        })),
        priceIndex,
      ),
    [sorted, priceIndex],
  );

  const pickedTotal = useMemo(() => {
    let total = 0;
    for (const item of sorted) {
      if (!picked.has(item.id)) continue;
      const estimate = priceIndex.get(item.normalized_name || normalize(item.name));
      if (estimate) total += Math.round(estimate.cents * (Number(item.qty) || 1));
    }
    return total;
  }, [picked, sorted, priceIndex]);

  function toggle(id: string) {
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="pb-20">
      <div className="pt-1">
        <h1 className="display text-[2.25rem] text-ink">Shopping</h1>
        <Stamp className="mt-0.5 block">what to pick up, and what it runs to</Stamp>
      </div>

      {/* Estimate up front — the number you want before you set off. */}
      <div className="mt-5 rounded-2xl bg-cobalt px-5 py-5 text-white">
        <Stamp className="text-white/60">Estimated basket</Stamp>
        <p className="tnum mt-1.5 text-[2.5rem] leading-none font-medium">
          {basket.knownCount > 0 ? formatCents(basket.knownCents) : "—"}
        </p>
        <p className="mt-2 text-[13px] leading-relaxed text-white/70">
          {basket.knownCount === 0
            ? "No price history yet. Scan a couple of tickets and estimates start appearing here."
            : basket.unknownCount > 0
              ? `Based on ${basket.knownCount} ${basket.knownCount === 1 ? "item" : "items"} you've bought before. ${basket.unknownCount} more ${basket.unknownCount === 1 ? "has" : "have"} no price history yet.`
              : `Based on what these ${basket.knownCount} items cost last time.`}
        </p>
      </div>

      <AnnounceRun className="mt-3" />

      {picked.size > 0 ? (
        <div className="mt-3 flex items-center justify-between rounded-2xl bg-surface px-4 py-3 shadow-tile">
          <span className="text-[14px] text-slate">
            {picked.size} in the trolley
          </span>
          <span className="tnum text-[17px] font-medium text-ink">
            {formatCents(pickedTotal)}
          </span>
        </div>
      ) : null}

      <button
        onClick={() => setOnlyUrgent((v) => !v)}
        aria-pressed={onlyUrgent}
        className={cx(
          "mt-4 h-9 rounded-full px-3.5 text-[14px] font-medium transition-colors",
          onlyUrgent
            ? "bg-citron text-ink"
            : "bg-surface text-slate shadow-tile hover:text-ink",
        )}
      >
        {onlyUrgent ? "Showing the important ones" : "Only the important ones"}
      </button>

      {sorted.length === 0 ? (
        <EmptyState
          title="Nothing to buy"
          action={
            <Link href="/list">
              <Button variant="secondary">Go to the list</Button>
            </Link>
          }
        >
          {onlyUrgent
            ? "Nothing is flagged as important right now."
            : "The list is empty. Add something and it will show up here."}
        </EmptyState>
      ) : (
        <ul className="mt-4 overflow-hidden rounded-2xl bg-surface shadow-tile">
          {sorted.map((item, index) => {
            const key = item.normalized_name || normalize(item.name);
            const estimate = priceIndex.get(key);
            const requester = memberById(item.requested_by);
            const isPicked = picked.has(item.id);
            const rising =
              estimate && estimate.latestCents > estimate.cents * 1.15;

            return (
              <li key={item.id}>
                {index > 0 ? (
                  <div className="ml-12 border-t border-hairline" />
                ) : null}
                <button
                  onClick={() => toggle(item.id)}
                  aria-pressed={isPicked}
                  className={cx(
                    "flex w-full items-center gap-3 px-4 py-3 text-left transition-colors",
                    isPicked && "bg-sunk",
                  )}
                >
                  <span
                    className={cx(
                      "grid size-6 shrink-0 place-items-center rounded-md border-[1.5px] transition-colors",
                      isPicked
                        ? "border-cobalt bg-cobalt text-white"
                        : "border-hairline",
                    )}
                  >
                    {isPicked ? (
                      <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
                        <path
                          d="m5 12.5 4.5 4.5L19 7.5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : null}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span
                      className={cx(
                        "block truncate text-[15px]",
                        isPicked ? "text-slate line-through" : "text-ink",
                      )}
                    >
                      {item.name}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-[13px] text-slate">
                      {requester ? (
                        <>
                          <span aria-hidden>{requester.avatar_emoji}</span>
                          <span className="truncate">
                            {requester.id === me.id ? "You" : requester.display_name}
                          </span>
                        </>
                      ) : null}
                      {item.qty !== 1 || item.unit !== "ud" ? (
                        <>
                          <span aria-hidden>·</span>
                          <span className="tnum">
                            {formatQty(Number(item.qty), item.unit)}
                          </span>
                        </>
                      ) : null}
                    </span>
                  </span>

                  <span className="shrink-0 text-right">
                    {estimate ? (
                      <>
                        <span className="tnum block text-[15px] text-ink">
                          {formatCents(
                            Math.round(estimate.cents * (Number(item.qty) || 1)),
                          )}
                        </span>
                        <span
                          className={cx(
                            "block text-[11px]",
                            rising ? "text-clay" : "text-slate",
                          )}
                        >
                          {rising
                            ? "up from usual"
                            : estimate.latestStore ?? "last paid"}
                        </span>
                      </>
                    ) : (
                      <span className="stamp">new</span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-6 space-y-2">
        <Link href="/substitute" className="block">
          <Button variant="secondary" size="lg" className="w-full">
            Something out of stock?
          </Button>
        </Link>
        <Link href="/tickets/new" className="block">
          <Button size="lg" className="w-full">
            Done shopping — scan the ticket
          </Button>
        </Link>
      </div>
    </div>
  );
}
