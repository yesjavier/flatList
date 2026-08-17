import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getFlatContext } from "@/lib/flat";
import { readReceipt, type PendingItem } from "@/lib/read-receipt";
import { normalize } from "@/lib/normalize";

// Reading a ticket takes a while, and a poor photo takes longer because it
// gets a second pass on the careful model.
export const maxDuration = 120;

const ACCEPTED = ["image/jpeg", "image/png", "image/webp"] as const;
type Accepted = (typeof ACCEPTED)[number];

const MAX_BYTES = 8 * 1024 * 1024;

export async function POST(request: NextRequest) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json(
      { error: "Receipt scanning is not configured. Add ANTHROPIC_API_KEY." },
      { status: 501 },
    );
  }

  const context = await getFlatContext();
  if (!context) {
    return NextResponse.json({ error: "Join a flat first." }, { status: 403 });
  }
  const { flat, me } = context;

  const form = await request.formData();
  const file = form.get("image");
  const store = String(form.get("store") ?? "").trim() || null;

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No photo was sent." }, { status: 400 });
  }
  if (!ACCEPTED.includes(file.type as Accepted)) {
    return NextResponse.json(
      { error: "Send the ticket as a JPEG, PNG or WebP." },
      { status: 400 },
    );
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "That photo is too large. Try again from the camera." },
      { status: 413 },
    );
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const supabase = await createClient();

  // The list as it stands, so Claude can match lines to actual requests.
  const { data: itemRows } = await supabase
    .from("items")
    .select("id, name, qty, unit, requested_by")
    .eq("flat_id", flat.id)
    .eq("status", "pending");

  const pending: PendingItem[] = (itemRows ?? []).map((i) => ({
    id: i.id as string,
    name: i.name as string,
    qty: Number(i.qty),
    unit: i.unit as string,
    requestedBy: i.requested_by as string,
  }));

  let result;
  try {
    result = await readReceipt(
      bytes.toString("base64"),
      file.type as Accepted,
      pending,
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not read that ticket.";
    return NextResponse.json({ error: message }, { status: 502 });
  }

  const { receipt, model, escalated } = result;

  /* ----- persist the trip ------------------------------------------------ */

  const { data: trip, error: tripError } = await supabase
    .from("shopping_trips")
    .insert({
      flat_id: flat.id,
      shopper_id: me.id,
      store: store ?? receipt.store,
      purchased_at: receipt.purchased_at
        ? new Date(`${receipt.purchased_at}T12:00:00`).toISOString()
        : new Date().toISOString(),
      receipt_total_cents: receipt.total_cents,
      scanned_with: model,
      status: "draft",
    })
    .select()
    .single();

  if (tripError || !trip) {
    return NextResponse.json(
      { error: tripError?.message ?? "Could not save the trip." },
      { status: 500 },
    );
  }

  // Keep the photo so a disputed line can be checked against the paper.
  const extension = file.type.split("/")[1];
  const path = `${flat.id}/${trip.id}.${extension}`;
  const { error: uploadError } = await supabase.storage
    .from("receipts")
    .upload(path, bytes, { contentType: file.type, upsert: true });

  if (!uploadError) {
    await supabase
      .from("shopping_trips")
      .update({ receipt_path: path })
      .eq("id", trip.id);
  }

  /* ----- lines, and who each one is for ---------------------------------- */

  const itemById = new Map(pending.map((i) => [i.id, i]));
  const claimed = new Set<string>();

  const lineRows = receipt.lines.map((line, index) => {
    // Guard against the model reusing an id or inventing one.
    const matched =
      line.matched_item_id && itemById.has(line.matched_item_id) && !claimed.has(line.matched_item_id)
        ? line.matched_item_id
        : null;
    if (matched) claimed.add(matched);

    return {
      flat_id: flat.id,
      trip_id: trip.id as string,
      line_no: index,
      raw_text: line.raw_text,
      name: line.name,
      normalized_name: normalize(line.name),
      qty: line.qty,
      unit_price_cents: line.unit_price_cents,
      total_cents: Math.round(line.total_cents),
      matched_item_id: matched,
      match_confidence: matched ? line.match_confidence : null,
      category: line.category,
      is_shared: false,
      // Nobody asked for this, so the app does not get to guess who pays.
      // Splitting it silently is how flatmates end up quietly buying each
      // other's wine. It goes to the review pass instead.
      needs_review: matched === null,
    };
  });

  const { data: insertedLines, error: linesError } = await supabase
    .from("receipt_lines")
    .insert(lineRows)
    .select(
      "id, total_cents, matched_item_id, is_shared, needs_review, normalized_name, name, unit_price_cents, qty",
    );

  if (linesError) {
    return NextResponse.json({ error: linesError.message }, { status: 500 });
  }

  // Only matched lines get charged now. Everything else waits for a human to
  // say who it belongs to, so no share exists until someone decides.
  const shares = (insertedLines ?? [])
    .filter((line) => line.matched_item_id)
    .map((line) => ({
      flat_id: flat.id,
      line_id: line.id as string,
      user_id:
        itemById.get(line.matched_item_id as string)?.requestedBy ?? me.id,
      amount_cents: line.total_cents as number,
    }));

  if (shares.length > 0) {
    await supabase.from("line_shares").insert(shares);
  }

  /* ----- remember what things cost --------------------------------------- */

  const observations = (insertedLines ?? [])
    .filter((l) => (l.total_cents as number) > 0)
    .map((l) => {
      const qty = Number(l.qty) || 1;
      return {
        flat_id: flat.id,
        normalized_name: l.normalized_name as string,
        display_name: l.name as string,
        store: store ?? receipt.store,
        unit_price_cents:
          (l.unit_price_cents as number | null) ??
          Math.round((l.total_cents as number) / qty),
        unit: "ud",
        trip_id: trip.id as string,
      };
    });

  if (observations.length > 0) {
    await supabase.from("price_history").insert(observations);
  }

  // Matched items come off the list via the `receipt_lines_sync_item` trigger,
  // which also puts them back if a line is later removed or re-pointed.

  return NextResponse.json({
    tripId: trip.id,
    lineCount: lineRows.length,
    matchedCount: claimed.size,
    needsReviewCount: lineRows.filter((l) => l.needs_review).length,
    legibility: receipt.legibility,
    notes: receipt.notes,
    escalated,
    model,
  });
}
