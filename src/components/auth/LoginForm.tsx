"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button, ErrorNote, Input, Spinner } from "@/components/ui";

export function LoginForm() {
  const params = useSearchParams();
  const next = params.get("next") ?? "/list";

  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatus("sending");

    const supabase = createClient();
    const origin = process.env.NEXT_PUBLIC_SITE_URL ?? window.location.origin;

    const { error: otpError } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });

    if (otpError) {
      setStatus("idle");
      setError(otpError.message);
      return;
    }
    setStatus("sent");
  }

  if (status === "sent") {
    return (
      <div
        className="rise mt-8 rounded-2xl border border-cobalt/30 bg-cobalt-tint px-4 py-5"
        role="status"
      >
        <p className="display text-lg text-cobalt-deep">Check your email</p>
        <p className="mt-1.5 text-[15px] leading-relaxed text-cobalt-deep/80">
          We sent a sign-in link to <strong>{email}</strong>. Open it on the
          phone you want to use FlatList on.
        </p>
        <button
          onClick={() => setStatus("idle")}
          className="mt-3 text-[14px] font-medium text-cobalt underline underline-offset-4"
        >
          Use a different address
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={sendLink}
      className="rise mt-8 flex flex-col gap-3"
      style={{ animationDelay: "120ms" }}
    >
      <Input
        type="email"
        name="email"
        required
        autoComplete="email"
        inputMode="email"
        placeholder="you@email.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        aria-label="Email address"
      />
      <Button type="submit" size="lg" disabled={status === "sending"}>
        {status === "sending" ? <Spinner /> : null}
        {status === "sending" ? "Sending" : "Send me a sign-in link"}
      </Button>
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      <p className="text-center text-[13px] text-slate">
        No password. We email you a link that signs you straight in.
      </p>
    </form>
  );
}
