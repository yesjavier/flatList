"use client";

import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  // createBrowserClient throws on a missing or malformed URL, which would take
  // down /preview — a page that deliberately runs without a backend. Falling
  // back keeps it constructible; requests simply fail, which is correct.
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || "https://unconfigured.invalid",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "unconfigured",
  );
}
