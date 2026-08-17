"use client";

import { useActionState, useState } from "react";
import { createFlat, joinFlat, type OnboardingState } from "./actions";
import { Button, ErrorNote, Input, Spinner, Stamp } from "@/components/ui";

const EMPTY: OnboardingState = { error: null };

export default function OnboardingPage() {
  const [mode, setMode] = useState<"create" | "join">("create");
  const [createState, createAction, creating] = useActionState(
    createFlat,
    EMPTY,
  );
  const [joinState, joinAction, joining] = useActionState(joinFlat, EMPTY);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-10">
      <Stamp>Getting set up</Stamp>
      <h1 className="display mt-3 text-[2.5rem] text-ink">
        {mode === "create" ? "Start a flat" : "Join your flat"}
      </h1>
      <p className="mt-3 max-w-[40ch] text-[15px] leading-relaxed text-slate">
        {mode === "create"
          ? "You'll get a six-character code to pass to your flatmates. They enter it and you're all on the same list."
          : "Ask whoever set up the flat for the six-character code and type it in below."}
      </p>

      <div
        role="tablist"
        aria-label="Create or join"
        className="mt-7 flex gap-1 rounded-[12px] bg-sunk p-1"
      >
        {(["create", "join"] as const).map((option) => (
          <button
            key={option}
            role="tab"
            aria-selected={mode === option}
            onClick={() => setMode(option)}
            className={`h-10 flex-1 rounded-[9px] text-[14px] font-medium transition-colors ${
              mode === option
                ? "bg-surface text-ink shadow-tile"
                : "text-slate hover:text-ink"
            }`}
          >
            {option === "create" ? "Start a flat" : "I have a code"}
          </button>
        ))}
      </div>

      {mode === "create" ? (
        <form action={createAction} className="mt-6 flex flex-col gap-3">
          <Input
            name="name"
            required
            maxLength={60}
            placeholder="Calle Mallorca 42"
            aria-label="Flat name"
            autoFocus
          />
          <Button type="submit" size="lg" disabled={creating}>
            {creating ? <Spinner /> : null}
            {creating ? "Creating" : "Create the flat"}
          </Button>
          {createState.error ? (
            <ErrorNote>{createState.error}</ErrorNote>
          ) : null}
        </form>
      ) : (
        <form action={joinAction} className="mt-6 flex flex-col gap-3">
          <Input
            name="code"
            required
            maxLength={6}
            placeholder="QK4M7P"
            aria-label="Invite code"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            className="tnum text-center text-lg tracking-[0.4em] uppercase"
            autoFocus
          />
          <Button type="submit" size="lg" disabled={joining}>
            {joining ? <Spinner /> : null}
            {joining ? "Joining" : "Join the flat"}
          </Button>
          {joinState.error ? <ErrorNote>{joinState.error}</ErrorNote> : null}
        </form>
      )}
    </main>
  );
}
