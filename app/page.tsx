"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { REASONS, WINDOWS, crowdFrom, settle, stats, type Call, type Dir, type Reason } from "@/lib/calls";
import type { ApiRecord, Coin } from "@/lib/cmc";

type Rec = ApiRecord & { label: string; at: number };
const KEY = "callsheet.calls.v1";
const LOGKEY = "callsheet.api.v1";

const fmt = (n: number) =>
  n >= 1 ? n.toLocaleString("en-US", { maximumFractionDigits: 2 }) : n.toLocaleString("en-US", { maximumFractionDigits: 6 });
const dur = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  if (s >= 3600) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
  if (s >= 60) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${s}s`;
};

async function getJson(url: string) {
  const r = await fetch(url, { cache: "no-store" });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error ?? "request failed");
  return j;
}

function demoHistory(): Call[] {
  const now = Date.now();
  const mk = (i: number, symbol: string, coinId: number, dir: Dir, reason: Reason, entry: number, exit: number, fng: number, ago: number): Call => {
    const c: Call = {
      id: "demo" + i, coinId, symbol, name: symbol, dir, windowMs: 3_600_000, reason, entry,
      createdAt: now - ago - 3_600_000, settleAt: now - ago, fng: { value: fng, classification: fng >= 55 ? "Greed" : fng <= 45 ? "Fear" : "Neutral" }, crowd: crowdFrom(fng),
    };
    return settle(c, exit);
  };
  return [
    mk(1, "BTC", 1, "up", "Chart", 96000, 96800, 70, 3600e3 * 30),
    mk(2, "ETH", 1027, "down", "News", 3650, 3600, 66, 3600e3 * 26),
    mk(3, "SOL", 5426, "up", "Gut", 220, 214, 62, 3600e3 * 20),
    mk(4, "BTC", 1, "up", "Fear & Greed", 95000, 96100, 40, 3600e3 * 14),
    mk(5, "DOGE", 74, "up", "Chart", 0.38, 0.395, 68, 3600e3 * 9),
    mk(6, "XRP", 52, "down", "Gut", 2.3, 2.35, 52, 3600e3 * 5),
    mk(7, "ETH", 1027, "up", "Chart", 3600, 3640, 68, 3600e3 * 2),
  ];
}

export default function Home() {
  const [calls, setCalls] = useState<Call[]>([]);
  const [log, setLog] = useState<Rec[]>([]);
  const [coins, setCoins] = useState<Coin[]>([]);
  const [mode, setMode] = useState<"live" | "sample" | null>(null);
  const [upErr, setUpErr] = useState<string | null>(null);
  const [fng, setFng] = useState<{ value: number; classification: string } | null>(null);
  const [coinId, setCoinId] = useState(1);
  const [winMs, setWinMs] = useState<number>(WINDOWS[1].ms);
  const [reason, setReason] = useState<Reason>("Chart");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [showApi, setShowApi] = useState(false);
  const [sel, setSel] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const settling = useRef(false);

  const addLog = useCallback((label: string, r: ApiRecord) => {
    setLog((l) => [{ mode: r.mode, request: r.request, response: r.response, upstreamError: r.upstreamError, label, at: Date.now() }, ...l].slice(0, 8));
  }, []);

  useEffect(() => {
    try {
      setCalls(JSON.parse(localStorage.getItem(KEY) ?? "[]"));
      setLog(JSON.parse(localStorage.getItem(LOGKEY) ?? "[]"));
    } catch {}
    setLoaded(true);
    (async () => {
      try {
        const [l, f] = await Promise.all([getJson("/api/listings"), getJson("/api/fear-greed")]);
        setCoins(l.coins); setMode(l.mode); setUpErr(l.upstreamError ?? null); setFng({ value: f.value, classification: f.classification });
        setLog((x) => x.length ? x : [
          { ...f, label: "Fear & Greed", at: Date.now() },
          { ...l, label: "Top coins", at: Date.now() },
        ]);
      } catch (e) { setErr((e as Error).message); }
    })();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    localStorage.setItem(KEY, JSON.stringify(calls));
    localStorage.setItem(LOGKEY, JSON.stringify(log.map((x) => ({ ...x, response: trim(x.response) }))));
  }, [calls, log, loaded]);

  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  // settle due calls against the live price
  useEffect(() => {
    const due = calls.filter((c) => !c.result && c.settleAt <= now);
    if (!due.length || settling.current) return;
    settling.current = true;
    const ids = [...new Set(due.map((c) => c.coinId))].join(",");
    getJson("/api/quote?ids=" + ids)
      .then((q) => {
        addLog("Settlement quote", q);
        setCalls((cs) => cs.map((c) => (!c.result && c.settleAt <= Date.now() && q.prices[c.coinId] ? settle(c, q.prices[c.coinId]) : c)));
      })
      .catch((e) => setErr((e as Error).message))
      .finally(() => { settling.current = false; });
  }, [now, calls, addLog]);

  const coin = coins.find((c) => c.id === coinId);

  async function place(dir: Dir) {
    setBusy(true); setErr(null);
    try {
      const [q, f] = await Promise.all([getJson("/api/quote?ids=" + coinId), getJson("/api/fear-greed")]);
      const c = coins.find((x) => x.id === coinId)!;
      const t = Date.now();
      const call: Call = {
        id: crypto.randomUUID(), coinId, symbol: c.symbol, name: c.name, dir, windowMs: winMs, reason,
        entry: q.prices[coinId], createdAt: t, settleAt: t + winMs,
        fng: { value: f.value, classification: f.classification }, crowd: crowdFrom(f.value),
      };
      setFng({ value: f.value, classification: f.classification });
      setCalls((cs) => [call, ...cs]);
      addLog("Fear & Greed", f); addLog("Locked price (call)", q);
      setSel(0);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  const s = useMemo(() => stats(calls), [calls]);
  const delta = s.hit === null ? null : s.hit - 50;
  const open = calls.filter((c) => !c.result);
  const done = calls.filter((c) => c.result);
  const cur = log[Math.min(sel, Math.max(log.length - 1, 0))];

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Call<span className="text-emerald-400">Sheet</span></h1>
          <p className="text-sm text-zinc-400">Log the call. Settle on live prices. Prove you beat the coin flip.</p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          {mode === "sample" && <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-amber-300">{upErr ? "Sample data – CMC unavailable" : "Sample data – no API key"}</span>}
          {mode === "live" && <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-emerald-300">Live CoinMarketCap data</span>}
          {fng && <span className="rounded-full border border-zinc-700 px-3 py-1 text-zinc-300">Fear &amp; Greed {fng.value} · {fng.classification}</span>}
        </div>
      </header>

      <section aria-label="Scoreboard" className="mt-6 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 sm:p-8">
        {delta === null ? (
          <p className="text-xl font-semibold sm:text-3xl">Make your first call to see if you can beat the coin flip.</p>
        ) : (
          <p data-testid="headline" className={"text-2xl font-extrabold leading-tight sm:text-5xl " + (delta > 0 ? "text-emerald-400" : delta < 0 ? "text-rose-400" : "text-zinc-200")}>
            {delta > 0 ? `You're beating the coin flip by +${delta.toFixed(0)} pts` : delta < 0 ? `The coin flip is beating you by ${Math.abs(delta).toFixed(0)} pts` : "You're level with the coin flip"}
          </p>
        )}
        <div className="mt-5 grid grid-cols-3 gap-3">
          <Stat label="Hit rate" value={s.hit === null ? "–" : s.hit.toFixed(0) + "%"} sub="coin flip = 50%" />
          <Stat label="Streak" value={String(s.streak)} sub={s.streak === 1 ? "win in a row" : "wins in a row"} />
          <Stat label="Settled" value={`${s.wins}/${s.n}`} sub="wins / calls" />
        </div>
        {s.hit !== null && (
          <div className="relative mt-5 h-3 rounded-full bg-zinc-800" aria-hidden>
            <div className={"h-3 rounded-full " + (s.hit >= 50 ? "bg-emerald-500" : "bg-rose-500")} style={{ width: s.hit + "%" }} />
            <div className="absolute -top-1 h-5 w-0.5 bg-white" style={{ left: "50%" }} title="50% coin flip" />
          </div>
        )}
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <section aria-label="Make a call" className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 lg:col-span-2">
          <h2 className="text-lg font-semibold">Make a call</h2>
          <label className="mt-4 block text-sm text-zinc-400" htmlFor="coin">Coin</label>
          <select id="coin" value={coinId} onChange={(e) => setCoinId(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-3 text-base">
            {coins.map((c) => <option key={c.id} value={c.id}>{c.symbol} – {c.name}</option>)}
          </select>
          {coin && <p className="mt-1 text-xs text-zinc-500">Last price ${fmt(coin.price)} · 24h {coin.change24h.toFixed(2)}%</p>}

          <p className="mt-4 text-sm text-zinc-400">Window</p>
          <div className="mt-1 grid grid-cols-2 gap-2">
            {WINDOWS.map((w) => (
              <button key={w.ms} onClick={() => setWinMs(w.ms)} aria-pressed={winMs === w.ms} className={"rounded-lg border px-3 py-3 text-sm " + (winMs === w.ms ? "border-emerald-400 bg-emerald-500/10 text-emerald-200" : "border-zinc-700 text-zinc-300 hover:bg-zinc-800")}>{w.label}</button>
            ))}
          </div>

          <p className="mt-4 text-sm text-zinc-400">Why?</p>
          <div className="mt-1 flex flex-wrap gap-2">
            {REASONS.map((r) => (
              <button key={r} onClick={() => setReason(r)} aria-pressed={reason === r} className={"rounded-full border px-3 py-2 text-sm " + (reason === r ? "border-emerald-400 bg-emerald-500/10 text-emerald-200" : "border-zinc-700 text-zinc-300 hover:bg-zinc-800")}>{r}</button>
            ))}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <button disabled={busy || !coin} onClick={() => place("up")} className="rounded-xl bg-emerald-500 py-4 text-lg font-bold text-black disabled:opacity-50">▲ UP</button>
            <button disabled={busy || !coin} onClick={() => place("down")} className="rounded-xl bg-rose-500 py-4 text-lg font-bold text-black disabled:opacity-50">▼ DOWN</button>
          </div>
          <p className="mt-2 text-xs text-zinc-500">The live CoinMarketCap price is locked when you tap.</p>
          {err && <p role="alert" className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 p-2 text-sm text-rose-300">{err}</p>}
        </section>

        <section aria-label="Calls" className="space-y-6 lg:col-span-3">
          {open.length > 0 && (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
              <h2 className="text-lg font-semibold">Open calls</h2>
              <ul className="mt-3 space-y-2">
                {open.map((c) => (
                  <li key={c.id} className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-3 text-sm">
                    <span><b>{c.symbol}</b> {c.dir === "up" ? "▲" : "▼"} from ${fmt(c.entry)} · {c.reason}</span>
                    <span className="font-mono text-amber-300">{c.settleAt <= now ? "settling…" : dur(c.settleAt - now)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid gap-6 sm:grid-cols-2">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
              <h2 className="text-lg font-semibold">Hit rate by reason</h2>
              <ul className="mt-3 space-y-3">
                {s.byReason.map((r) => (
                  <li key={r.reason} className="text-sm">
                    <div className="flex justify-between"><span>{r.reason}</span><span className="text-zinc-400">{r.hit === null ? "no calls" : `${r.hit.toFixed(0)}% · ${r.n}`}</span></div>
                    <div className="mt-1 h-2 rounded-full bg-zinc-800"><div className={"h-2 rounded-full " + ((r.hit ?? 0) >= 50 ? "bg-emerald-500" : "bg-rose-500")} style={{ width: (r.hit ?? 0) + "%" }} /></div>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
              <h2 className="text-lg font-semibold">You vs the crowd</h2>
              <p className="mt-1 text-xs text-zinc-500">Crowd = CMC Fear &amp; Greed when you called: Greed (≥55) says up, Fear (≤45) says down.</p>
              {s.crowd.n === 0 ? <p className="mt-3 text-sm text-zinc-400">Settle a call made in Greed or Fear to compare.</p> : (
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <Stat label="You" value={`${s.crowd.youWins}/${s.crowd.n}`} sub="same calls" />
                  <Stat label="Crowd" value={`${s.crowd.crowdWins}/${s.crowd.n}`} sub="would have won" />
                </div>
              )}
              {s.crowd.n > 0 && <p className="mt-3 text-sm font-medium">{s.crowd.youWins > s.crowd.crowdWins ? "You beat the crowd." : s.crowd.youWins < s.crowd.crowdWins ? "The crowd beat you." : "Tied with the crowd."}</p>}
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Settled calls</h2>
              {calls.length === 0 && <button onClick={() => setCalls(demoHistory())} className="rounded-lg border border-zinc-700 px-3 py-2 text-xs text-zinc-300 hover:bg-zinc-800">Load sample history</button>}
            </div>
            {done.length === 0 ? <p className="mt-3 text-sm text-zinc-400">Nothing settled yet. Try the 30 sec window.</p> : (
              <ul className="mt-3 divide-y divide-zinc-800">
                {done.slice(0, 20).map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                    <span><b>{c.symbol}</b> {c.dir === "up" ? "▲" : "▼"} ${fmt(c.entry)} → ${fmt(c.exit!)} <span className="text-zinc-500">· {c.reason}</span></span>
                    <span className="flex items-center gap-2">
                      <span className="text-xs text-zinc-500">crowd: {c.crowd === "neutral" ? "no call" : c.crowdWon ? "won" : "lost"}</span>
                      <span className={"rounded-full px-2 py-0.5 text-xs font-bold " + (c.result === "win" ? "bg-emerald-500/20 text-emerald-300" : c.result === "loss" ? "bg-rose-500/20 text-rose-300" : "bg-zinc-700 text-zinc-300")}>{c.result!.toUpperCase()}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      <section className="mt-6 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
        <button onClick={() => setShowApi((v) => !v)} aria-expanded={showApi} className="flex w-full items-center justify-between text-left text-lg font-semibold">
          Show the API call <span className="text-zinc-400">{showApi ? "–" : "+"}</span>
        </button>
        {showApi && (
          <div className="mt-4" data-testid="api-panel">
            {!cur ? <p className="text-sm text-zinc-400">No calls yet.</p> : (
              <>
                <div className="flex flex-wrap gap-2">
                  {log.map((l, i) => (
                    <button key={l.at + l.label + i} onClick={() => setSel(i)} aria-pressed={sel === i} className={"rounded-full border px-3 py-1 text-xs " + (sel === i ? "border-emerald-400 text-emerald-200" : "border-zinc-700 text-zinc-400")}>{l.label}{i === 0 ? " (latest)" : ""}</button>
                  ))}
                </div>
                {cur.upstreamError && <p role="status" className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2 text-xs text-amber-200">CoinMarketCap answered: {cur.upstreamError}. Showing sample data instead.</p>}
                <p className="mt-3 text-xs uppercase tracking-wide text-zinc-500">Request {cur.mode === "sample" && !cur.upstreamError && "· SAMPLE DATA, no live request was made"}</p>
                <pre className="mt-1 overflow-x-auto rounded-lg bg-black p-3 text-xs text-emerald-200">{`${cur.request.method} ${cur.request.url}\n${Object.entries(cur.request.params).map(([k, v]) => `  ?${k}=${v}`).join("\n")}\n${Object.entries(cur.request.headers).map(([k, v]) => `${k}: ${v}`).join("\n")}`}</pre>
                <p className="mt-3 text-xs uppercase tracking-wide text-zinc-500">Raw JSON response</p>
                <pre className="mt-1 max-h-72 overflow-auto rounded-lg bg-black p-3 text-xs text-zinc-300">{JSON.stringify(cur.response, null, 2)}</pre>
              </>
            )}
          </div>
        )}
      </section>

      <footer className="mt-8 text-center text-xs text-zinc-600">Not financial advice. Calls are stored only in this browser. Prices by CoinMarketCap.</footer>
    </main>
  );
}

function trim(r: unknown) {
  const s = JSON.stringify(r);
  return s.length > 6000 ? { truncated: "response trimmed for local storage" } : r;
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-xl bg-zinc-950 p-3 sm:p-4">
      <p className="text-xs text-zinc-500">{label}</p>
      <p className="mt-1 text-2xl font-bold sm:text-3xl">{value}</p>
      <p className="text-xs text-zinc-500">{sub}</p>
    </div>
  );
}
