"use client";

import { useState } from "react";
import { useFlat } from "@/components/FlatProvider";
import { formatCents } from "@/lib/money";
import type { ReceiptLine } from "@/lib/types";
import { Avatar, Button, Stamp, cx } from "@/components/ui";

/**
 * The undecided pile.
 *
 * Everything here is something nobody put on the list — the beer, the
 * chocolate, the bin bags. One line at a time, big targets, one tap for the
 * common answers. The whole point is that deciding is faster than ignoring,
 * because the alternative is a silent wrong charge nobody disputes.
 */
export function LineTriage({
  lines,
  onAssign,
  busyLineId,
}: {
  lines: ReceiptLine[];
  onAssign: (line: ReceiptLine, userIds: string[]) => void;
  busyLineId: string | null;
}) {
  const { members, me } = useFlat();
  const [multi, setMulti] = useState<string[] | null>(null);

  const line = lines[0];
  if (!line) return null;

  const others = members.filter((m) => m.id !== me.id);
  const remaining = lines.length;

  function toggleMulti(id: string) {
    setMulti((current) => {
      const list = current ?? [];
      return list.includes(id)
        ? list.filter((x) => x !== id)
        : [...list, id];
    });
  }

  return (
    <section className="rounded-2xl bg-surface p-4 shadow-tile">
      <div className="flex items-baseline justify-between gap-3">
        <Stamp>Nobody asked for this</Stamp>
        <span className="stamp">
          {remaining} left
        </span>
      </div>

      <div className="mt-3 flex items-baseline gap-3">
        <h2 className="display flex-1 text-[1.4rem] leading-tight text-ink">
          {line.name}
        </h2>
        <span className="tnum shrink-0 text-lg font-medium text-ink">
          {formatCents(line.total_cents)}
        </span>
      </div>
      {line.raw_text ? (
        <p className="tnum mt-1 text-[12px] text-slate">{line.raw_text}</p>
      ) : null}

      {multi === null ? (
        <>
          <p className="mt-3 text-[14px] text-slate">Who is this for?</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Button
              onClick={() => onAssign(line, [me.id])}
              disabled={busyLineId === line.id}
            >
              Mine
            </Button>
            <Button
              variant="secondary"
              onClick={() => onAssign(line, members.map((m) => m.id))}
              disabled={busyLineId === line.id}
            >
              Everyone
            </Button>
          </div>

          {others.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {others.map((member) => (
                <button
                  key={member.id}
                  onClick={() => onAssign(line, [member.id])}
                  disabled={busyLineId === line.id}
                  className="flex h-9 items-center gap-1.5 rounded-full bg-sunk px-3 text-[14px] font-medium text-slate transition-colors hover:text-ink disabled:opacity-50"
                >
                  <span aria-hidden>{member.avatar_emoji}</span>
                  {member.display_name}
                </button>
              ))}
              {members.length > 2 ? (
                <button
                  onClick={() => setMulti([])}
                  className="h-9 rounded-full px-3 text-[14px] font-medium text-cobalt hover:underline"
                >
                  Split between…
                </button>
              ) : null}
            </div>
          ) : null}
        </>
      ) : (
        <>
          <p className="mt-3 text-[14px] text-slate">
            Tap everyone this should be split between.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {members.map((member) => {
              const on = multi.includes(member.id);
              return (
                <button
                  key={member.id}
                  onClick={() => toggleMulti(member.id)}
                  aria-pressed={on}
                  className={cx(
                    "flex h-9 items-center gap-1.5 rounded-full px-3 text-[14px] font-medium transition-colors",
                    on ? "bg-cobalt text-white" : "bg-sunk text-slate",
                  )}
                >
                  <span aria-hidden>{member.avatar_emoji}</span>
                  {member.id === me.id ? "Me" : member.display_name}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex gap-2">
            <Button
              onClick={() => {
                onAssign(line, multi);
                setMulti(null);
              }}
              disabled={multi.length === 0 || busyLineId === line.id}
              className="flex-1"
            >
              {multi.length > 1
                ? `Split ${formatCents(Math.round(line.total_cents / multi.length))} each`
                : "Charge it"}
            </Button>
            <Button variant="ghost" onClick={() => setMulti(null)}>
              Back
            </Button>
          </div>
        </>
      )}

      {/* A glance at what is still coming, so the pile feels finite. */}
      {lines.length > 1 ? (
        <div className="mt-4 border-t border-hairline pt-3">
          <Stamp>Then</Stamp>
          <ul className="mt-1.5 space-y-1">
            {lines.slice(1, 4).map((next) => (
              <li
                key={next.id}
                className="flex items-baseline gap-2 text-[13px] text-slate"
              >
                <span className="flex-1 truncate">{next.name}</span>
                <span className="tnum shrink-0">
                  {formatCents(next.total_cents)}
                </span>
              </li>
            ))}
            {lines.length > 4 ? (
              <li className="text-[13px] text-slate">
                and {lines.length - 4} more
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

/** Small stack of avatars for a decided line. */
export function PayerAvatars({ userIds }: { userIds: string[] }) {
  const { memberById } = useFlat();
  return (
    <>
      {userIds.map((id) => {
        const person = memberById(id);
        return person ? (
          <Avatar
            key={id}
            emoji={person.avatar_emoji}
            name={person.display_name}
            size={15}
          />
        ) : null;
      })}
    </>
  );
}
