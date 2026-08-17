import { missingConfig, optionalConfig } from "@/lib/config";
import { Stamp } from "@/components/ui";

export const dynamic = "force-dynamic";

export default function SetupPage() {
  const required = missingConfig();
  const optional = optionalConfig();

  return (
    <main className="mx-auto w-full max-w-md px-5 py-12">
      <Stamp>FlatList</Stamp>
      <h1 className="display mt-3 text-[2.25rem] leading-none text-ink">
        Nearly there
      </h1>
      <p className="mt-3 text-[15px] leading-relaxed text-slate">
        {required.length > 0
          ? "The app can't reach Supabase yet, so signing in won't work. Fill these into .env.local and restart the dev server."
          : "Configuration looks right. If you're seeing this page, restart the dev server to pick it up."}
      </p>

      {required.length > 0 ? (
        <section className="mt-6 space-y-2">
          {required.map((problem) => (
            <div key={problem.key} className="rounded-2xl bg-surface p-4 shadow-tile">
              <code className="tnum text-[13px] font-medium text-cobalt">
                {problem.key}
              </code>
              <p className="mt-1.5 text-[15px] text-ink">{problem.what}</p>
              <p className="mt-0.5 text-[13px] text-slate">{problem.where}</p>
            </div>
          ))}
        </section>
      ) : null}

      <section className="mt-7">
        <Stamp>Steps</Stamp>
        <ol className="mt-2 space-y-2.5 text-[15px] leading-relaxed text-ink">
          <li>
            <span className="text-slate">1.</span> Create a free project at{" "}
            <span className="font-medium">supabase.com</span>.
          </li>
          <li>
            <span className="text-slate">2.</span> Paste both files in{" "}
            <code className="tnum text-[13px]">supabase/migrations/</code> into
            the SQL editor and run them, oldest first.
          </li>
          <li>
            <span className="text-slate">3.</span> Copy the project URL and anon
            key into <code className="tnum text-[13px]">.env.local</code>.
          </li>
          <li>
            <span className="text-slate">4.</span> Under Authentication → URL
            Configuration, add{" "}
            <code className="tnum text-[13px]">
              http://localhost:3000/auth/callback
            </code>{" "}
            as a redirect URL.
          </li>
          <li>
            <span className="text-slate">5.</span> Restart{" "}
            <code className="tnum text-[13px]">npm run dev</code>. Environment
            variables are only read at boot.
          </li>
        </ol>
      </section>

      {optional.length > 0 ? (
        <section className="mt-7">
          <Stamp>Optional — the app runs without these</Stamp>
          <div className="mt-2 space-y-2">
            {optional.map((problem) => (
              <div
                key={problem.key}
                className="rounded-2xl bg-surface p-4 shadow-tile"
              >
                <code className="tnum text-[13px] font-medium text-slate">
                  {problem.key}
                </code>
                <p className="mt-1.5 text-[15px] text-ink">{problem.what}</p>
                <p className="mt-0.5 text-[13px] break-words text-slate">
                  {problem.where}
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}
