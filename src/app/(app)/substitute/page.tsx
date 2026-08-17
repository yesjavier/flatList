import { getFlatContext } from "@/lib/flat";
import { createClient } from "@/lib/supabase/server";
import { SubstituteScreen } from "@/components/shop/SubstituteScreen";

export default async function SubstitutePage({
  searchParams,
}: {
  searchParams: Promise<{ item?: string }>;
}) {
  const context = await getFlatContext();
  if (!context) return null;

  const { item } = await searchParams;

  const supabase = await createClient();
  const { data } = await supabase
    .from("items")
    .select("id, name")
    .eq("flat_id", context.flat.id)
    .eq("status", "pending")
    .limit(30);

  return (
    <SubstituteScreen
      initialItem={item ?? ""}
      listNames={((data ?? []) as Array<{ name: string }>).map((i) => i.name)}
    />
  );
}
