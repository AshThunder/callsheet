import { stats, type Call } from "@/lib/calls";
import { supabase } from "@/lib/supabase/client";
import { rowToCall, type CallRow, type Profile } from "@/lib/supabase/types";

export type Friendship = {
  requester_id: string; addressee_id: string; status: "pending" | "accepted"; created_at: string;
  requester: Pick<Profile, "id" | "username" | "display_name" | "is_demo">; addressee: Pick<Profile, "id" | "username" | "display_name" | "is_demo">;
};

export async function myFriendships(): Promise<Friendship[]> {
  const { data, error } = await supabase().from("friendships")
    .select("*, requester:profiles!friendships_requester_id_fkey(id,username,display_name,is_demo), addressee:profiles!friendships_addressee_id_fkey(id,username,display_name,is_demo)")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as Friendship[];
}

export const other = (f: Friendship, me: string) => (f.requester_id === me ? f.addressee : f.requester);

export async function friendIds(me: string) {
  return (await myFriendships()).filter((f) => f.status === "accepted").map((f) => other(f, me).id);
}

export type BoardRow = { profile: Pick<Profile, "id" | "username" | "display_name" | "is_demo">; n: number; hit: number | null; streak: number };

export async function leaderboard(me: string): Promise<BoardRow[]> {
  const fs = await myFriendships();
  const ids = [me, ...fs.filter((f) => f.status === "accepted").map((f) => other(f, me).id)];
  const [{ data: profs, error: e1 }, { data: rows, error: e2 }] = await Promise.all([
    supabase().from("profiles").select("id,username,display_name,is_demo").in("id", ids),
    supabase().from("calls").select("*").in("user_id", ids).not("result", "is", null).order("settle_at", { ascending: false }).limit(2000),
  ]);
  if (e1 || e2) throw e1 ?? e2;
  return (profs as BoardRow["profile"][]).map((p) => {
    const s = stats((rows as CallRow[]).filter((r) => r.user_id === p.id).map(rowToCall));
    return { profile: p, n: s.n, hit: s.hit, streak: s.streak };
  }).sort((a, b) => {
    const qa = a.n >= 3, qb = b.n >= 3;
    if (qa !== qb) return qa ? -1 : 1;
    return (b.hit ?? -1) - (a.hit ?? -1) || b.streak - a.streak;
  });
}

export function statsOf(calls: Call[]) { return stats(calls); }
