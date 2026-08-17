"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { isConfigured } from "@/lib/config";
import { useFlat } from "@/components/FlatProvider";
import { normalize } from "@/lib/normalize";
import { parseEntry } from "@/lib/parse-entry";
import {
  PRIORITY_ORDER,
  PRIORITY_SHORT,
  type Item,
  type ItemPriority,
  type Staple,
} from "@/lib/types";
import { Button, EmptyState, ErrorNote, Stamp, cx } from "@/components/ui";
import { ItemRow } from "./ItemRow";
import { StapleSuggestions } from "./StapleSuggestions";
import { StaleReview, isStale, snoozeUntil } from "./StaleReview";

const PRIORITIES: ItemPriority[] = ["low", "normal", "high", "urgent"];

export function ListScreen({
  initialItems,
  staples,
}: {
  initialItems: Item[];
  staples: Staple[];
}) {
  const { flat, members, me, memberById } = useFlat();
  const supabase = useMemo(() => createClient(), []);

  const [items, setItems] = useState<Item[]>(initialItems);
  const [who, setWho] = useState<string>("all");
  const [triage, setTriage] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [draft, setDraft] = useState("");
  const [priority, setPriority] = useState<ItemPriority>("normal");
  const inputRef = useRef<HTMLInputElement>(null);

  /* ----- realtime ------------------------------------------------------- */

  useEffect(() => {
    // No backend on /preview, and an unreachable host makes the realtime
    // client retry forever in the background.
    if (!isConfigured()) return;

    const channel = supabase
      .channel(`items:${flat.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "items",
          filter: `flat_id=eq.${flat.id}`,
        },
        (payload) => {
          setItems((current) => {
            if (payload.eventType === "DELETE") {
              return current.filter((i) => i.id !== (payload.old as Item).id);
            }
            const row = payload.new as Item;
            // Anything no longer pending drops off this screen.
            if (row.status !== "pending") {
              return current.filter((i) => i.id !== row.id);
            }
            const index = current.findIndex((i) => i.id === row.id);
            if (index === -1) return [row, ...current];
            const next = [...current];
            next[index] = row;
            return next;
          });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, flat.id]);

  /* ----- how many people want the same thing ---------------------------- */

  // Two flatmates each asking for milk is one trip to the dairy aisle and a
  // stronger reason to pick it up, so rows show the combined demand.
  const demand = useMemo(() => {
    const counts = new Map<string, string[]>();
    for (const item of items) {
      const key = item.normalized_name || normalize(item.name);
      const requesters = counts.get(key) ?? [];
      if (!requesters.includes(item.requested_by)) requesters.push(item.requested_by);
      counts.set(key, requesters);
    }
    return counts;
  }, [items]);

  const visible = useMemo(() => {
    let rows = items;
    if (who !== "all") rows = rows.filter((i) => i.requested_by === who);
    if (triage) rows = rows.filter((i) => i.priority === "urgent" || i.priority === "high");

    return [...rows].sort((a, b) => {
      const byPriority = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      if (byPriority !== 0) return byPriority;

      if (triage) {
        // In triage the tie-break is how many flatmates are waiting on it.
        const aWant = demand.get(a.normalized_name || normalize(a.name))?.length ?? 1;
        const bWant = demand.get(b.normalized_name || normalize(b.name))?.length ?? 1;
        if (aWant !== bWant) return bWant - aWant;
      }
      return b.created_at.localeCompare(a.created_at);
    });
  }, [items, who, triage, demand]);

  const urgentCount = items.filter((i) => i.priority === "urgent").length;

  const onListNames = useMemo(
    () => new Set(items.map((i) => i.normalized_name || normalize(i.name))),
    [items],
  );

  const staleItems = useMemo(() => items.filter((i) => isStale(i)), [items]);

  // Arriving from a "heading to the shop" notification, which deep-links to
  // ?add=1. Put the cursor straight in the box — the whole point is that they
  // have a couple of minutes to say what they need.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("add")) {
      inputRef.current?.focus();
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  /* ----- mutations ------------------------------------------------------ */

  const addByName = useCallback(
    async (text: string, level: ItemPriority = "normal") => {
      const parsed = parseEntry(text);
      const { error } = await supabase.from("items").insert({
        flat_id: flat.id,
        requested_by: me.id,
        name: parsed.name,
        normalized_name: normalize(parsed.name),
        qty: parsed.qty,
        unit: parsed.unit,
        priority: level,
      });
      if (error) setError(`Could not add "${parsed.name}". ${error.message}`);
      return !error;
    },
    [supabase, flat.id, me.id],
  );

  const addItem = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const text = draft.trim();
      if (!text) return;

      setDraft("");
      setError(null);
      inputRef.current?.focus();

      const ok = await addByName(text, priority);
      if (!ok) setDraft(text);
    },
    [draft, priority, addByName],
  );

  /* ----- list decay ------------------------------------------------------ */

  const keepItem = useCallback(
    async (item: Item) => {
      const until = snoozeUntil();
      setItems((current) =>
        current.map((i) =>
          i.id === item.id ? { ...i, snoozed_until: until } : i,
        ),
      );
      const { error } = await supabase
        .from("items")
        .update({ snoozed_until: until })
        .eq("id", item.id);
      if (error) setError(error.message);
    },
    [supabase],
  );

  const markBought = useCallback(
    async (item: Item) => {
      setItems((current) => current.filter((i) => i.id !== item.id));
      const { error } = await supabase
        .from("items")
        .update({ status: "bought" })
        .eq("id", item.id);
      if (error) {
        setItems((current) => [item, ...current]);
        setError(`Could not tick off "${item.name}". ${error.message}`);
      }
    },
    [supabase],
  );

  const changePriority = useCallback(
    async (item: Item, next: ItemPriority) => {
      setItems((current) =>
        current.map((i) => (i.id === item.id ? { ...i, priority: next } : i)),
      );
      const { error } = await supabase
        .from("items")
        .update({ priority: next })
        .eq("id", item.id);
      if (error) {
        setItems((current) =>
          current.map((i) => (i.id === item.id ? item : i)),
        );
        setError(error.message);
      }
    },
    [supabase],
  );

  const removeItem = useCallback(
    async (item: Item) => {
      setItems((current) => current.filter((i) => i.id !== item.id));
      const { error } = await supabase.from("items").delete().eq("id", item.id);
      if (error) {
        setItems((current) => [item, ...current]);
        setError(`Could not remove "${item.name}". ${error.message}`);
      }
    },
    [supabase],
  );

  /* ----- render --------------------------------------------------------- */

  return (
    <div className="pb-24">
      <div className="pt-1">
        <h1 className="display text-[2.25rem] text-ink">
          {items.length}
          <span className="ml-2 text-[1.1rem] font-medium text-slate">
            {items.length === 1 ? "thing" : "things"}
          </span>
        </h1>
        <Stamp className="mt-0.5 block">on the list</Stamp>
      </div>

      {/* Triage — the "I'm walking home and can only carry so much" switch. */}
      <button
        onClick={() => setTriage((t) => !t)}
        aria-pressed={triage}
        className={cx(
          "mt-5 flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left transition-colors",
          triage
            ? "bg-citron text-ink"
            : "bg-surface text-ink shadow-tile hover:bg-sunk",
        )}
      >
        <svg viewBox="0 0 24 24" className="size-5 shrink-0" aria-hidden>
          <path
            d="M12 3 4 7v5c0 4.5 3.2 8.3 8 9 4.8-.7 8-4.5 8-9V7l-8-4Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M12 8v4.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <circle cx="12" cy="15.8" r="0.9" fill="currentColor" />
        </svg>
        <span className="flex-1">
          <span className="block text-[15px] font-medium">
            {triage ? "Showing only what matters" : "Walking home?"}
          </span>
          <span
            className={cx(
              "block text-[13px]",
              triage ? "text-ink/70" : "text-slate",
            )}
          >
            {triage
              ? "Tap to see everything again"
              : `Just the ${urgentCount > 0 ? `${urgentCount} urgent and the` : ""} important ones`}
          </span>
        </span>
      </button>

      {/* Filter by flatmate */}
      <div className="-mx-5 mt-4 overflow-x-auto px-5">
        <div className="flex w-max gap-2">
          <FilterChip
            active={who === "all"}
            onClick={() => setWho("all")}
            label="Everyone"
          />
          {members.map((member) => (
            <FilterChip
              key={member.id}
              active={who === member.id}
              onClick={() => setWho(who === member.id ? "all" : member.id)}
              label={member.id === me.id ? "Me" : member.display_name}
              emoji={member.avatar_emoji}
            />
          ))}
        </div>
      </div>

      {error ? (
        <div className="mt-4">
          <ErrorNote>{error}</ErrorNote>
        </div>
      ) : null}

      {/* Only when there is nothing more pressing to show. */}
      {!triage ? (
        <>
          <StapleSuggestions
            staples={staples}
            onList={onListNames}
            onAdd={(name) => addByName(name)}
          />
          <StaleReview
            items={staleItems}
            onKeep={keepItem}
            onRemove={removeItem}
          />
        </>
      ) : null}

      {/* The list */}
      <div className="mt-4">
        {visible.length === 0 ? (
          <EmptyState
            title={
              triage
                ? "Nothing urgent"
                : who !== "all"
                  ? "Nothing from them yet"
                  : "The list is empty"
            }
          >
            {triage
              ? "No one has flagged anything as needed today. Go straight home."
              : "Type what you need at the bottom of the screen. Your flatmates will see it straight away."}
          </EmptyState>
        ) : (
          <ul className="overflow-hidden rounded-2xl bg-surface shadow-tile">
            {visible.map((item, index) => {
              const requesters =
                demand.get(item.normalized_name || normalize(item.name)) ?? [];
              return (
                <li key={item.id}>
                  {index > 0 ? (
                    <div className="ml-14 border-t border-hairline" />
                  ) : null}
                  <ItemRow
                    item={item}
                    requester={memberById(item.requested_by)}
                    alsoWantedBy={requesters
                      .filter((id) => id !== item.requested_by)
                      .map((id) => memberById(id))
                      .filter((p): p is NonNullable<typeof p> => Boolean(p))}
                    onBought={() => markBought(item)}
                    onPriority={(p) => changePriority(item, p)}
                    onRemove={
                      item.requested_by === me.id ? () => removeItem(item) : undefined
                    }
                  />
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Composer — pinned so adding three things in a row costs three taps. */}
      <form
        onSubmit={addItem}
        className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-lg px-5 pb-[calc(4.5rem+env(safe-area-inset-bottom))]"
      >
        <div className="rounded-2xl border border-hairline bg-surface p-2 shadow-tile">
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Add something — try “2 leche”"
              aria-label="Add an item"
              enterKeyHint="done"
              className="h-10 flex-1 bg-transparent px-2 text-[15px] text-ink placeholder:text-slate/60 focus:outline-none"
            />
            <Button type="submit" size="sm" disabled={!draft.trim()}>
              Add
            </Button>
          </div>
          <div className="mt-1 flex gap-1 px-1">
            {PRIORITIES.map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setPriority(level)}
                aria-pressed={priority === level}
                className={cx(
                  "h-7 flex-1 rounded-md text-[11px] font-medium transition-colors",
                  priority === level
                    ? level === "urgent"
                      ? "bg-citron text-ink"
                      : "bg-cobalt text-white"
                    : "text-slate hover:bg-sunk",
                )}
              >
                {PRIORITY_SHORT[level]}
              </button>
            ))}
          </div>
        </div>
      </form>
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  label,
  emoji,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  emoji?: string;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        "flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-medium whitespace-nowrap transition-colors",
        active
          ? "bg-cobalt text-white"
          : "bg-surface text-slate shadow-tile hover:text-ink",
      )}
    >
      {emoji ? <span aria-hidden>{emoji}</span> : null}
      {label}
    </button>
  );
}
