"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Rss } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/components/social/auth-provider";
import { CallRowItem } from "@/components/social/call-row";
import { LeaderboardCard } from "@/components/social/leaderboard-card";
import { SignedOut } from "@/components/social/signed-out";
import { friendIds } from "@/lib/social";
import { supabase } from "@/lib/supabase/client";
import type { FeedRow } from "@/lib/supabase/types";

export default function FeedPage() {
  const { ready, user } = useAuth();
  const [rows, setRows] = useState<FeedRow[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async (me: string) => {
    try {
      const ids = await friendIds(me);
      if (!ids.length) { setRows([]); return; }
      const { data, error } = await supabase().from("calls").select("*, profiles(username, display_name, is_demo)").in("user_id", ids).order("entry_at", { ascending: false }).limit(50);
      if (error) throw error;
      setRows(data as FeedRow[]);
    } catch (e) { setErr((e as Error).message); }
  }, []);

  useEffect(() => {
    if (!user) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch, state set after await
    void load(user.id);
    const t = setInterval(() => load(user.id), 15000);
    return () => clearInterval(t);
  }, [user, load]);

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight">Feed</h1>
      {!ready ? null : !user ? <div className="mt-4"><SignedOut what="your friends' calls" /></div> : (
        <div className="mt-4 grid gap-4 lg:grid-cols-5">
          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg"><Rss className="size-4 text-primary" aria-hidden />Friends&apos; calls</CardTitle>
              <CardDescription>Live calls and results from people you follow. Refreshes every 15 seconds.</CardDescription>
            </CardHeader>
            <CardContent>
              {err && <p role="alert" className="text-sm text-down">{err}</p>}
              {!rows ? <p className="text-sm text-muted-foreground">Loading…</p> : rows.length === 0 ? (
                <p className="text-sm text-muted-foreground">No friends yet. <Link href="/friends" className="underline underline-offset-4">Find some callers</Link>.</p>
              ) : <ul className="divide-y">{rows.map((c) => <CallRowItem key={c.id} c={c} who={c.profiles} />)}</ul>}
            </CardContent>
          </Card>
          <div className="lg:col-span-2"><LeaderboardCard me={user.id} /></div>
        </div>
      )}
    </main>
  );
}
