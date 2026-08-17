"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { enablePush, getPushState, type PushState } from "@/lib/push";
import { STORES } from "@/lib/types";
import { Button, ErrorNote, Select, Spinner, cx } from "@/components/ui";

/**
 * "I'm heading to Mercadona."
 *
 * Notification permission is requested here rather than on first load: asked
 * in context, with the reason on screen, people say yes — asked cold, they say
 * no once and there is no way back. The run is announced either way; push just
 * makes it land.
 */
export function AnnounceRun({ className }: { className?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [store, setStore] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pushState, setPushState] = useState<PushState | null>(null);

  async function expand() {
    setOpen(true);
    setPushState(await getPushState());
  }

  async function announce() {
    setBusy(true);
    setError(null);

    // Best effort — a flat where nobody granted notifications still gets the
    // in-app banner, so this never blocks the run.
    if (pushState !== "subscribed") {
      try {
        setPushState(await enablePush());
      } catch {
        /* carry on without push */
      }
    }

    const response = await fetch("/api/runs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ store: store || undefined }),
    });

    setBusy(false);
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      setError(payload.error ?? "Could not tell everyone. Try again.");
      return;
    }

    setOpen(false);
    router.refresh();
  }

  if (!open) {
    return (
      <button
        onClick={expand}
        className={cx(
          "flex w-full items-center gap-3 rounded-2xl bg-surface px-4 py-3 text-left shadow-tile transition-colors hover:bg-sunk",
          className,
        )}
      >
        <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-cobalt" aria-hidden>
          <path
            d="M4 7h15l-1.3 9.2a2 2 0 0 1-2 1.8H7.3a2 2 0 0 1-2-1.8L4 7Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M9 7V5.5a3 3 0 0 1 6 0V7"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
          />
        </svg>
        <span className="flex-1">
          <span className="block text-[15px] font-medium text-ink">
            Heading to the shop?
          </span>
          <span className="block text-[13px] text-slate">
            Give everyone 15 minutes to add what they need
          </span>
        </span>
      </button>
    );
  }

  return (
    <div className={cx("rise rounded-2xl bg-surface p-4 shadow-tile", className)}>
      <p className="text-[15px] font-medium text-ink">Tell the flat</p>
      <p className="mt-1 text-[13px] leading-relaxed text-slate">
        They get a notification and 15 minutes to add anything urgent before
        you&apos;re in the aisles.
      </p>

      <div className="mt-3">
        <Select value={store} onChange={(e) => setStore(e.target.value)}>
          <option value="">Wherever</option>
          {STORES.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </Select>
      </div>

      {pushState === "needs-install" ? (
        <p className="mt-3 text-[13px] leading-relaxed text-slate">
          To get notifications on iPhone, add FlatList to your home screen
          first — Share, then Add to Home Screen. The banner works either way.
        </p>
      ) : pushState === "denied" ? (
        <p className="mt-3 text-[13px] leading-relaxed text-slate">
          Notifications are blocked for this site, so flatmates will only see
          the banner when they next open the app. You can re-enable them in
          your browser settings.
        </p>
      ) : null}

      <div className="mt-3 flex gap-2">
        <Button onClick={announce} disabled={busy} className="flex-1">
          {busy ? <Spinner /> : null}
          {busy ? "Telling everyone" : "I'm going now"}
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>
          Cancel
        </Button>
      </div>

      {error ? (
        <div className="mt-3">
          <ErrorNote>{error}</ErrorNote>
        </div>
      ) : null}
    </div>
  );
}
