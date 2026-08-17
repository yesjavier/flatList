"use client";

import { useActionState, useEffect, useState } from "react";
import { useFlat } from "@/components/FlatProvider";
import {
  disablePush,
  enablePush,
  getPushState,
  type PushState,
} from "@/lib/push";
import { saveProfile, signOut, type SettingsState } from "@/app/(app)/settings/actions";
import { DIET_GOAL_LABEL, type DietGoal } from "@/lib/types";
import {
  Avatar,
  Button,
  ErrorNote,
  Field,
  Input,
  Select,
  Spinner,
  Stamp,
  Tile,
} from "@/components/ui";

const EMPTY: SettingsState = { error: null, saved: false };
const GOALS = Object.keys(DIET_GOAL_LABEL) as DietGoal[];

export function SettingsScreen() {
  const { flat, members, me } = useFlat();
  const [state, action, saving] = useActionState(saveProfile, EMPTY);
  const [copied, setCopied] = useState(false);
  const [push, setPush] = useState<PushState | null>(null);
  const [pushBusy, setPushBusy] = useState(false);

  useEffect(() => {
    getPushState().then(setPush);
  }, []);

  async function togglePush() {
    setPushBusy(true);
    if (push === "subscribed") {
      await disablePush();
      setPush("prompt");
    } else {
      setPush(await enablePush());
    }
    setPushBusy(false);
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(flat.invite_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard is blocked in some in-app browsers; the code is on screen
      // anyway, so there is nothing to recover here.
    }
  }

  return (
    <div className="pb-6">
      <h1 className="display pt-1 text-[2.25rem] text-ink">Settings</h1>

      {/* Invite code — the thing people come here for. */}
      <section className="mt-5">
        <Stamp>Invite your flatmates</Stamp>
        <Tile className="mt-2 px-4 py-4">
          <p className="text-[14px] leading-relaxed text-slate">
            Send them this code. They enter it when they first open FlatList and
            they&apos;re on the same list as you.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <code className="tnum flex-1 rounded-[10px] bg-sunk px-4 py-3 text-center text-xl tracking-[0.35em] text-ink">
              {flat.invite_code}
            </code>
            <Button variant="secondary" onClick={copyCode} className="shrink-0">
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
        </Tile>
      </section>

      <section className="mt-7">
        <Stamp>Notifications</Stamp>
        <Tile className="mt-2 px-4 py-4">
          <p className="text-[14px] leading-relaxed text-slate">
            The only thing FlatList sends is a flatmate saying they&apos;re
            heading to the shop, so you get a couple of minutes to add
            something.
          </p>

          {push === "needs-install" ? (
            <p className="mt-3 text-[14px] leading-relaxed text-ink">
              On iPhone this needs FlatList on your home screen first: tap
              Share, then Add to Home Screen, and open it from there.
            </p>
          ) : push === "unsupported" ? (
            <p className="mt-3 text-[14px] text-slate">
              This browser doesn&apos;t support notifications.
            </p>
          ) : push === "denied" ? (
            <p className="mt-3 text-[14px] leading-relaxed text-ink">
              Blocked for this site. Re-enable them in your browser&apos;s site
              settings and come back.
            </p>
          ) : (
            <Button
              variant={push === "subscribed" ? "secondary" : "primary"}
              onClick={togglePush}
              disabled={pushBusy || push === null}
              className="mt-3"
            >
              {pushBusy ? <Spinner /> : null}
              {push === "subscribed" ? "Turn off on this device" : "Turn on"}
            </Button>
          )}
        </Tile>
      </section>

      {/* Profile and diet */}
      <form action={action}>
        <section className="mt-7">
          <Stamp>You</Stamp>
          <Tile className="mt-2 space-y-4 px-4 py-4">
            <div className="flex gap-3">
              <div className="w-20 shrink-0">
                <Field label="Icon">
                  <Input
                    name="avatar_emoji"
                    defaultValue={me.avatar_emoji}
                    maxLength={4}
                    className="text-center text-lg"
                    aria-label="Your icon"
                  />
                </Field>
              </div>
              <div className="flex-1">
                <Field label="Name">
                  <Input
                    name="display_name"
                    defaultValue={me.display_name}
                    maxLength={40}
                    required
                  />
                </Field>
              </div>
            </div>

            <Field
              label="Phone"
              hint="Shown to flatmates when they owe you, so they can Bizum it without asking."
            >
              <Input
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                defaultValue={me.phone ?? ""}
                placeholder="612 34 56 78"
              />
            </Field>

            <Field label="Eating goal">
              <Select name="diet_goal" defaultValue={me.diet_goal}>
                {GOALS.map((goal) => (
                  <option key={goal} value={goal}>
                    {DIET_GOAL_LABEL[goal]}
                  </option>
                ))}
              </Select>
            </Field>

            <Field
              label="Allergies"
              hint="Treated as absolute — never suggested, at any quantity. Separate with commas."
            >
              <Input
                name="allergies"
                defaultValue={me.allergies.join(", ")}
                placeholder="frutos secos, marisco"
              />
            </Field>

            <Field
              label="Don't eat"
              hint="Things you avoid by choice — gluten, carne, lactosa."
            >
              <Input
                name="excludes"
                defaultValue={me.excludes.join(", ")}
                placeholder="gluten, carne"
              />
            </Field>

            <div className="flex items-center gap-3">
              <Button type="submit" disabled={saving}>
                {saving ? <Spinner /> : null}
                {saving ? "Saving" : "Save"}
              </Button>
              {state.saved ? (
                <span className="text-[14px] text-moss">Saved</span>
              ) : null}
            </div>
            {state.error ? <ErrorNote>{state.error}</ErrorNote> : null}
          </Tile>
        </section>
      </form>

      <section className="mt-7">
        <Stamp>In this flat</Stamp>
        <Tile className="mt-2 divide-y divide-hairline">
          {members.map((member) => (
            <div key={member.id} className="flex items-center gap-3 px-4 py-3">
              <Avatar
                emoji={member.avatar_emoji}
                name={member.display_name}
                size={34}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] text-ink">
                  {member.display_name}
                  {member.id === me.id ? (
                    <span className="ml-1.5 text-slate">(you)</span>
                  ) : null}
                </p>
                <p className="truncate text-[13px] text-slate">
                  {[
                    member.diet_goal !== "none"
                      ? DIET_GOAL_LABEL[member.diet_goal]
                      : null,
                    member.allergies.length > 0
                      ? `allergic to ${member.allergies.join(", ")}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "No restrictions set"}
                </p>
              </div>
            </div>
          ))}
        </Tile>
      </section>

      <form action={signOut} className="mt-7">
        <Button type="submit" variant="ghost" className="w-full">
          Sign out
        </Button>
      </form>
    </div>
  );
}
