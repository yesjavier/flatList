"use client";

import { useState } from "react";
import { formatCents, formatCentsPlain } from "@/lib/money";
import type { Profile } from "@/lib/types";
import { Avatar, Button, Spinner, Stamp, cx } from "@/components/ui";

/**
 * One person's settle-up.
 *
 * Recording a payment and actually making it are separate acts, so the card
 * keeps them separate: open it, get what you need to send the Bizum, then
 * confirm once it has gone. Marking it paid before sending is how ledgers end
 * up lying.
 *
 * There is no dependable Bizum deep link — it lives inside each bank's own
 * app, and no shared URL scheme is published — so the useful thing is to hand
 * over the number and the amount without any retyping.
 */
export function SettleCard({
  other,
  amountCents,
  owing,
  busy,
  onConfirm,
}: {
  other: Profile | undefined;
  amountCents: number;
  /** true when you are the one paying. */
  owing: boolean;
  busy: boolean;
  onConfirm: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<"amount" | "phone" | null>(null);

  async function copy(value: string, which: "amount" | "phone") {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(which);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      // Some in-app browsers block the clipboard. The value is on screen, so
      // there is nothing to recover.
    }
  }

  return (
    <div className="rounded-2xl bg-surface px-4 py-3.5 shadow-tile">
      <div className="flex items-center gap-3">
        <Avatar
          emoji={other?.avatar_emoji ?? "🙂"}
          name={other?.display_name ?? "Flatmate"}
          size={38}
        />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] text-ink">
            {owing ? "Pay" : "Collect from"}{" "}
            <strong className="font-medium">
              {other?.display_name ?? "flatmate"}
            </strong>
          </p>
          <p
            className={cx(
              "tnum text-[19px] font-medium",
              owing ? "text-clay" : "text-moss",
            )}
          >
            {formatCents(amountCents)}
          </p>
        </div>
        <Button
          size="sm"
          variant={owing ? "primary" : "secondary"}
          onClick={() => (owing ? setOpen((o) => !o) : onConfirm())}
          disabled={busy}
        >
          {busy ? <Spinner /> : null}
          {owing ? (open ? "Close" : "Pay") : "Received"}
        </Button>
      </div>

      {open && owing ? (
        <div className="rise mt-3 border-t border-hairline pt-3">
          <Stamp>Send by Bizum</Stamp>

          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              onClick={() => copy(formatCentsPlain(amountCents), "amount")}
              className="rounded-[10px] bg-sunk px-3 py-2.5 text-left"
            >
              <span className="stamp block">Amount</span>
              <span className="tnum mt-0.5 block text-[17px] text-ink">
                {copied === "amount" ? "Copied" : formatCentsPlain(amountCents)}
              </span>
            </button>

            <button
              onClick={() => other?.phone && copy(other.phone, "phone")}
              disabled={!other?.phone}
              className="rounded-[10px] bg-sunk px-3 py-2.5 text-left disabled:opacity-60"
            >
              <span className="stamp block">
                {other?.display_name ?? "Their"} number
              </span>
              <span className="tnum mt-0.5 block truncate text-[17px] text-ink">
                {!other?.phone
                  ? "Not set"
                  : copied === "phone"
                    ? "Copied"
                    : other.phone}
              </span>
            </button>
          </div>

          {!other?.phone ? (
            <p className="mt-2 text-[13px] leading-relaxed text-slate">
              {other?.display_name ?? "They"} hasn&apos;t added a phone number.
              They can add one in settings and it will show up here.
            </p>
          ) : null}

          <Button
            onClick={onConfirm}
            disabled={busy}
            className="mt-3 w-full"
            variant="secondary"
          >
            {busy ? <Spinner /> : null}
            I&apos;ve sent it
          </Button>
        </div>
      ) : null}
    </div>
  );
}
