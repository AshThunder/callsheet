import type { Coin } from "@/lib/cmc";
import { fmt } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Scrolling strip of the CMC top coins. Pauses on hover/focus; static under reduced motion. */
export function Ticker({ coins }: { coins: Coin[] }) {
  if (!coins.length) return <div className="h-11 animate-pulse rounded-xl bg-muted/60" aria-hidden />;
  const row = coins.map((c) => (
    <li key={c.id} className="flex shrink-0 items-center gap-2 px-4 text-sm">
      <span className="font-semibold">{c.symbol}</span>
      <span className="num text-muted-foreground">${fmt(c.price)}</span>
      <span className={cn("num text-xs font-medium", c.change24h >= 0 ? "text-up" : "text-down")}>
        {c.change24h >= 0 ? "▲" : "▼"} {Math.abs(c.change24h).toFixed(2)}%
      </span>
    </li>
  ));
  return (
    <div className="ticker relative overflow-hidden rounded-xl border bg-card/60 py-3" aria-label="Top 20 coins by market cap, from CoinMarketCap">
      <ul className="ticker-track flex w-max">{row}{row.map((r) => ({ ...r, key: r.key + "-dup" }))}</ul>
      <div className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-background" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-background" />
    </div>
  );
}
