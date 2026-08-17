"use client";

import { createContext, useContext, useMemo } from "react";
import type { Flat, Profile } from "@/lib/types";

type FlatContextValue = {
  flat: Flat;
  members: Profile[];
  me: Profile;
  /** Look up a flatmate's profile by id; never throws on unknown ids. */
  memberById: (id: string | null | undefined) => Profile | undefined;
};

const Ctx = createContext<FlatContextValue | null>(null);

export function FlatProvider({
  flat,
  members,
  me,
  children,
}: {
  flat: Flat;
  members: Profile[];
  me: Profile;
  children: React.ReactNode;
}) {
  const value = useMemo<FlatContextValue>(() => {
    const index = new Map(members.map((m) => [m.id, m]));
    return {
      flat,
      members,
      me,
      memberById: (id) => (id ? index.get(id) : undefined),
    };
  }, [flat, members, me]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useFlat() {
  const value = useContext(Ctx);
  if (!value) {
    throw new Error("useFlat must be used inside a FlatProvider");
  }
  return value;
}
