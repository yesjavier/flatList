import { getFlatContext } from "@/lib/flat";
import { createClient } from "@/lib/supabase/server";
import { BalanceScreen } from "@/components/balance/BalanceScreen";
import type { Balance } from "@/lib/balances";
import type { Payment } from "@/lib/types";

/** How many recent shops the effort ledger looks back over. */
const LOOKBACK = 10;

export default async function BalancePage() {
  const context = await getFlatContext();
  if (!context) return null;

  const supabase = await createClient();

  const [{ data: balanceRows }, { data: paymentRows }, { data: shopRows }] =
    await Promise.all([
      supabase.rpc("flat_balances", { f: context.flat.id }),
      supabase
        .from("payments")
        .select("*")
        .eq("flat_id", context.flat.id)
        .order("created_at", { ascending: false })
        .limit(30),
      supabase.rpc("flat_shop_counts", {
        f: context.flat.id,
        lookback: LOOKBACK,
      }),
    ]);

  const balances: Balance[] = (
    (balanceRows ?? []) as Array<{ user_id: string; net_cents: number }>
  ).map((row) => ({ userId: row.user_id, netCents: Number(row.net_cents) }));

  const shopCounts = new Map(
    ((shopRows ?? []) as Array<{ user_id: string; trips: number }>).map((r) => [
      r.user_id,
      Number(r.trips),
    ]),
  );

  return (
    <BalanceScreen
      balances={balances}
      payments={(paymentRows ?? []) as Payment[]}
      shopCounts={Object.fromEntries(shopCounts)}
      lookback={LOOKBACK}
    />
  );
}
