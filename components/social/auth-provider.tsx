"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase, supabaseEnabled } from "@/lib/supabase/client";
import type { Profile } from "@/lib/supabase/types";

type Auth = { ready: boolean; user: User | null; profile: Profile | null; refreshProfile: () => Promise<void>; signOut: () => Promise<void> };
const Ctx = createContext<Auth>({ ready: true, user: null, profile: null, refreshProfile: async () => {}, signOut: async () => {} });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(!supabaseEnabled);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  const load = useCallback(async (u: User | null) => {
    setUser(u);
    if (!u) { setProfile(null); setReady(true); return; }
    const { data } = await supabase().from("profiles").select("*").eq("id", u.id).maybeSingle();
    setProfile((data as Profile) ?? null);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!supabaseEnabled) return;
    const sb = supabase();
    sb.auth.getUser().then(({ data }) => load(data.user));
    const { data: sub } = sb.auth.onAuthStateChange((evt, session) => {
      if (evt === "SIGNED_IN" || evt === "SIGNED_OUT" || evt === "USER_UPDATED") void load(session?.user ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const refreshProfile = useCallback(async () => { await load(user); }, [load, user]);
  const signOut = useCallback(async () => { await supabase().auth.signOut(); await load(null); }, [load]);

  return <Ctx.Provider value={{ ready, user, profile, refreshProfile, signOut }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
