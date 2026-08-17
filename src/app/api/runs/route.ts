import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getFlatContext } from "@/lib/flat";
import { sendPush, type PushTarget } from "@/lib/send-push";

/** How long flatmates get to shout before the banner stops inviting additions. */
const WINDOW_MINUTES = 15;

export async function POST(request: NextRequest) {
  const context = await getFlatContext();
  if (!context) {
    return NextResponse.json({ error: "Join a flat first." }, { status: 403 });
  }
  const { flat, me } = context;

  const { store, note } = (await request.json().catch(() => ({}))) as {
    store?: string;
    note?: string;
  };

  const supabase = await createClient();

  // One run at a time. Announcing again closes the previous one rather than
  // leaving two banners fighting over the same trip.
  await supabase
    .from("shopping_runs")
    .update({ ended_at: new Date().toISOString() })
    .eq("flat_id", flat.id)
    .is("ended_at", null);

  const closesAt = new Date(Date.now() + WINDOW_MINUTES * 60_000);

  const { data: run, error } = await supabase
    .from("shopping_runs")
    .insert({
      flat_id: flat.id,
      shopper_id: me.id,
      store: store?.trim() || null,
      note: note?.trim() || null,
      closes_at: closesAt.toISOString(),
    })
    .select()
    .single();

  if (error || !run) {
    return NextResponse.json(
      { error: error?.message ?? "Could not announce the run." },
      { status: 500 },
    );
  }

  /* ----- tell everyone ---------------------------------------------------- */

  const { data: targets } = await supabase.rpc("flat_push_targets", {
    f: flat.id,
  });

  const where = run.store ? ` to ${run.store}` : " to the shop";
  const { data: urgent } = await supabase
    .from("items")
    .select("id", { count: "exact", head: false })
    .eq("flat_id", flat.id)
    .eq("status", "pending")
    .in("priority", ["urgent", "high"]);

  const urgentCount = urgent?.length ?? 0;

  const result = await sendPush((targets ?? []) as PushTarget[], {
    title: `${me.display_name} is heading${where}`,
    body: run.note
      ? run.note
      : urgentCount > 0
        ? `${urgentCount} important ${urgentCount === 1 ? "thing is" : "things are"} on the list. Anything else? You have ${WINDOW_MINUTES} minutes.`
        : `Add anything you need in the next ${WINDOW_MINUTES} minutes.`,
    url: "/list?add=1",
    tag: `run:${flat.id}`,
    renotify: true,
    actions: [{ action: "add", title: "Add something" }],
  });

  // Devices that no longer exist get dropped so the next broadcast is quieter.
  if (result.dead.length > 0) {
    await Promise.all(
      result.dead.map((endpoint) =>
        supabase.rpc("prune_push_endpoint", { e: endpoint }),
      ),
    );
  }

  return NextResponse.json({ run, notified: result.sent });
}

/** Ends the active run — "I'm back" or "changed my mind". */
export async function DELETE() {
  const context = await getFlatContext();
  if (!context) {
    return NextResponse.json({ error: "Join a flat first." }, { status: 403 });
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("shopping_runs")
    .update({ ended_at: new Date().toISOString() })
    .eq("flat_id", context.flat.id)
    .is("ended_at", null);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
