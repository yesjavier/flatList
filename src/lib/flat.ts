import { cookies } from "next/headers";
import { createClient } from "./supabase/server";
import type { Flat, Profile } from "./types";

export const ACTIVE_FLAT_COOKIE = "flatlist.flat";

export type FlatContext = {
  flat: Flat;
  members: Profile[];
  me: Profile;
  /** Every flat this person belongs to, for the switcher in settings. */
  allFlats: Flat[];
};

/**
 * Resolves which flat the current request is about.
 *
 * Most people are in exactly one flat, so the cookie is a convenience rather
 * than a requirement — if it is missing or points somewhere they have left,
 * fall back to their oldest membership instead of erroring.
 */
export async function getFlatContext(): Promise<FlatContext | null> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: memberships } = await supabase
    .from("flat_members")
    .select("flat_id, joined_at, flats(*)")
    .order("joined_at", { ascending: true });

  const flats = (memberships ?? [])
    .map((m) => (m as unknown as { flats: Flat }).flats)
    .filter(Boolean);

  if (flats.length === 0) return null;

  const cookieStore = await cookies();
  const preferred = cookieStore.get(ACTIVE_FLAT_COOKIE)?.value;
  const flat = flats.find((f) => f.id === preferred) ?? flats[0];

  const { data: memberRows } = await supabase
    .from("flat_members")
    .select("user_id, profiles(*)")
    .eq("flat_id", flat.id);

  const members = (memberRows ?? [])
    .map((m) => (m as unknown as { profiles: Profile }).profiles)
    .filter(Boolean)
    .sort((a, b) => a.display_name.localeCompare(b.display_name, "es"));

  const me = members.find((m) => m.id === user.id);
  if (!me) return null;

  return { flat, members, me, allFlats: flats };
}
