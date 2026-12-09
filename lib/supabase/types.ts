import type { Call, Dir, Reason } from "@/lib/calls";

export type Profile = { id: string; username: string; display_name: string | null; avatar_url: string | null; is_demo: boolean; created_at: string };

export type CallRow = {
  id: string; user_id: string; client_id: string | null; coin_id: number; symbol: string; name: string | null;
  direction: Dir; window_ms: number; reason: Reason; entry_price: number; entry_at: string; settle_at: string;
  fng_value: number | null; fng_label: string | null; crowd: Dir | "neutral" | null;
  exit_price: number | null; result: "win" | "loss" | "push" | null; crowd_won: boolean | null; created_at: string;
};

export type FeedRow = CallRow & { profiles: Pick<Profile, "username" | "display_name" | "is_demo"> | null };

export function rowToCall(r: CallRow): Call {
  return {
    id: r.client_id ?? r.id, coinId: r.coin_id, symbol: r.symbol, name: r.name ?? r.symbol, dir: r.direction,
    windowMs: Number(r.window_ms), reason: r.reason, entry: r.entry_price,
    createdAt: Date.parse(r.entry_at), settleAt: Date.parse(r.settle_at),
    fng: { value: r.fng_value ?? 50, classification: r.fng_label ?? "Neutral" }, crowd: r.crowd ?? "neutral",
    exit: r.exit_price ?? undefined, result: r.result ?? undefined, crowdWon: r.crowd_won,
  };
}

export function callToInsert(c: Call) {
  return {
    client_id: c.id, coin_id: c.coinId, symbol: c.symbol, name: c.name, direction: c.dir, window_ms: c.windowMs,
    reason: c.reason, entry_price: c.entry, entry_at: new Date(c.createdAt).toISOString(), settle_at: new Date(c.settleAt).toISOString(),
    fng_value: c.fng?.value ?? null, fng_label: c.fng?.classification ?? null, crowd: c.crowd,
    exit_price: c.exit ?? null, result: c.result ?? null, crowd_won: c.crowdWon ?? null,
  };
}

export const displayName = (p: Pick<Profile, "username" | "display_name"> | null | undefined) => p?.display_name || (p ? "@" + p.username : "Unknown");
