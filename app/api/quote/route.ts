import { NextResponse } from "next/server";
import { cmc, hasKey, sampleCoins, sampleRecord } from "@/lib/cmc";

export async function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get("ids") ?? "").split(",").map((s) => s.trim()).filter((s) => /^\d+$/.test(s)).slice(0, 20);
  if (!ids.length) return NextResponse.json({ error: "ids required" }, { status: 400 });
  const path = "/v2/cryptocurrency/quotes/latest";
  const params = { id: ids.join(","), convert: "USD" };
  try {
    if (!hasKey()) {
      const coins = sampleCoins();
      const data: Record<string, unknown> = {};
      const prices: Record<string, number> = {};
      for (const id of ids) {
        const c = coins.find((x) => String(x.id) === id);
        if (!c) continue;
        prices[id] = c.price;
        data[id] = { id: c.id, name: c.name, symbol: c.symbol, last_updated: new Date().toISOString(), quote: { USD: { price: c.price, percent_change_24h: c.change24h } } };
      }
      return NextResponse.json({ ...sampleRecord(path, params, { status: { note: "SAMPLE DATA" }, data }), prices });
    }
    const r = await cmc(path, params, 0); // settle on the LIVE price, never cached
    const prices: Record<string, number> = {};
    for (const [id, v] of Object.entries<any>(r.json.data)) {
      const item = Array.isArray(v) ? v[0] : v;
      prices[id] = item.quote.USD.price;
    }
    const { json: _j, ...rec } = r;
    return NextResponse.json({ ...rec, prices });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
