"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { isConfigured } from "@/lib/config";
import { useFlat } from "@/components/FlatProvider";
import type { ShoppingRun } from "@/lib/types";
import { cx } from "@/components/ui";

function minutesLeft(closesAt: string): number {
  return Math.max(0, Math.ceil((new Date(closesAt).getTime() - Date.now()) / 60_000));
}

/**
 * Shown on every screen while someone is out shopping. Two jobs: give
 * everyone else a deadline to speak up, and give the shopper a one-tap way to
 * finish. It disappears entirely when no one is out, so it costs nothing the
 * rest of the time.
 */
export function ActiveRunBanner({ initialRun }: { initialRun: ShoppingRun | null }) {
  const router = useRouter();
  const { flat, me, memberById } = useFlat();
  const supabase = useMemo(() => createClient(), []);

  const [run, setRun] = useState(initialRun);
  // A bare counter drives the re-render; the remaining time is derived below
  // rather than stored, so there is no second copy of it to fall out of date.
  const [, tick] = useState(0);

  useEffect(() => {
    if (!isConfigured()) return;

    const channel = supabase
      .channel(`runs:${flat.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "shopping_runs",
          filter: `flat_id=eq.${flat.id}`,
        },
        (payload) => {
          const row = payload.new as ShoppingRun | undefined;
          if (payload.eventType === "DELETE" || !row) return setRun(null);
          setRun(row.ended_at ? null : row);
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, flat.id]);

  useEffect(() => {
    if (!run) return;
    const timer = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(timer);
  }, [run]);

  if (!run) return null;

  const left = minutesLeft(run.closes_at);
  const shopper = memberById(run.shopper_id);
  const mine = run.shopper_id === me.id;
  const open = left > 0;

  async function end() {
    setRun(null);
    await fetch("/api/runs", { method: "DELETE" });
    router.refresh();
  }

  return (
    <div
      className={cx(
        "rise mb-3 flex items-center gap-3 rounded-2xl px-4 py-3",
        open ? "bg-citron text-ink" : "bg-surface text-ink shadow-tile",
      )}
    >
      <span className="text-xl" aria-hidden>
        {shopper?.avatar_emoji ?? "🛒"}
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium">
          {mine ? "You're" : `${shopper?.display_name ?? "Someone"} is`} at{" "}
          {run.store ?? "the shop"}
        </p>
        <p className={cx("text-[13px]", open ? "text-ink/70" : "text-slate")}>
          {run.note
            ? run.note
            : open
              ? mine
                ? `${left} min for the others to add things`
                : `${left} min to add anything you need`
              : "Last call has closed"}
        </p>
      </div>

      {mine ? (
        <div className="flex shrink-0 gap-1.5">
          <Link
            href="/tickets/new"
            className="rounded-lg bg-ink/10 px-3 py-2 text-[13px] font-medium whitespace-nowrap"
          >
            Scan ticket
          </Link>
          <button
            onClick={end}
            className="rounded-lg px-2 py-2 text-[13px] font-medium opacity-70"
          >
            End
          </button>
        </div>
      ) : open ? (
        <Link
          href="/list?add=1"
          className="shrink-0 rounded-lg bg-ink/10 px-3 py-2 text-[13px] font-medium whitespace-nowrap"
        >
          Add something
        </Link>
      ) : null}
    </div>
  );
}
