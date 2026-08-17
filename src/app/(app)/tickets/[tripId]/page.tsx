import { notFound } from "next/navigation";
import { getFlatContext } from "@/lib/flat";
import { createClient } from "@/lib/supabase/server";
import { TicketReview } from "@/components/tickets/TicketReview";
import type { LineShare, ReceiptLine, ShoppingTrip } from "@/lib/types";

export default async function TicketPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = await params;

  const context = await getFlatContext();
  if (!context) return null;

  const supabase = await createClient();

  const { data: trip } = await supabase
    .from("shopping_trips")
    .select("*")
    .eq("id", tripId)
    .single();

  if (!trip) notFound();

  const [{ data: lines }, { data: shares }] = await Promise.all([
    supabase
      .from("receipt_lines")
      .select("*")
      .eq("trip_id", tripId)
      .order("line_no", { ascending: true }),
    supabase.from("line_shares").select("*").eq("flat_id", context.flat.id),
  ]);

  const lineIds = new Set((lines ?? []).map((l) => l.id as string));

  return (
    <TicketReview
      trip={trip as ShoppingTrip}
      lines={(lines ?? []) as ReceiptLine[]}
      shares={((shares ?? []) as LineShare[]).filter((s) =>
        lineIds.has(s.line_id),
      )}
    />
  );
}
