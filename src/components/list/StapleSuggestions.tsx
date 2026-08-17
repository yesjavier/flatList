"use client";

import { useMemo, useState } from "react";
import type { Staple } from "@/lib/types";
import { Stamp } from "@/components/ui";

/**
 * "You usually buy leche about now."
 *
 * Derived from what the flat actually rebuys rather than a generic staples
 * list, so it never suggests something nobody here eats. A product needs three
 * purchases before it counts as a habit, and it only surfaces once it is
 * roughly due — otherwise this becomes a nag and gets ignored.
 */
export function StapleSuggestions({
  staples,
  onList,
  onAdd,
}: {
  staples: Staple[];
  /** Normalised names already on the list, so nothing is suggested twice. */
  onList: Set<string>;
  onAdd: (name: string) => void;
}) {
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [added, setAdded] = useState<Set<string>>(new Set());

  const due = useMemo(
    () =>
      staples
        .filter((s) => {
          if (onList.has(s.normalized_name)) return false;
          if (dismissed.has(s.normalized_name)) return false;
          if (!s.avg_interval_days || s.avg_interval_days <= 0) return false;
          // A little early is useful; a lot early is noise.
          return s.days_since >= s.avg_interval_days * 0.8;
        })
        // Most overdue first.
        .sort(
          (a, b) =>
            b.days_since / b.avg_interval_days -
            a.days_since / a.avg_interval_days,
        )
        .slice(0, 6),
    [staples, onList, dismissed],
  );

  if (due.length === 0) return null;

  return (
    <section className="mt-4">
      <Stamp>You usually have these by now</Stamp>
      <div className="-mx-5 mt-2 overflow-x-auto px-5">
        <div className="flex w-max gap-2">
          {due.map((staple) => {
            const isAdded = added.has(staple.normalized_name);
            return (
              <div
                key={staple.normalized_name}
                className="flex h-9 items-center gap-1 rounded-full bg-surface pr-1 pl-3 shadow-tile"
              >
                <button
                  onClick={() => {
                    onAdd(staple.display_name);
                    setAdded((c) => new Set(c).add(staple.normalized_name));
                  }}
                  disabled={isAdded}
                  className="flex items-center gap-1.5 text-[14px] font-medium whitespace-nowrap text-ink disabled:text-slate"
                >
                  <span className="text-cobalt" aria-hidden>
                    {isAdded ? "✓" : "+"}
                  </span>
                  {staple.display_name}
                  <span className="stamp">
                    {Math.round(staple.days_since)}d
                  </span>
                </button>
                <button
                  onClick={() =>
                    setDismissed((c) => new Set(c).add(staple.normalized_name))
                  }
                  aria-label={`Not this time: ${staple.display_name}`}
                  className="grid size-7 place-items-center rounded-full text-slate hover:text-ink"
                >
                  <svg viewBox="0 0 24 24" className="size-3.5" aria-hidden>
                    <path
                      d="M6 6l12 12M18 6 6 18"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
