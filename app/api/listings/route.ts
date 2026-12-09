/* eslint-disable @typescript-eslint/no-explicit-any -- CMC responses are loosely shaped JSON; normalized at the boundary */
import { liveOrSample, sampleCoins, type Coin } from "@/lib/cmc";

export async function GET() {
  return liveOrSample(
    "/v1/cryptocurrency/listings/latest",
    { start: 1, limit: 20, convert: "USD" },
    60, // cached 60s to save credits
    (json) => ({
      coins: json.data.map((d: any): Coin => ({ id: d.id, symbol: d.symbol, name: d.name, price: d.quote.USD.price, change24h: d.quote.USD.percent_change_24h ?? 0 })),
    }),
    () => {
      const coins = sampleCoins();
      return {
        response: {
          status: { note: "SAMPLE DATA – live CoinMarketCap data unavailable" },
          data: coins.map((c) => ({ id: c.id, name: c.name, symbol: c.symbol, quote: { USD: { price: c.price, percent_change_24h: c.change24h } } })),
        },
        extra: { coins },
      };
    },
  );
}
