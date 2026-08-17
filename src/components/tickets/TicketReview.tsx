"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useFlat } from "@/components/FlatProvider";
import { formatCents, formatCentsPlain, splitCents } from "@/lib/money";
import type { LineShare, ReceiptLine, ShoppingTrip } from "@/lib/types";
import { LineTriage, PayerAvatars } from "./LineTriage";
import { Button, ErrorNote, Spinner, Stamp, cx } from "@/components/ui";

const dateFormat = new Intl.DateTimeFormat("es-ES", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

export function TicketReview({
  trip,
  lines: initialLines,
  shares: initialShares,
}: {
  trip: ShoppingTrip;
  lines: ReceiptLine[];
  shares: LineShare[];
}) {
  const router = useRouter();
  const { flat, members, memberById } = useFlat();
  const supabase = useMemo(() => createClient(), []);

  const [lines, setLines] = useState(initialLines);
  const [shares, setShares] = useState(initialShares);
  const [openLine, setOpenLine] = useState<string | null>(null);
  const [busyLineId, setBusyLineId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [settling, setSettling] = useState(false);

  const shopper = memberById(trip.shopper_id);

  const sharesByLine = useMemo(() => {
    const map = new Map<string, LineShare[]>();
    for (const share of shares) {
      const list = map.get(share.line_id) ?? [];
      list.push(share);
      map.set(share.line_id, list);
    }
    return map;
  }, [shares]);

  const undecided = lines.filter((l) => l.needs_review);

  const parsedTotal = lines.reduce((sum, l) => sum + l.total_cents, 0);
  const printedTotal = trip.receipt_total_cents;
  const drift = printedTotal != null ? parsedTotal - printedTotal : 0;
  const hasDrift = printedTotal != null && Math.abs(drift) > 2;

  /* ----- assigning a line ------------------------------------------------ */

  async function assign(line: ReceiptLine, userIds: string[]) {
    if (userIds.length === 0) return;
    setBusyLineId(line.id);
    setError(null);

    const parts = splitCents(line.total_cents, userIds.length);
    const optimistic: LineShare[] = userIds.map((userId, i) => ({
      id: `${line.id}:${userId}`,
      flat_id: flat.id,
      line_id: line.id,
      user_id: userId,
      amount_cents: parts[i],
    }));

    const previousShares = shares;
    const previousLines = lines;

    setShares((current) => [
      ...current.filter((s) => s.line_id !== line.id),
      ...optimistic,
    ]);
    setLines((current) =>
      current.map((l) =>
        l.id === line.id
          ? {
              ...l,
              needs_review: false,
              is_shared: userIds.length === members.length,
            }
          : l,
      ),
    );

    const { error: deleteError } = await supabase
      .from("line_shares")
      .delete()
      .eq("line_id", line.id);

    if (deleteError) {
      setShares(previousShares);
      setLines(previousLines);
      setBusyLineId(null);
      setError(deleteError.message);
      return;
    }

    const { data, error: insertError } = await supabase
      .from("line_shares")
      .insert(
        optimistic.map(({ flat_id, line_id, user_id, amount_cents }) => ({
          flat_id,
          line_id,
          user_id,
          amount_cents,
        })),
      )
      .select();

    if (insertError) {
      setShares(previousShares);
      setLines(previousLines);
      setBusyLineId(null);
      setError(insertError.message);
      return;
    }

    // Swap the optimistic rows for the real ones so ids are genuine.
    setShares((current) => [
      ...current.filter((s) => s.line_id !== line.id),
      ...((data ?? []) as LineShare[]),
    ]);

    await supabase
      .from("receipt_lines")
      .update({
        is_shared: userIds.length === members.length,
        needs_review: false,
      })
      .eq("id", line.id);

    setBusyLineId(null);
  }

  async function removeLine(line: ReceiptLine) {
    const previousLines = lines;
    const previousShares = shares;
    setLines((current) => current.filter((l) => l.id !== line.id));
    setShares((current) => current.filter((s) => s.line_id !== line.id));

    const { error: deleteError } = await supabase
      .from("receipt_lines")
      .delete()
      .eq("id", line.id);

    if (deleteError) {
      setLines(previousLines);
      setShares(previousShares);
      setError(deleteError.message);
      return;
    }
    // If the line was matched, the database has just put that item back on the
    // list. Refresh so the rest of the app reflects it.
    if (line.matched_item_id) router.refresh();
  }

  async function settle() {
    setSettling(true);
    setError(null);
    const { error: updateError } = await supabase
      .from("shopping_trips")
      .update({ status: "settled" })
      .eq("id", trip.id);

    if (updateError) {
      setSettling(false);
      setError(updateError.message);
      return;
    }
    router.push("/balance");
    router.refresh();
  }

  /* ----------------------------------------------------------------------- */

  return (
    <div>
      <Link
        href="/tickets"
        className="stamp inline-flex items-center gap-1 pt-1 hover:text-ink"
      >
        ← Tickets
      </Link>

      {/* Everything unclaimed gets decided before the ticket can settle. */}
      {undecided.length > 0 ? (
        <div className="mt-4">
          <LineTriage
            lines={undecided}
            onAssign={assign}
            busyLineId={busyLineId}
          />
        </div>
      ) : null}

      {/* The ticket itself. */}
      <div className="ticket mt-4 rounded-sm px-5 py-7">
        <div className="text-center">
          <p className="display text-xl tracking-tight text-ink uppercase">
            {trip.store ?? "Supermarket"}
          </p>
          <p className="stamp mt-1.5">
            {dateFormat.format(new Date(trip.purchased_at))}
          </p>
          {shopper ? (
            <p className="mt-2 inline-flex items-center gap-1.5 text-[13px] text-slate">
              <span aria-hidden>{shopper.avatar_emoji}</span>
              Paid by {shopper.display_name}
            </p>
          ) : null}
        </div>

        <div className="my-5 border-t border-dashed border-hairline" />

        <div className="flex justify-between">
          <Stamp>Item</Stamp>
          <Stamp>Eur</Stamp>
        </div>

        <ul className="mt-2">
          {lines.map((line) => {
            const lineShares = sharesByLine.get(line.id) ?? [];
            const payers = lineShares.map((s) => s.user_id);
            const isOpen = openLine === line.id;
            const everyone =
              payers.length === members.length && members.length > 0;

            return (
              <li
                key={line.id}
                className="border-b border-dotted border-hairline/60 last:border-0"
              >
                <button
                  onClick={() => setOpenLine(isOpen ? null : line.id)}
                  aria-expanded={isOpen}
                  className="w-full py-2.5 text-left"
                >
                  <div className="flex items-end">
                    <div className="min-w-0">
                      <div className="truncate text-[15px] text-ink">
                        {line.name}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 text-[12px] text-slate">
                        {line.qty !== 1 ? (
                          <span className="tnum">
                            {String(line.qty).replace(".", ",")} ×
                          </span>
                        ) : null}
                        {line.needs_review ? (
                          <span className="stamp rounded-full bg-citron px-1.5 py-0.5 text-ink">
                            Undecided
                          </span>
                        ) : everyone ? (
                          <span>Split across the flat</span>
                        ) : payers.length > 0 ? (
                          <>
                            <PayerAvatars userIds={payers} />
                            <span className="truncate">
                              {payers.length === 1
                                ? memberById(payers[0])?.display_name
                                : `${payers.length} people`}
                            </span>
                          </>
                        ) : (
                          <span className="text-clay">Nobody assigned</span>
                        )}
                      </div>
                    </div>
                    <div className="leader" aria-hidden />
                    <div
                      className={cx(
                        "tnum shrink-0 text-[15px]",
                        line.total_cents < 0 && "text-moss",
                      )}
                    >
                      {formatCentsPlain(line.total_cents)}
                    </div>
                  </div>
                </button>

                {isOpen ? (
                  <div className="rise pb-3">
                    <Stamp className="mb-1.5 block">Who pays for this</Stamp>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        onClick={() =>
                          assign(line, members.map((m) => m.id))
                        }
                        aria-pressed={everyone}
                        className={cx(
                          "h-8 rounded-full px-3 text-[13px] font-medium transition-colors",
                          everyone
                            ? "bg-cobalt text-white"
                            : "bg-sunk text-slate hover:text-ink",
                        )}
                      >
                        Everyone
                      </button>
                      {members.map((member) => {
                        const only =
                          payers.length === 1 && payers[0] === member.id;
                        return (
                          <button
                            key={member.id}
                            onClick={() => assign(line, [member.id])}
                            aria-pressed={only}
                            className={cx(
                              "flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-colors",
                              only
                                ? "bg-cobalt text-white"
                                : "bg-sunk text-slate hover:text-ink",
                            )}
                          >
                            <span aria-hidden>{member.avatar_emoji}</span>
                            {member.display_name}
                          </button>
                        );
                      })}
                    </div>

                    {line.raw_text ? (
                      <p className="tnum mt-3 text-[12px] text-slate">
                        Printed as: {line.raw_text}
                      </p>
                    ) : null}

                    <button
                      onClick={() => removeLine(line)}
                      className="mt-3 text-[13px] font-medium text-clay hover:underline"
                    >
                      Remove this line
                      {line.matched_item_id
                        ? " (puts it back on the list)"
                        : ""}
                    </button>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>

        <div className="my-4 border-t border-dashed border-hairline" />

        <div className="flex items-end">
          <div className="display text-base">TOTAL</div>
          <div className="leader" aria-hidden />
          <div className="tnum text-lg font-medium">
            {formatCentsPlain(parsedTotal)}
          </div>
        </div>

        {printedTotal != null ? (
          <div className="mt-1 flex items-end text-[13px] text-slate">
            <div>Printed on the ticket</div>
            <div className="leader" aria-hidden />
            <div className="tnum">{formatCentsPlain(printedTotal)}</div>
          </div>
        ) : null}
      </div>

      {hasDrift ? (
        <div className="mt-4 rounded-2xl bg-citron px-4 py-3.5 text-ink">
          <p className="text-[15px] font-medium">
            The lines are {formatCents(Math.abs(drift))}{" "}
            {drift > 0 ? "over" : "under"} the printed total
          </p>
          <p className="mt-1 text-[14px] leading-relaxed text-ink/75">
            A line was probably misread or missed. Compare against the photo and
            fix or remove the odd one before you settle.
          </p>
        </div>
      ) : null}

      {error ? (
        <div className="mt-4">
          <ErrorNote>{error}</ErrorNote>
        </div>
      ) : null}

      {trip.status === "draft" ? (
        <>
          <Button
            onClick={settle}
            size="lg"
            className="mt-5 w-full"
            disabled={settling || undecided.length > 0}
          >
            {settling ? <Spinner /> : null}
            {settling
              ? "Settling"
              : undecided.length > 0
                ? `${undecided.length} line${undecided.length === 1 ? "" : "s"} still to decide`
                : "Looks right — add to the balance"}
          </Button>
          {undecided.length > 0 ? (
            <p className="mt-2 text-center text-[13px] leading-relaxed text-slate">
              Nothing goes on the balance until every line has an owner. It
              takes a few seconds and saves an awkward conversation later.
            </p>
          ) : null}
        </>
      ) : (
        <p className="mt-5 text-center text-[14px] text-slate">
          Settled. This ticket is already in the balance.
        </p>
      )}

      {trip.scanned_with ? (
        <p className="mt-4 text-center text-[12px] text-slate/70">
          Read by {trip.scanned_with}
        </p>
      ) : null}
    </div>
  );
}
