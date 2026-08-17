"use client";

import { useState } from "react";
import type { Item } from "@/lib/types";
import { useFlat } from "@/components/FlatProvider";
import { Stamp } from "@/components/ui";

/** How long something sits before the app asks whether it is still wanted. */
export const STALE_DAYS = 14;
/** How long a "keep it" answer buys before asking again. */
const SNOOZE_DAYS = 14;

export function isStale(item: Item, now = Date.now()): boolean {
  if (item.snoozed_until && new Date(item.snoozed_until).getTime() > now) {
    return false;
  }
  const age = now - new Date(item.created_at).getTime();
  return age > STALE_DAYS * 24 * 60 * 60 * 1000;
}

export function snoozeUntil(): string {
  return new Date(Date.now() + SNOOZE_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

/**
 * Items nobody has bought in a fortnight.
 *
 * Left alone these accumulate until the list is mostly things nobody wants,
 * and at that point the urgent flag stops meaning anything — which is the one
 * signal the whole app leans on. Two taps to clear each, then it goes away.
 */
export function StaleReview({
  items,
  onKeep,
  onRemove,
}: {
  items: Item[];
  onKeep: (item: Item) => void;
  onRemove: (item: Item) => void;
}) {
  const { memberById, me } = useFlat();
  const [hidden, setHidden] = useState(false);

  if (hidden || items.length === 0) return null;

  return (
    <section className="mt-4 rounded-2xl bg-surface p-4 shadow-tile">
      <div className="flex items-baseline justify-between gap-3">
        <Stamp>Still need these?</Stamp>
        <button
          onClick={() => setHidden(true)}
          className="text-[13px] font-medium text-slate hover:text-ink"
        >
          Not now
        </button>
      </div>
      <p className="mt-1.5 text-[13px] leading-relaxed text-slate">
        On the list for over {STALE_DAYS} days and still unbought.
      </p>

      <ul className="mt-3 divide-y divide-hairline">
        {items.slice(0, 5).map((item) => {
          const requester = memberById(item.requested_by);
          const isMine = item.requested_by === me.id;
          return (
            <li key={item.id} className="flex items-center gap-2 py-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] text-ink">
                  {item.name}
                </span>
                <span className="block text-[13px] text-slate">
                  {isMine ? "Yours" : (requester?.display_name ?? "Someone")}
                </span>
              </span>
              <button
                onClick={() => onKeep(item)}
                className="h-8 rounded-lg bg-sunk px-3 text-[13px] font-medium text-ink"
              >
                Keep
              </button>
              {/* Only the person who asked for it can take it off. */}
              {isMine ? (
                <button
                  onClick={() => onRemove(item)}
                  className="h-8 rounded-lg px-3 text-[13px] font-medium text-clay hover:bg-clay/10"
                >
                  Remove
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>

      {items.length > 5 ? (
        <p className="mt-2 text-[13px] text-slate">
          and {items.length - 5} more
        </p>
      ) : null}
    </section>
  );
}
