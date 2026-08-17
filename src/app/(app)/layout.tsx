import Link from "next/link";
import { redirect } from "next/navigation";
import { getFlatContext } from "@/lib/flat";
import { createClient } from "@/lib/supabase/server";
import { FlatProvider } from "@/components/FlatProvider";
import { TabBar } from "@/components/TabBar";
import { ServiceWorkerSetup } from "@/components/ServiceWorkerSetup";
import { ActiveRunBanner } from "@/components/runs/ActiveRunBanner";
import { Avatar } from "@/components/ui";
import type { ShoppingRun } from "@/lib/types";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const context = await getFlatContext();

  // Signed in but not in a flat yet — they need to create or join one before
  // any of these screens mean anything.
  if (!context) redirect("/onboarding");

  const { flat, members, me } = context;

  const supabase = await createClient();
  const { data: run } = await supabase
    .from("shopping_runs")
    .select("*")
    .eq("flat_id", flat.id)
    .is("ended_at", null)
    .order("announced_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return (
    <FlatProvider flat={flat} members={members} me={me}>
      <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col">
        <header className="pt-safe sticky top-0 z-30 bg-chalk/90 px-5 pb-3 backdrop-blur-sm">
          <div className="flex items-center justify-between gap-3">
            <Link href="/settings" className="min-w-0 flex-1">
              <span className="stamp block">{flat.name}</span>
            </Link>
            <div className="flex items-center -space-x-2">
              {members.slice(0, 5).map((member) => (
                <span
                  key={member.id}
                  className="rounded-full ring-2 ring-chalk"
                >
                  <Avatar
                    emoji={member.avatar_emoji}
                    name={member.display_name}
                    size={26}
                  />
                </span>
              ))}
            </div>
            <Link
              href="/settings"
              aria-label="Settings"
              className="text-slate transition-colors hover:text-ink"
            >
              <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
                <circle
                  cx="12"
                  cy="12"
                  r="3"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                />
                <path
                  d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2 2 2 0 1 1-4 0 1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15a2 2 0 1 1 0-4 1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 4.1a2 2 0 1 1 4 0 1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9 2 2 0 1 1 0 4 1.7 1.7 0 0 0-1.5 1Z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
              </svg>
            </Link>
          </div>
        </header>

        {/* Bottom padding clears the fixed tab bar. */}
        <main className="flex-1 px-5 pb-28">
          <ActiveRunBanner initialRun={(run as ShoppingRun | null) ?? null} />
          {children}
        </main>

        <TabBar />
        <ServiceWorkerSetup />
      </div>
    </FlatProvider>
  );
}
