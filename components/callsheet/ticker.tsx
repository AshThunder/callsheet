import type { Coin } from "@/lib/cmc";
import { fmt } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Price tape of the CMC top coins. Pauses on hover/focus; static under reduced motion. */
export function Ticker({ coins }: { coins: Coin[] }) {
  if (!coins.length) return <div className="h-11 animate-pulse border-y bg-muted/40" aria-hidden />;
  const row = coins.map((c) => (
    <li key={c.id} className="flex shrink-0 items-baseline gap-2 border-l border-border px-5 text-sm">
      <span className="font-semibold">{c.symbol}</span>
      <span className="num font-mono text-[13px] text-muted-foreground">${fmt(c.price)}</span>
      <span className={cn("num font-mono text-xs", c.change24h >= 0 ? "text-up" : "text-down")}>
        {c.change24h >= 0 ? "+" : "−"}{Math.abs(c.change24h).toFixed(2)}%
      </span>
    </li>
  ));
  return (
    <div className="ticker tape-mask overflow-hidden border-y py-3" aria-label="Top 20 coins by market cap, from CoinMarketCap">
      <ul className="ticker-track flex w-max">{row}{row.map((r) => ({ ...r, key: r.key + "-dup" }))}</ul>
    </div>
  );
}
