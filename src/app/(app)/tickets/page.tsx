import Link from "next/link";
import { getFlatContext } from "@/lib/flat";
import { createClient } from "@/lib/supabase/server";
import { formatCents } from "@/lib/money";
import { Button, EmptyState, LeaderRow, Stamp, Tile } from "@/components/ui";
import type { ShoppingTrip } from "@/lib/types";

const dateFormat = new Intl.DateTimeFormat("es-ES", {
  day: "numeric",
  month: "short",
});

export default async function TicketsPage() {
  const context = await getFlatContext();
  if (!context) return null;

  const supabase = await createClient();
  const { data } = await supabase
    .from("shopping_trips")
    .select("*")
    .eq("flat_id", context.flat.id)
    .order("purchased_at", { ascending: false })
    .limit(50);

  const trips = (data ?? []) as ShoppingTrip[];

  return (
    <div>
      <div className="flex items-end justify-between gap-3 pt-1">
        <div>
          <h1 className="display text-[2.25rem] text-ink">Tickets</h1>
          <Stamp className="mt-0.5 block">every shop, itemised</Stamp>
        </div>
        <Link href="/tickets/new">
          <Button size="sm">Scan a ticket</Button>
        </Link>
      </div>

      {trips.length === 0 ? (
        <EmptyState
          title="No tickets yet"
          action={
            <Link href="/tickets/new">
              <Button>Scan your first ticket</Button>
            </Link>
          }
        >
          After a shop, photograph the ticket. FlatList reads the lines, ticks
          off what was on the list, and splits the rest.
        </EmptyState>
      ) : (
        <div className="mt-5 space-y-2">
          {trips.map((trip) => {
            const shopper = context.members.find((m) => m.id === trip.shopper_id);
            const total = trip.receipt_total_cents ?? trip.parsed_total_cents;
            return (
              <Link key={trip.id} href={`/tickets/${trip.id}`} className="block">
                <Tile className="px-4 py-3 transition-colors hover:bg-sunk">
                  <LeaderRow
                    strong
                    label={trip.store ?? "Supermarket"}
                    sub={
                      <span className="flex items-center gap-1.5">
                        <span aria-hidden>{shopper?.avatar_emoji}</span>
                        {shopper?.display_name ?? "Someone"}
                        <span aria-hidden>·</span>
                        {dateFormat.format(new Date(trip.purchased_at))}
                        {trip.status === "draft" ? (
                          <span className="stamp rounded-full bg-citron px-1.5 py-0.5 text-ink">
                            Needs a check
                          </span>
                        ) : null}
                      </span>
                    }
                    value={formatCents(total)}
                  />
                </Tile>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
