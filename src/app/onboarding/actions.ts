"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ACTIVE_FLAT_COOKIE } from "@/lib/flat";
import type { Flat } from "@/lib/types";

export type OnboardingState = { error: string | null };

async function setActiveFlat(flatId: string) {
  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_FLAT_COOKIE, flatId, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
}

export async function createFlat(
  _prev: OnboardingState,
  formData: FormData,
): Promise<OnboardingState> {
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2) {
    return { error: "Give the flat a name — even just the street will do." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("create_flat", { flat_name: name })
    .single<Flat>();

  if (error || !data) {
    return { error: error?.message ?? "Could not create the flat. Try again." };
  }

  await setActiveFlat(data.id);
  redirect("/list");
}

export async function joinFlat(
  _prev: OnboardingState,
  formData: FormData,
): Promise<OnboardingState> {
  const code = String(formData.get("code") ?? "")
    .trim()
    .toUpperCase();

  if (code.length !== 6) {
    return { error: "Invite codes are six characters, like QK4M7P." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("join_flat_by_code", { code })
    .single<Flat>();

  if (error || !data) {
    return {
      error:
        error?.message ?? "That code does not match any flat. Check it and retry.",
    };
  }

  await setActiveFlat(data.id);
  redirect("/list");
}

export async function updateProfile(
  _prev: OnboardingState,
  formData: FormData,
): Promise<OnboardingState> {
  const displayName = String(formData.get("display_name") ?? "").trim();
  const emoji = String(formData.get("avatar_emoji") ?? "🙂").trim();

  if (displayName.length < 1) {
    return { error: "What should your flatmates call you?" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { error } = await supabase
    .from("profiles")
    .update({ display_name: displayName, avatar_emoji: emoji || "🙂" })
    .eq("id", user.id);

  if (error) return { error: error.message };
  return { error: null };
}
