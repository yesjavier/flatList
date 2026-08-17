import { getFlatContext } from "@/lib/flat";
import { createClient } from "@/lib/supabase/server";
import { ListScreen } from "@/components/list/ListScreen";
import type { Item, Staple } from "@/lib/types";

export default async function ListPage() {
  const context = await getFlatContext();
  if (!context) return null;

  const supabase = await createClient();

  const [{ data: items }, { data: staples }] = await Promise.all([
    supabase
      .from("items")
      .select("*")
      .eq("flat_id", context.flat.id)
      .eq("status", "pending")
      .order("created_at", { ascending: false }),
    supabase.rpc("flat_staples", { f: context.flat.id }),
  ]);

  return (
    <ListScreen
      initialItems={(items ?? []) as Item[]}
      staples={(staples ?? []) as Staple[]}
    />
  );
}
