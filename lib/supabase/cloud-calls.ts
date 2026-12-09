import type { Call } from "@/lib/calls";
import { supabase } from "./client";
import { callToInsert, rowToCall, type CallRow } from "./types";

/** Signed-in call storage: one row per call in public.calls (RLS: owner writes, everyone reads). */
export async function loadCloudCalls(userId: string): Promise<Call[]> {
  const { data, error } = await supabase().from("calls").select("*").eq("user_id", userId).order("entry_at", { ascending: false }).limit(500);
  if (error) throw error;
  return (data as CallRow[]).map(rowToCall);
}

const known = new Map<string, "open" | "settled">();

/** Insert new calls and settle finished ones. Idempotent: duplicates are ignored by (user_id, client_id). */
export async function pushCalls(userId: string, calls: Call[]) {
  const fresh = calls.filter((c) => !known.has(c.id));
  const settledNow = calls.filter((c) => c.result && known.get(c.id) === "open");
  if (fresh.length) {
    const { error } = await supabase().from("calls").upsert(fresh.map((c) => ({ ...callToInsert(c), user_id: userId })), { onConflict: "user_id,client_id", ignoreDuplicates: true });
    if (error) throw error;
  }
  for (const c of settledNow) {
    const { error } = await supabase().from("calls").update({ exit_price: c.exit, result: c.result, crowd_won: c.crowdWon ?? null })
      .eq("user_id", userId).eq("client_id", c.id).is("result", null);
    if (error) throw error;
  }
  calls.forEach((c) => known.set(c.id, c.result ? "settled" : "open"));
}

export function markKnown(calls: Call[]) {
  known.clear();
  calls.forEach((c) => known.set(c.id, c.result ? "settled" : "open"));
}
