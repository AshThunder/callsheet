"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Clock, Flame, History, Loader2, Target, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ApiPanel, type Rec } from "@/components/callsheet/api-panel";
import { CoinPicker } from "@/components/callsheet/coin-picker";
import { FngGauge } from "@/components/callsheet/fng-gauge";
import { Ticker } from "@/components/callsheet/ticker";
import { REASONS, WINDOWS, crowdFrom, settle, stats, type Call, type Dir, type Reason } from "@/lib/calls";
import type { ApiRecord, Coin } from "@/lib/cmc";
import { dur, fmt } from "@/lib/format";
import { cn } from "@/lib/utils";

const KEY = "callsheet.calls.v1";
const LOGKEY = "callsheet.api.v1";
const WIN_SHORT: Record<number, string> = { 30000: "30s", 300000: "5m", 3600000: "1h", 86400000: "24h" };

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
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from localStorage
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

  // eslint-disable-next-line react-hooks/set-state-in-effect -- start the 1s clock after mount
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

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 sm:py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-xl bg-primary/15 text-primary"><Target className="size-5" aria-hidden /></div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Call<span className="text-primary">Sheet</span></h1>
            <p className="text-sm text-muted-foreground">Log the call. Settle on live prices. Beat the coin flip.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {mode === null && <Badge variant="outline"><Loader2 className="animate-spin" aria-hidden />Connecting to CoinMarketCap</Badge>}
          {mode === "sample" && <Badge variant="outline" className="border-warn/50 text-warn">{upErr ? "Sample data – CMC unavailable" : "Sample data – no API key"}</Badge>}
          {mode === "live" && <Badge variant="outline" className="border-primary/50 text-primary"><span className="size-1.5 rounded-full bg-primary motion-safe:animate-pulse" aria-hidden />Live CoinMarketCap data</Badge>}
        </div>
      </header>

      <section aria-label="Scoreboard and market mood" className="mt-5 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardDescription>Your scoreboard</CardDescription>
            {delta === null ? (
              <CardTitle className="text-2xl leading-tight font-semibold sm:text-4xl">Make your first call. <span className="text-muted-foreground">Can you beat a coin flip?</span></CardTitle>
            ) : (
              <CardTitle data-testid="headline" className={cn("text-2xl leading-tight font-semibold sm:text-4xl", delta > 0 ? "text-up" : delta < 0 ? "text-down" : "")}>
                {delta > 0 ? `You're beating the coin flip by +${delta.toFixed(0)} pts` : delta < 0 ? `The coin flip is beating you by ${Math.abs(delta).toFixed(0)} pts` : "You're level with the coin flip"}
              </CardTitle>
            )}
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-3">
              <Stat icon={<Target aria-hidden />} label="Hit rate" value={s.hit === null ? "–" : s.hit.toFixed(0) + "%"} sub="coin flip = 50%" />
              <Stat icon={<Flame aria-hidden />} label="Streak" value={String(s.streak)} sub={s.streak === 1 ? "win in a row" : "wins in a row"} />
              <Stat icon={<History aria-hidden />} label="Settled" value={`${s.wins}/${s.n}`} sub="wins / calls" />
            </div>
            <div className="relative mt-5 h-2.5 rounded-full bg-muted" role="img" aria-label={s.hit === null ? "No settled calls yet" : `Hit rate ${s.hit.toFixed(0)}% against a 50% coin flip`}>
              {s.hit !== null && <div className={cn("h-full rounded-full transition-[width] duration-500", s.hit >= 50 ? "bg-up" : "bg-down")} style={{ width: s.hit + "%" }} />}
              <div className="absolute -top-1.5 left-1/2 h-5.5 w-0.5 rounded bg-foreground" />
              <span className="absolute top-4 left-1/2 -translate-x-1/2 text-[11px] text-muted-foreground">50%</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>The crowd right now</CardDescription>
            <CardTitle>CMC Fear &amp; Greed</CardTitle>
          </CardHeader>
          <CardContent>
            <FngGauge value={fng?.value ?? null} label={fng?.classification} />
            <p className="mt-2 text-center text-xs text-muted-foreground">{fng ? (crowdFrom(fng.value) === "neutral" ? "Crowd has no call (neutral)" : `Crowd is calling ${crowdFrom(fng.value).toUpperCase()}`) : "Loading…"}</p>
          </CardContent>
        </Card>
      </section>

      <div className="mt-4"><Ticker coins={coins} /></div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Card className="h-fit lg:col-span-2" aria-labelledby="make-call">
          <CardHeader>
            <CardTitle id="make-call" className="text-lg">Make a call</CardTitle>
            <CardDescription>The live CoinMarketCap price locks when you tap.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <label className="text-sm text-muted-foreground" htmlFor="coin">Coin</label>
              <div className="mt-1.5"><CoinPicker coins={coins} value={coinId} onChange={setCoinId} /></div>
              {coin && <p className="num mt-1.5 text-xs text-muted-foreground">Last ${fmt(coin.price)} · 24h <span className={coin.change24h >= 0 ? "text-up" : "text-down"}>{coin.change24h.toFixed(2)}%</span></p>}
            </div>
            <div>
              <p id="win-label" className="text-sm text-muted-foreground">Window</p>
              <ToggleGroup aria-labelledby="win-label" variant="outline" spacing={0} value={[String(winMs)]} onValueChange={(v) => { if (v[0]) setWinMs(Number(v[0])); }} className="mt-1.5 grid w-full grid-cols-4">
                {WINDOWS.map((w) => (
                  <ToggleGroupItem key={w.ms} value={String(w.ms)} aria-label={WIN_SHORT[w.ms] + " – " + w.label} className="h-11 data-pressed:bg-primary/15 data-pressed:text-primary">{WIN_SHORT[w.ms]}</ToggleGroupItem>
                ))}
              </ToggleGroup>
              <p className="mt-1.5 text-xs text-muted-foreground">{WINDOWS.find((w) => w.ms === winMs)?.label}</p>
            </div>
            <div>
              <p id="reason-label" className="text-sm text-muted-foreground">Why?</p>
              <div className="mt-1.5 flex flex-wrap gap-2" role="group" aria-labelledby="reason-label">
                {REASONS.map((r) => (
                  <button key={r} onClick={() => setReason(r)} aria-pressed={reason === r}
                    className={cn("min-h-11 rounded-full border px-4 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50", reason === r ? "border-primary bg-primary/15 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>{r}</button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Button disabled={busy || !coin} onClick={() => place("up")} className="h-14 rounded-xl bg-up text-base font-semibold text-primary-foreground hover:bg-up/85">
                {busy ? <Loader2 className="animate-spin" aria-hidden /> : <ArrowUp className="size-5" aria-hidden />} UP
              </Button>
              <Button disabled={busy || !coin} onClick={() => place("down")} className="h-14 rounded-xl bg-down text-base font-semibold text-primary-foreground hover:bg-down/85">
                {busy ? <Loader2 className="animate-spin" aria-hidden /> : <ArrowDown className="size-5" aria-hidden />} DOWN
              </Button>
            </div>
            {err && <p role="alert" className="rounded-lg border border-down/40 bg-down/10 p-3 text-sm text-down">Couldn&apos;t reach CoinMarketCap: {err}. Try again in a moment.</p>}
          </CardContent>
        </Card>

        <section aria-label="Calls and stats" className="space-y-4 lg:col-span-3">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg"><Clock className="size-4 text-primary" aria-hidden />Open calls {open.length > 0 && <Badge variant="secondary">{open.length}</Badge>}</CardTitle>
            </CardHeader>
            <CardContent>
              {open.length === 0 ? <p className="text-sm text-muted-foreground">No open calls. Pick a coin and tap UP or DOWN. The 30s window settles fastest.</p> : (
                <ul className="space-y-2">
                  {open.map((c) => {
                    const pct = Math.min(100, Math.max(0, ((now - c.createdAt) / c.windowMs) * 100));
                    return (
                      <li key={c.id} className="rounded-lg border bg-background/60 p-3">
                        <div className="flex items-center justify-between gap-2 text-sm">
                          <span className="flex min-w-0 items-center gap-2">
                            <DirIcon dir={c.dir} />
                            <b>{c.symbol}</b>
                            <span className="num truncate text-muted-foreground">from ${fmt(c.entry)} · {c.reason}</span>
                          </span>
                          <span className="num shrink-0 font-mono text-warn">{c.settleAt <= now ? "settling…" : dur(c.settleAt - now)}</span>
                        </div>
                        <div className="mt-2 h-1 overflow-hidden rounded-full bg-muted" aria-hidden><div className="h-full bg-warn transition-[width] duration-1000 ease-linear" style={{ width: pct + "%" }} /></div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="text-lg">Hit rate by reason</CardTitle><CardDescription>Which instinct actually pays?</CardDescription></CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {s.byReason.map((r) => (
                    <li key={r.reason} className="text-sm">
                      <div className="flex justify-between"><span>{r.reason}</span><span className="num text-muted-foreground">{r.hit === null ? "no calls" : `${r.hit.toFixed(0)}% · ${r.n}`}</span></div>
                      <div className="mt-1.5 h-1.5 rounded-full bg-muted"><div className={cn("h-full rounded-full transition-[width] duration-500", (r.hit ?? 0) >= 50 ? "bg-up" : "bg-down")} style={{ width: (r.hit ?? 0) + "%" }} /></div>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2 text-lg"><Users className="size-4 text-primary" aria-hidden />You vs the crowd</CardTitle><CardDescription>Crowd = CMC Fear &amp; Greed when you called: Greed (≥55) says up, Fear (≤45) says down.</CardDescription></CardHeader>
              <CardContent>
                {s.crowd.n === 0 ? <p className="text-sm text-muted-foreground">Settle a call made in Greed or Fear to compare.</p> : (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <Stat label="You" value={`${s.crowd.youWins}/${s.crowd.n}`} sub="same calls" />
                      <Stat label="Crowd" value={`${s.crowd.crowdWins}/${s.crowd.n}`} sub="would have won" />
                    </div>
                    <p className="mt-3 text-sm font-medium">{s.crowd.youWins > s.crowd.crowdWins ? "You beat the crowd." : s.crowd.youWins < s.crowd.crowdWins ? "The crowd beat you." : "Tied with the crowd."}</p>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">Settled calls</CardTitle>
              {calls.length === 0 && <Button variant="outline" className="h-11" onClick={() => setCalls(demoHistory())}>Load sample history</Button>}
            </CardHeader>
            <CardContent>
              {done.length === 0 ? <p className="text-sm text-muted-foreground">Nothing settled yet. Try the 30s window, or load sample history to look around.</p> : (
                <ul className="divide-y">
                  {done.slice(0, 20).map((c) => (
                    <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                      <span className="flex min-w-0 items-center gap-2"><DirIcon dir={c.dir} /><b>{c.symbol}</b><span className="num text-muted-foreground">${fmt(c.entry)} → ${fmt(c.exit!)} · {c.reason}</span></span>
                      <span className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">crowd {c.crowd === "neutral" ? "had no call" : c.crowdWon ? "won" : "lost"}</span>
                        <Badge className={cn(c.result === "win" ? "bg-up/15 text-up" : c.result === "loss" ? "bg-down/15 text-down" : "bg-muted text-muted-foreground")}>{c.result!.toUpperCase()}</Badge>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </section>
      </div>

      <div className="mt-4"><ApiPanel log={log} open={showApi} onOpenChange={setShowApi} sel={sel} onSel={setSel} /></div>

      <footer className="mt-8 text-center text-xs text-muted-foreground">Not financial advice. Calls are stored only in this browser. Prices and Fear &amp; Greed by CoinMarketCap.</footer>
    </main>
  );
}

function trim(r: unknown) {
  const s = JSON.stringify(r);
  return s.length > 6000 ? { truncated: "response trimmed for local storage" } : r;
}

function DirIcon({ dir }: { dir: Dir }) {
  return dir === "up"
    ? <span className="grid size-6 shrink-0 place-items-center rounded-md bg-up/15 text-up"><ArrowUp className="size-3.5" aria-label="up" /></span>
    : <span className="grid size-6 shrink-0 place-items-center rounded-md bg-down/15 text-down"><ArrowDown className="size-3.5" aria-label="down" /></span>;
}

function Stat({ label, value, sub, icon }: { label: string; value: string; sub: string; icon?: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-background/60 p-3 sm:p-4">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground [&_svg]:size-3.5">{icon}{label}</p>
      <p className="num mt-1 text-2xl font-semibold sm:text-3xl">{value}</p>
      <p className="text-xs text-muted-foreground">{sub}</p>
    </div>
  );
}
