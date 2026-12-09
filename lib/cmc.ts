/* eslint-disable @typescript-eslint/no-explicit-any -- CMC responses are loosely shaped JSON; normalized at the boundary */
// Server-only CoinMarketCap helpers. The API key never leaves the server.
export const CMC_BASE = "https://pro-api.coinmarketcap.com";

export type Coin = { id: number; symbol: string; name: string; price: number; change24h: number };
export type ApiRecord = {
  mode: "live" | "sample";
  request: { method: "GET"; url: string; headers: Record<string, string>; params: Record<string, string | number> };
  response: unknown;
  /** Set when a live key exists but CMC refused (e.g. 1004 plan expired): the data is sample data. */
  upstreamError?: string;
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

export class CmcError extends Error {
  constructor(public httpStatus: number, public code: number, message: string, public body: unknown) { super(message); }
}

export const hasKey = () => Boolean(process.env.CMC_API_KEY);

export async function cmc(path: string, params: Record<string, string | number>, revalidate: number): Promise<ApiRecord & { json: any }> {
  const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString();
  const url = `${CMC_BASE}${path}${qs ? "?" + qs : ""}`;
  const res = await fetch(url, {
    headers: { "X-CMC_PRO_API_KEY": process.env.CMC_API_KEY as string, Accept: "application/json" },
    ...(revalidate > 0 ? { next: { revalidate } } : { cache: "no-store" as const }),
  });
  const json = await res.json().catch(() => ({}));
  const code = Number(json?.status?.error_code ?? 0); // v3 returns error_code as a string ("0")
  if (!res.ok || code !== 0) {
    throw new CmcError(res.status, code || res.status, json?.status?.error_message ?? "CMC request failed", json);
  }
  return {
    mode: "live",
    request: { method: "GET", url: `${CMC_BASE}${path}`, headers: { "X-CMC_PRO_API_KEY": "••••••••(redacted)" }, params },
    response: json,
    json,
  };
}

export function sampleRecord(path: string, params: Record<string, string | number>, response: unknown, err?: CmcError): ApiRecord {
  return {
    mode: "sample",
    ...(err ? { upstreamError: `HTTP ${err.httpStatus} · CMC error ${err.code}: ${err.message}` } : {}),
    request: { method: "GET", url: `${CMC_BASE}${path}`, headers: { "X-CMC_PRO_API_KEY": err ? "••••••••(redacted)" : "(no key set – sample data)" }, params },
    response,
  };
}

/**
 * Live CMC call with sample-data fallback. No key, or CMC answering 1004/401/402/403/429 (plan expired,
 * bad key, payment, rate limit), serves labelled sample data and surfaces the upstream error.
 */
export async function liveOrSample(
  path: string,
  params: Record<string, string | number>,
  revalidate: number,
  normalize: (json: any) => object,
  sample: () => { response: unknown; extra: object },
) {
  const { NextResponse } = await import("next/server");
  const fallback = (err?: CmcError) => {
    const s = sample();
    return NextResponse.json({ ...sampleRecord(path, params, err ? { upstream_error: err.body, ...(s.response as object) } : s.response, err), ...s.extra });
  };
  if (!hasKey()) return fallback();
  try {
    const { json, ...rec } = await cmc(path, params, revalidate);
    return NextResponse.json({ ...rec, ...normalize(json) });
  } catch (e) {
    if (e instanceof CmcError && (e.code === 1004 || [401, 402, 403, 429].includes(e.httpStatus) || [1001, 1002, 1005, 1006, 1008, 1009, 1010, 1011].includes(e.code))) return fallback(e);
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
