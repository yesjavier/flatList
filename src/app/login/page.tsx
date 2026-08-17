import { Suspense } from "react";
import { LoginForm } from "@/components/auth/LoginForm";
import { Stamp } from "@/components/ui";

/** A still life of the product, so the first screen shows the thing itself. */
function ListPreview() {
  const rows = [
    { name: "Leche entera", who: "🐙", pri: "pri-urgent", note: "Today" },
    { name: "Café molido", who: "🦊", pri: "pri-high", note: "Soon" },
    { name: "Pan de molde", who: "🐢", pri: "pri-normal", note: "Whenever" },
    { name: "Aceite de oliva", who: "🐙", pri: "pri-low", note: "If easy" },
  ];
  return (
    <div className="rounded-2xl bg-surface p-1.5 shadow-tile" aria-hidden>
      {rows.map((row) => (
        <div
          key={row.name}
          className={`${row.pri} flex items-center gap-3 rounded-lg px-3 py-2.5`}
        >
          <span className="text-lg">{row.who}</span>
          <span className="flex-1 truncate text-[15px]">{row.name}</span>
          <span className="stamp">{row.note}</span>
        </div>
      ))}
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-10">
      <div className="rise">
        <Stamp>Flat groceries</Stamp>
        <h1 className="display mt-3 text-[2.75rem] text-ink">
          One list.
          <br />
          <span className="text-cobalt">One ticket.</span>
          <br />
          Sorted.
        </h1>
        <p className="mt-4 max-w-[38ch] text-[15px] leading-relaxed text-slate">
          Everyone adds what they need. Whoever goes to the supermarket buys the
          lot, photographs the ticket, and the app works out who owes what.
        </p>
      </div>

      <div className="rise mt-8" style={{ animationDelay: "60ms" }}>
        <ListPreview />
      </div>

      {/* useSearchParams needs a boundary, or the whole page opts out of
          static rendering. */}
      <Suspense fallback={<div className="mt-8 h-[9.5rem]" />}>
        <LoginForm />
      </Suspense>
    </main>
  );
}
