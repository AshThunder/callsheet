"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Flame, Target } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/components/social/auth-provider";
import { Avatar } from "@/components/social/avatar";
import { CallRowItem } from "@/components/social/call-row";
import { statsOf } from "@/lib/social";
import { supabase } from "@/lib/supabase/client";
import { displayName, rowToCall, type CallRow, type Profile } from "@/lib/supabase/types";

export function ProfileView({ username }: { username: string }) {
  const router = useRouter();
  const { user, refreshProfile } = useAuth();
  const [p, setP] = useState<Profile | null | undefined>(undefined);
  const [rows, setRows] = useState<CallRow[]>([]);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ username: "", display_name: "" });
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase().from("profiles").select("*").eq("username", username).maybeSingle();
    setP((data as Profile) ?? null);
    if (data) {
      const { data: cs } = await supabase().from("calls").select("*").eq("user_id", data.id).order("entry_at", { ascending: false }).limit(200);
      setRows((cs as CallRow[]) ?? []);
    }
  }, [username]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch, state set after await
  useEffect(() => { void load(); }, [load]);

  const s = useMemo(() => statsOf(rows.map(rowToCall)), [rows]);
  const mine = !!p && user?.id === p.id;

  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr(null);
    const u = form.username.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(u)) { setErr("Username: 3–24 lowercase letters, numbers or _"); return; }
    const { error } = await supabase().from("profiles").update({ username: u, display_name: form.display_name.trim() || null }).eq("id", p!.id);
    if (error) { setErr(error.code === "23505" ? "That username is taken." : error.message); return; }
    setEditing(false); await refreshProfile();
    if (u !== username) router.replace("/u/" + u); else void load();
  }

  if (p === undefined) return <main className="flex-1 p-8 text-sm text-muted-foreground">Loading…</main>;
  if (p === null) return <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6"><h1 className="text-xl font-semibold">No caller named @{username}</h1></main>;

  const delta = s.hit === null ? null : s.hit - 50;
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-4 px-4 py-6 sm:px-6">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Avatar name={displayName(p)} className="size-12 text-base" />
            <div>
              <CardTitle className="flex items-center gap-2 text-xl">{displayName(p)}{p.is_demo && <Badge variant="outline">demo account</Badge>}</CardTitle>
              <CardDescription>@{p.username} · joined {new Date(p.created_at).toLocaleDateString()}</CardDescription>
            </div>
          </div>
          {mine && !editing && <Button variant="outline" className="h-11" onClick={() => { setForm({ username: p.username, display_name: p.display_name ?? "" }); setEditing(true); }}>Edit profile</Button>}
        </CardHeader>
        {mine && editing && (
          <CardContent>
            <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1"><label htmlFor="un" className="text-sm font-medium">Username</label><Input id="un" className="h-11" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} /></div>
              <div className="space-y-1"><label htmlFor="dn" className="text-sm font-medium">Display name</label><Input id="dn" className="h-11" value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} /></div>
              {err && <p role="alert" className="text-sm text-down sm:col-span-2">{err}</p>}
              <div className="flex gap-2 sm:col-span-2"><Button type="submit" className="h-11">Save</Button><Button type="button" variant="ghost" className="h-11" onClick={() => setEditing(false)}>Cancel</Button></div>
            </form>
          </CardContent>
        )}
      </Card>

      <section aria-label="Stats" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Hit rate" value={s.hit === null ? "–" : s.hit.toFixed(0) + "%"} sub={delta === null ? "no settled calls" : (delta >= 0 ? "+" : "") + delta.toFixed(0) + " pts vs coin flip"} />
        <Stat label="Streak" value={String(s.streak)} sub="wins in a row" icon={<Flame aria-hidden />} />
        <Stat label="Settled" value={String(s.n)} sub={s.wins + " wins"} icon={<Target aria-hidden />} />
        <Stat label="Open" value={String(rows.filter((r) => !r.result).length)} sub="calls running" />
      </section>

      <Card>
        <CardHeader><CardTitle className="text-lg">Hit rate by reason</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {s.byReason.map((r) => (
            <div key={r.reason} className="rounded-lg border p-3 text-sm"><p className="text-xs text-muted-foreground">{r.reason}</p><p className="num text-lg font-semibold">{r.hit === null ? "–" : r.hit.toFixed(0) + "%"}</p><p className="text-xs text-muted-foreground">{r.n} calls</p></div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-lg">Recent calls</CardTitle></CardHeader>
        <CardContent>{rows.length === 0 ? <p className="text-sm text-muted-foreground">No calls yet.</p> : <ul className="divide-y">{rows.slice(0, 25).map((c) => <CallRowItem key={c.id} c={c} />)}</ul>}</CardContent>
      </Card>
    </main>
  );
}

function Stat({ label, value, sub, icon }: { label: string; value: string; sub: string; icon?: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-card p-3 sm:p-4">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground [&_svg]:size-3.5">{icon}{label}</p>
      <p className="num mt-1 text-2xl font-semibold">{value}</p>
      <p className="text-xs text-muted-foreground">{sub}</p>
    </div>
  );
}
