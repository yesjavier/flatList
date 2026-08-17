"use client";

import { useState } from "react";
import { formatQty } from "@/lib/parse-entry";
import { PRIORITY_SHORT, type Item, type ItemPriority, type Profile } from "@/lib/types";
import { Avatar, cx } from "@/components/ui";

const PRIORITIES: ItemPriority[] = ["low", "normal", "high", "urgent"];

const EDGE: Record<ItemPriority, string> = {
  low: "pri-low",
  normal: "pri-normal",
  high: "pri-high",
  urgent: "pri-urgent",
};

export function ItemRow({
  item,
  requester,
  alsoWantedBy,
  onBought,
  onPriority,
  onRemove,
}: {
  item: Item;
  requester?: Profile;
  alsoWantedBy: Profile[];
  onBought: () => void;
  onPriority: (priority: ItemPriority) => void;
  onRemove?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const qty = formatQty(item.qty, item.unit);
  const showQty = item.qty !== 1 || item.unit !== "ud";

  return (
    <div className={cx(EDGE[item.priority], "bg-surface")}>
      <div className="flex items-center gap-3 py-2.5 pr-3 pl-4">
        <button
          onClick={onBought}
          aria-label={`Tick off ${item.name}`}
          className="group grid size-7 shrink-0 place-items-center rounded-full border-[1.5px] border-hairline transition-colors hover:border-moss"
        >
          <svg
            viewBox="0 0 24 24"
            className="size-4 text-transparent transition-colors group-hover:text-moss"
            aria-hidden
          >
            <path
              d="m5 12.5 4.5 4.5L19 7.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        <button
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="min-w-0 flex-1 text-left"
        >
          <div className="flex items-baseline gap-2">
            <span className="truncate text-[15px] text-ink">{item.name}</span>
            {showQty ? (
              <span className="tnum shrink-0 text-[13px] text-slate">{qty}</span>
            ) : null}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[13px] text-slate">
            {requester ? (
              <>
                <span aria-hidden>{requester.avatar_emoji}</span>
                <span className="truncate">{requester.display_name}</span>
              </>
            ) : null}
            {alsoWantedBy.length > 0 ? (
              <span className="flex items-center gap-1 text-cobalt">
                <span aria-hidden>·</span>
                {alsoWantedBy.map((p) => (
                  <Avatar
                    key={p.id}
                    emoji={p.avatar_emoji}
                    name={p.display_name}
                    size={16}
                  />
                ))}
                <span>
                  {alsoWantedBy.length === 1
                    ? "wants it too"
                    : "also want it"}
                </span>
              </span>
            ) : null}
            {item.note ? <span className="truncate">· {item.note}</span> : null}
          </div>
        </button>

        <span
          className={cx(
            "stamp shrink-0 rounded-full px-2 py-1",
            item.priority === "urgent"
              ? "bg-citron text-ink"
              : item.priority === "high"
                ? "bg-cobalt-tint text-cobalt"
                : "text-slate",
          )}
        >
          {PRIORITY_SHORT[item.priority]}
        </span>
      </div>

      {open ? (
        <div className="rise flex items-center gap-2 pr-3 pb-3 pl-14">
          <div className="flex flex-1 gap-1 rounded-lg bg-sunk p-1">
            {PRIORITIES.map((level) => (
              <button
                key={level}
                onClick={() => onPriority(level)}
                aria-pressed={item.priority === level}
                className={cx(
                  "h-7 flex-1 rounded-md text-[11px] font-medium transition-colors",
                  item.priority === level
                    ? level === "urgent"
                      ? "bg-citron text-ink"
                      : "bg-cobalt text-white"
                    : "text-slate hover:bg-surface",
                )}
              >
                {PRIORITY_SHORT[level]}
              </button>
            ))}
          </div>
          {onRemove ? (
            <button
              onClick={onRemove}
              className="h-9 shrink-0 rounded-lg px-3 text-[13px] font-medium text-clay transition-colors hover:bg-clay/10"
            >
              Remove
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
