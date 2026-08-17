import { getFlatContext } from "@/lib/flat";
import { createClient } from "@/lib/supabase/server";
import { ShopScreen } from "@/components/shop/ShopScreen";
import type { Item, PriceObservation } from "@/lib/types";

export default async function ShopPage() {
  const context = await getFlatContext();
  if (!context) return null;

  const supabase = await createClient();

  const [{ data: items }, { data: prices }] = await Promise.all([
    supabase
      .from("items")
      .select("*")
      .eq("flat_id", context.flat.id)
      .eq("status", "pending"),
    // Newest first with a hard cap, rather than a date window: it bounds the
    // payload for a phone on supermarket wifi, and the estimator only looks at
    // the last few sightings of each product anyway.
    supabase
      .from("price_history")
      .select("*")
      .eq("flat_id", context.flat.id)
      .order("observed_at", { ascending: false })
      .limit(2000),
  ]);

  return (
    <ShopScreen
      items={(items ?? []) as Item[]}
      history={(prices ?? []) as PriceObservation[]}
    />
  );
}
