"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Search, UserPlus, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/components/social/auth-provider";
import { Avatar } from "@/components/social/avatar";
import { SignedOut } from "@/components/social/signed-out";
import { myFriendships, other, type Friendship } from "@/lib/social";
import { supabase } from "@/lib/supabase/client";
import { displayName, type Profile } from "@/lib/supabase/types";

type Mini = Pick<Profile, "id" | "username" | "display_name" | "is_demo">;

function Person({ p, children }: { p: Mini; children?: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-3">
      <Link href={"/u/" + p.username} className="flex min-w-0 items-center gap-3 hover:underline">
        <Avatar name={displayName(p)} />
        <span className="min-w-0"><span className="block truncate text-sm font-medium">{displayName(p)}</span><span className="block text-xs text-muted-foreground">@{p.username}</span></span>
        {p.is_demo && <Badge variant="outline" className="text-[10px]">demo</Badge>}
      </Link>
      <span className="flex gap-2">{children}</span>
    </li>
  );
}

export default function FriendsPage() {
  const { ready, user } = useAuth();
  const me = user?.id;
  const [fs, setFs] = useState<Friendship[]>([]);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Mini[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const reload = useCallback(async () => { try { setFs(await myFriendships()); } catch (e) { setErr((e as Error).message); } }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch, state set after await
  useEffect(() => { if (me) void reload(); }, [me, reload]);

  async function act(p: PromiseLike<{ error: { message: string } | null }>) {
    setErr(null);
    const { error } = await p;
    if (error) setErr(error.message);
    await reload();
  }
  async function search(e: React.FormEvent) {
    e.preventDefault();
    const term = q.trim().toLowerCase().replace(/^@/, "").replace(/[^a-z0-9_]/g, "");
    if (!term) return;
    const { data, error } = await supabase().from("profiles").select("id,username,display_name,is_demo").ilike("username", "%" + term + "%").neq("id", me!).limit(10);
    if (error) setErr(error.message); else setResults(data as Mini[]);
  }

  if (!ready) return null;
  if (!me) return <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6"><SignedOut what="your friends" /></main>;

  const incoming = fs.filter((f) => f.status === "pending" && f.addressee_id === me);
  const outgoing = fs.filter((f) => f.status === "pending" && f.requester_id === me);
  const friends = fs.filter((f) => f.status === "accepted");
  const rel = (id: string) => fs.find((f) => f.requester_id === id || f.addressee_id === id);
  const del = (f: Friendship) => supabase().from("friendships").delete().eq("requester_id", f.requester_id).eq("addressee_id", f.addressee_id);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-4 px-4 py-6 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight">Friends</h1>
      {err && <p role="alert" className="text-sm text-down">{err}</p>}
      <Card>
        <CardHeader><CardTitle className="text-lg">Find callers</CardTitle><CardDescription>Search by username, then send a friend request.</CardDescription></CardHeader>
        <CardContent>
          <form onSubmit={search} className="flex gap-2" role="search">
            <label htmlFor="friend-q" className="sr-only">Username</label>
            <Input id="friend-q" placeholder="username" value={q} onChange={(e) => setQ(e.target.value)} className="h-11" />
            <Button type="submit" className="h-11"><Search aria-hidden />Search</Button>
          </form>
          {results && (results.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">No one by that name.</p> : (
            <ul className="mt-2 divide-y">
              {results.map((p) => {
                const r = rel(p.id);
                return (
                  <Person key={p.id} p={p}>
                    {r ? <Badge variant="outline">{r.status === "accepted" ? "Friends" : r.requester_id === me ? "Requested" : "Wants to be friends"}</Badge> : (
                      <Button className="h-11" onClick={() => act(supabase().from("friendships").insert({ requester_id: me, addressee_id: p.id }))}><UserPlus aria-hidden />Add friend</Button>
                    )}
                  </Person>
                );
              })}
            </ul>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-lg">Requests {incoming.length > 0 && <Badge className="ml-1">{incoming.length}</Badge>}</CardTitle><CardDescription>People who want to see your calls, and requests you sent.</CardDescription></CardHeader>
        <CardContent>
          {incoming.length + outgoing.length === 0 ? <p className="text-sm text-muted-foreground">No pending requests.</p> : (
            <ul className="divide-y">
              {incoming.map((f) => (
                <Person key={f.requester_id} p={other(f, me)}>
                  <Button className="h-11" onClick={() => act(supabase().from("friendships").update({ status: "accepted" }).eq("requester_id", f.requester_id).eq("addressee_id", me))}><Check aria-hidden />Accept</Button>
                  <Button variant="outline" className="h-11" onClick={() => act(del(f))}><X aria-hidden />Decline</Button>
                </Person>
              ))}
              {outgoing.map((f) => (
                <Person key={f.addressee_id} p={other(f, me)}>
                  <Badge variant="outline">Pending</Badge>
                  <Button variant="ghost" className="h-11" onClick={() => act(del(f))}>Cancel</Button>
                </Person>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-lg">Your friends ({friends.length})</CardTitle></CardHeader>
        <CardContent>
          {friends.length === 0 ? <p className="text-sm text-muted-foreground">No friends yet. Search above.</p> : (
            <ul className="divide-y">
              {friends.map((f) => (
                <Person key={f.requester_id + f.addressee_id} p={other(f, me)}>
                  <Button variant="ghost" className="h-11" onClick={() => act(del(f))}>Remove</Button>
                </Person>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
