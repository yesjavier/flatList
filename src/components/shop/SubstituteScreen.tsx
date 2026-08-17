"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useFlat } from "@/components/FlatProvider";
import { normalize } from "@/lib/normalize";
import type { Substitutions } from "@/lib/substitution-schema";
import {
  Button,
  ErrorNote,
  Input,
  Spinner,
  Stamp,
  Tile,
  cx,
} from "@/components/ui";

/**
 * The aisle problem.
 *
 * Dietary constraints are useless as a meal planner and genuinely useful here:
 * the shelf is empty, you are improvising for four people, and you cannot
 * remember whether Marc's thing is gluten or lactose. Same data, at the moment
 * it decides something.
 */
export function SubstituteScreen({
  initialItem,
  listNames,
}: {
  /** Prefilled by the server when deep-linked as /substitute?item=… */
  initialItem: string;
  listNames: string[];
}) {
  const { flat, members, me } = useFlat();
  const supabase = useMemo(() => createClient(), []);

  const [item, setItem] = useState(initialItem);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Substitutions | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<Set<string>>(new Set());

  const constrained = members.filter(
    (m) => m.allergies.length > 0 || m.excludes.length > 0,
  );

  async function ask(subject?: string) {
    const target = (subject ?? item).trim();
    if (!target) return;
    if (subject) setItem(subject);

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch("/api/substitute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item: target, reason }),
      });
      const payload = await response.json();
      if (!response.ok) setError(payload.error ?? "Could not find anything.");
      else setResult(payload as Substitutions);
    } catch {
      setError("Could not reach the server. Check your connection.");
    }
    setLoading(false);
  }

  async function addToList(name: string) {
    setAdded((current) => new Set(current).add(name));
    const { error: insertError } = await supabase.from("items").insert({
      flat_id: flat.id,
      requested_by: me.id,
      name,
      normalized_name: normalize(name),
      priority: "normal" as const,
      note: item ? `instead of ${item}` : null,
    });
    if (insertError) {
      setAdded((current) => {
        const next = new Set(current);
        next.delete(name);
        return next;
      });
      setError(insertError.message);
    }
  }

  return (
    <div>
      <Link
        href="/shop"
        className="stamp inline-flex items-center gap-1 pt-1 hover:text-ink"
      >
        ← Shopping
      </Link>

      <h1 className="display mt-3 text-[2.25rem] leading-none text-ink">
        Out of stock?
      </h1>
      <p className="mt-2.5 max-w-[38ch] text-[15px] leading-relaxed text-slate">
        Say what you came for and we&apos;ll find something the whole flat can
        eat.
      </p>

      <div className="mt-5 flex gap-2">
        <Input
          value={item}
          onChange={(e) => setItem(e.target.value)}
          placeholder="Pan sin gluten"
          aria-label="What you were looking for"
          enterKeyHint="search"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !loading) ask();
          }}
        />
        <Button onClick={() => ask()} disabled={loading || !item.trim()} className="shrink-0">
          {loading ? <Spinner /> : null}
          {loading ? "Looking" : "Find"}
        </Button>
      </div>

      <Input
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Optional — only the big bags left, too expensive…"
        aria-label="What's the problem"
        className="mt-2"
      />

      {/* One tap from the actual list, which is where most of these start. */}
      {listNames.length > 0 && !result ? (
        <div className="mt-5">
          <Stamp>On your list</Stamp>
          <div className="-mx-5 mt-2 overflow-x-auto px-5">
            <div className="flex w-max gap-2">
              {listNames.slice(0, 12).map((name) => (
                <button
                  key={name}
                  onClick={() => ask(name)}
                  className="h-9 rounded-full bg-surface px-3.5 text-[14px] font-medium whitespace-nowrap text-slate shadow-tile hover:text-ink"
                >
                  {name}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {constrained.length > 0 ? (
        <p className="mt-4 text-[13px] leading-relaxed text-slate">
          Checking against{" "}
          {constrained.map((m) => m.display_name).join(", ")}
          &apos;s requirements. Packaged products change recipe — read the label
          before you buy.
        </p>
      ) : null}

      {error ? (
        <div className="mt-4">
          <ErrorNote>{error}</ErrorNote>
        </div>
      ) : null}

      {result ? (
        <div className="mt-5 space-y-2.5">
          {result.alternatives.map((alt) => {
            const isAdded = added.has(alt.name);
            return (
              <Tile key={alt.name} className="px-4 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-[16px] font-medium text-ink">
                    {alt.name}
                  </h2>
                  <span
                    className={cx(
                      "stamp shrink-0 rounded-full px-2 py-1",
                      alt.works_for_everyone
                        ? "bg-moss/12 text-moss"
                        : "bg-citron text-ink",
                    )}
                  >
                    {alt.works_for_everyone ? "All good" : "Check"}
                  </span>
                </div>
                <p className="mt-1 text-[14px] leading-relaxed text-slate">
                  {alt.why}
                </p>
                {alt.caution ? (
                  <p className="mt-2 rounded-lg bg-citron/25 px-2.5 py-2 text-[13px] leading-relaxed text-ink">
                    {alt.caution}
                  </p>
                ) : null}
                <button
                  onClick={() => addToList(alt.name)}
                  disabled={isAdded}
                  className="mt-2.5 text-[13px] font-medium text-cobalt hover:underline disabled:text-slate disabled:no-underline"
                >
                  {isAdded ? "Added to the list" : "Add to the list"}
                </button>
              </Tile>
            );
          })}

          {result.note ? (
            <p className="px-1 pt-1 text-[14px] leading-relaxed text-slate">
              {result.note}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
