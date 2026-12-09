export const REASONS = ["News", "Chart", "Gut", "Fear & Greed", "Other"] as const;
export type Reason = (typeof REASONS)[number];
export const WINDOWS = [
  { label: "30 sec (judge demo)", ms: 30_000 },
  { label: "5 min (demo)", ms: 5 * 60_000 },
  { label: "1 hour", ms: 60 * 60_000 },
  { label: "24 hours", ms: 24 * 60 * 60_000 },
] as const;

export type Dir = "up" | "down";
export type Call = {
  id: string;
  coinId: number;
  symbol: string;
  name: string;
  dir: Dir;
  windowMs: number;
  reason: Reason;
  entry: number;
  createdAt: number;
  settleAt: number;
  fng: { value: number; classification: string };
  crowd: Dir | "neutral";
  exit?: number;
  result?: "win" | "loss" | "push";
  crowdWon?: boolean | null;
};

export function crowdFrom(value: number): Dir | "neutral" {
  return value >= 55 ? "up" : value <= 45 ? "down" : "neutral";
}

export function settle(c: Call, exit: number): Call {
  const moved: Dir | "flat" = exit > c.entry ? "up" : exit < c.entry ? "down" : "flat";
  const result = moved === "flat" ? "push" : moved === c.dir ? "win" : "loss";
  const crowdWon = c.crowd === "neutral" || moved === "flat" ? null : c.crowd === moved;
  return { ...c, exit, result, crowdWon };
}

export function stats(calls: Call[]) {
  const done = calls.filter((c) => c.result && c.result !== "push").sort((a, b) => a.settleAt - b.settleAt);
  const wins = done.filter((c) => c.result === "win").length;
  const hit = done.length ? (wins / done.length) * 100 : null;
  let streak = 0;
  for (let i = done.length - 1; i >= 0 && done[i].result === "win"; i--) streak++;
  const byReason = REASONS.map((r) => {
    const d = done.filter((c) => c.reason === r);
    return { reason: r, n: d.length, hit: d.length ? (d.filter((c) => c.result === "win").length / d.length) * 100 : null };
  });
  const cd = done.filter((c) => c.crowdWon !== null && c.crowdWon !== undefined);
  const crowdWins = cd.filter((c) => c.crowdWon).length;
  const youOnSame = cd.filter((c) => c.result === "win").length;
  return { n: done.length, wins, hit, streak, byReason, crowd: { n: cd.length, crowdWins, youWins: youOnSame } };
}
