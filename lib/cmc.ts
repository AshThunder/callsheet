// Server-only CoinMarketCap helpers. The API key never leaves the server.
export const CMC_BASE = "https://pro-api.coinmarketcap.com";

export type Coin = { id: number; symbol: string; name: string; price: number; change24h: number };
export type ApiRecord = {
  mode: "live" | "sample";
  request: { method: "GET"; url: string; headers: Record<string, string>; params: Record<string, string | number> };
  response: unknown;
};

const SAMPLE: Omit<Coin, "change24h">[] = [
  { id: 1, symbol: "BTC", name: "Bitcoin", price: 97250 },
  { id: 1027, symbol: "ETH", name: "Ethereum", price: 3620 },
  { id: 825, symbol: "USDT", name: "Tether USDt", price: 1.0 },
  { id: 52, symbol: "XRP", name: "XRP", price: 2.31 },
  { id: 1839, symbol: "BNB", name: "BNB", price: 702 },
  { id: 5426, symbol: "SOL", name: "Solana", price: 224 },
  { id: 3408, symbol: "USDC", name: "USDC", price: 1.0 },
  { id: 74, symbol: "DOGE", name: "Dogecoin", price: 0.39 },
  { id: 2010, symbol: "ADA", name: "Cardano", price: 1.02 },
  { id: 1958, symbol: "TRX", name: "TRON", price: 0.27 },
  { id: 5805, symbol: "AVAX", name: "Avalanche", price: 48.1 },
  { id: 5994, symbol: "SHIB", name: "Shiba Inu", price: 0.000024 },
  { id: 1975, symbol: "LINK", name: "Chainlink", price: 22.4 },
  { id: 6636, symbol: "DOT", name: "Polkadot", price: 8.9 },
  { id: 2, symbol: "LTC", name: "Litecoin", price: 108 },
  { id: 3890, symbol: "POL", name: "POL (ex-MATIC)", price: 0.62 },
  { id: 7083, symbol: "UNI", name: "Uniswap", price: 14.3 },
  { id: 4687, symbol: "NEAR", name: "NEAR Protocol", price: 6.1 },
  { id: 3717, symbol: "WBTC", name: "Wrapped Bitcoin", price: 97100 },
  { id: 5690, symbol: "TON", name: "Toncoin", price: 5.4 },
];

export function hash(n: number) {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

/** Deterministic pseudo-random walk so sample prices move between calls (5s buckets). */
export function samplePrice(id: number, base: number, now = Date.now()) {
  if (base <= 1.01 && base >= 0.99) return base;
  const bucket = Math.floor(now / 5000);
  const drift = (hash(id * 7919 + bucket) - 0.5) * 0.006 + Math.sin(now / 90000 + id) * 0.004;
  return base * (1 + drift);
}

export function sampleCoins(): Coin[] {
  return SAMPLE.map((c) => ({
    ...c,
    price: samplePrice(c.id, c.price),
    change24h: (hash(c.id) - 0.45) * 8,
  }));
}

export const hasKey = () => Boolean(process.env.CMC_API_KEY);

export async function cmc(path: string, params: Record<string, string | number>, revalidate: number): Promise<ApiRecord & { json: any }> {
  const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString();
  const url = `${CMC_BASE}${path}${qs ? "?" + qs : ""}`;
  const res = await fetch(url, {
    headers: { "X-CMC_PRO_API_KEY": process.env.CMC_API_KEY as string, Accept: "application/json" },
    ...(revalidate > 0 ? { next: { revalidate } } : { cache: "no-store" as const }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.status?.error_message ?? `CMC ${res.status}`);
  return {
    mode: "live",
    request: { method: "GET", url: `${CMC_BASE}${path}`, headers: { "X-CMC_PRO_API_KEY": "••••••••(redacted)" }, params },
    response: json,
    json,
  };
}

export function sampleRecord(path: string, params: Record<string, string | number>, response: unknown): ApiRecord {
  return {
    mode: "sample",
    request: { method: "GET", url: `${CMC_BASE}${path}`, headers: { "X-CMC_PRO_API_KEY": "(no key set – sample data)" }, params },
    response,
  };
}
