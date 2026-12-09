/* eslint-disable @typescript-eslint/no-explicit-any -- CMC responses are loosely shaped JSON; normalized at the boundary */
import { NextResponse } from "next/server";
import { liveOrSample, sampleCoins } from "@/lib/cmc";

export async function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get("ids") ?? "").split(",").map((s) => s.trim()).filter((s) => /^\d+$/.test(s)).slice(0, 20);
  if (!ids.length) return NextResponse.json({ error: "ids required" }, { status: 400 });
  return liveOrSample(
    "/v2/cryptocurrency/quotes/latest",
    { id: ids.join(","), convert: "USD" },
    0, // settle on the LIVE price, never cached
    (json) => {
      const prices: Record<string, number> = {};
      for (const [id, v] of Object.entries<any>(json.data)) prices[id] = (Array.isArray(v) ? v[0] : v).quote.USD.price;
      return { prices };
    },
    () => {
      const coins = sampleCoins();
      const data: Record<string, unknown> = {};
      const prices: Record<string, number> = {};
      for (const id of ids) {
        const c = coins.find((x) => String(x.id) === id);
        if (!c) continue;
        prices[id] = c.price;
        data[id] = { id: c.id, name: c.name, symbol: c.symbol, last_updated: new Date().toISOString(), quote: { USD: { price: c.price, percent_change_24h: c.change24h } } };
      }
      return { response: { status: { note: "SAMPLE DATA" }, data }, extra: { prices } };
    },
  );
}
