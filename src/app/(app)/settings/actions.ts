"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { DietGoal } from "@/lib/types";

export type SettingsState = { error: string | null; saved: boolean };

const GOALS: DietGoal[] = [
  "none",
  "balanced",
  "high_protein",
  "low_carb",
  "low_fat",
];

/** "gluten, marisco , " -> ["gluten", "marisco"] */
function parseList(value: FormDataEntryValue | null): string[] {
  return String(value ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .slice(0, 20);
}

export async function saveProfile(
  _prev: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  const displayName = String(formData.get("display_name") ?? "").trim();
  if (displayName.length < 1) {
    return { error: "What should your flatmates call you?", saved: false };
  }

  const goalInput = String(formData.get("diet_goal") ?? "none") as DietGoal;
  const dietGoal = GOALS.includes(goalInput) ? goalInput : "none";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Kept as typed apart from spacing — people write their number with the
  // grouping they recognise, and it only ever has to be readable and copyable.
  const phone = String(formData.get("phone") ?? "").replace(/\s+/g, " ").trim();

  const { error } = await supabase
    .from("profiles")
    .update({
      display_name: displayName.slice(0, 40),
      avatar_emoji: String(formData.get("avatar_emoji") ?? "🙂").trim() || "🙂",
      phone: phone === "" ? null : phone.slice(0, 30),
      diet_goal: dietGoal,
      allergies: parseList(formData.get("allergies")),
      excludes: parseList(formData.get("excludes")),
    })
    .eq("id", user.id);

  if (error) return { error: error.message, saved: false };

  revalidatePath("/", "layout");
  return { error: null, saved: true };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
