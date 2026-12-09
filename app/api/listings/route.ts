import { NextResponse } from "next/server";
import { cmc, hasKey, sampleCoins, sampleRecord, type Coin } from "@/lib/cmc";

export async function GET() {
  const path = "/v1/cryptocurrency/listings/latest";
  const params = { start: 1, limit: 20, convert: "USD" };
  try {
    if (!hasKey()) {
      const coins = sampleCoins();
      const response = {
        status: { note: "SAMPLE DATA – set CMC_API_KEY for live CoinMarketCap data" },
        data: coins.map((c) => ({ id: c.id, name: c.name, symbol: c.symbol, quote: { USD: { price: c.price, percent_change_24h: c.change24h } } })),
      };
      return NextResponse.json({ ...sampleRecord(path, params, response), coins });
    }
    const r = await cmc(path, params, 60); // cached 60s to save credits
    const coins: Coin[] = r.json.data.map((d: any) => ({
      id: d.id, symbol: d.symbol, name: d.name, price: d.quote.USD.price, change24h: d.quote.USD.percent_change_24h ?? 0,
    }));
    const { json: _j, ...rec } = r;
    return NextResponse.json({ ...rec, coins });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
