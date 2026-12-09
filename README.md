# CallSheet

**A daily crypto calls journal: call UP or DOWN, tag why, settle on live CoinMarketCap prices, and find out if you actually beat the coin flip.**

Built for the CoinMarketCap API Hackathon (Nov 2026). Calls live only in your browser (localStorage). No login.

## How it works

1. Pick a coin from the CMC top 20, a window (30 sec judge demo, 5 min demo, 1 hour, 24 hours), and a reason (News, Chart, Gut, Fear & Greed, Other).
2. Tap **UP** or **DOWN**. The server fetches the live CMC price and the Fear & Greed index and locks them into your call.
3. When the window ends, the app fetches the live price again and settles the call: win, loss, or push (unchanged price, excluded from stats).
4. The scoreboard shows streak, hit rate against the 50% coin-flip baseline ("You're beating the coin flip by +X pts"), hit rate per reason, and **you vs the crowd**: the crowd is the CMC Fear & Greed reading at call time (Greed ≥ 55 says up, Fear ≤ 45 says down, otherwise no call), scored on the same price move.
5. **Show the API call** opens the real request (endpoint, params, key redacted) and the raw JSON response for every CMC call the app made.

All CMC requests run server-side in Next.js route handlers; the key is read from `CMC_API_KEY` and never reaches the browser. Without a key, or if CMC refuses the key (plan expired 1004, 401/402/403/429), the app serves clearly labelled sample data (badge: "Sample data – no API key" / "Sample data – CMC unavailable") and the API panel shows the upstream error.

## CoinMarketCap endpoints used

Base URL `https://pro-api.coinmarketcap.com`, header `X-CMC_PRO_API_KEY`.

### 1. `GET /v1/cryptocurrency/listings/latest` – coin picker (cached 60s)

```
GET /v1/cryptocurrency/listings/latest?start=1&limit=20&convert=USD
```
```json
{ "data": [ { "id": 1, "name": "Bitcoin", "symbol": "BTC",
    "quote": { "USD": { "price": 97250.1, "percent_change_24h": 1.2 } } } ] }
```

### 2. `GET /v2/cryptocurrency/quotes/latest` – lock the entry price and settle (never cached)

```
GET /v2/cryptocurrency/quotes/latest?id=1&convert=USD
```
```json
{ "data": { "1": { "id": 1, "symbol": "BTC",
    "quote": { "USD": { "price": 97250.1, "last_updated": "2026-12-09T21:47:27.000Z" } } } } }
```

### 3. `GET /v3/fear-and-greed/latest` – the "crowd" (cached 60s)

```
GET /v3/fear-and-greed/latest
```
```json
{ "data": { "value": 68, "value_classification": "Greed", "update_time": "2026-12-09T21:00:00Z" } }
```

## Setup

```bash
git clone https://github.com/AshThunder/callsheet && cd callsheet
npm install
cp .env.example .env.local   # then put your key in CMC_API_KEY (optional: runs on sample data without it)
npm run dev                  # http://localhost:3000
```

Production build: `npm run build && npm start`.

## Environment variables

| Name | Required | Purpose |
| --- | --- | --- |
| `CMC_API_KEY` | no (sample data without it) | CoinMarketCap Pro API key, server-side only |

## What the CMC API made possible / where it got in the way

**Made possible**
- One `quotes/latest` call by id gives a clean live price for any coin in the list, so "lock the price at call time" is a single request.
- The new `/v3/fear-and-greed/latest` endpoint gives a ready-made "crowd mood" to score the user against, with no extra data source.
- `listings/latest` with `limit=20` returns names, symbols, ids and 24h change in one call, enough for the whole coin picker.

**Got in the way** (honest notes)
- No historical quotes on the free/lower tiers, so CallSheet settles on the *live* price when the app polls after the window ends. A call is settled at the first poll after the window closes, not at the exact closing second. Historical OHLCV would make settlement exact.
- Fear & Greed is a single global number, not per coin, so "the crowd" is one market mood applied to every coin.
- No push or webhook for price thresholds on basic plans, so the browser has to poll while the tab is open; calls that expire while it is closed settle the next time you visit (at that later live price).
- Credits are limited, so listings and Fear & Greed are cached for 60 seconds on the server; settlement quotes are intentionally not cached.
- This build was verified on labelled sample data while the API key was pending. The live code path is identical apart from the request itself.

## Stack

Next.js (App Router) · TypeScript · Tailwind CSS · deployed on Vercel.

## License

MIT
