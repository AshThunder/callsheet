"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Clock, Loader2, Users } from "lucide-react";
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
import { callStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/social/auth-provider";
import { ImportBanner } from "@/components/social/import-banner";
import { loadCloudCalls, markKnown, pushCalls } from "@/lib/supabase/cloud-calls";
import { SiteHeader } from "@/components/callsheet/site-header";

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
  const { ready: authReady, user } = useAuth();
  const [cloud, setCloud] = useState(false);
  const [localCalls, setLocalCalls] = useState<Call[]>([]);

  const addLog = useCallback((label: string, r: ApiRecord) => {
    setLog((l) => [{ mode: r.mode, request: r.request, response: r.response, upstreamError: r.upstreamError, label, at: Date.now() }, ...l].slice(0, 8));
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from the call store
    setCalls(callStore.loadCalls());
    setLog(callStore.loadApiLog());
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

  // signed in: calls live in Supabase (per-user rows); signed out: callStore (this browser)
  useEffect(() => {
    if (!authReady || !loaded) return;
    let off = false;
    (async () => {
      if (user) {
        try {
          const remote = await loadCloudCalls(user.id);
          if (off) return;
          markKnown(remote);
          const ids = new Set(remote.map((c) => c.id));
          setLocalCalls(callStore.loadCalls().filter((c) => !ids.has(c.id) && !c.id.startsWith("demo")));
          setCalls(remote); setCloud(true);
        } catch (e) { setErr((e as Error).message); }
      } else {
        setCloud(false); setLocalCalls([]);
        setCalls(callStore.loadCalls());
      }
    })();
    return () => { off = true; };
  }, [authReady, user, loaded]);

  async function importLocal(ls: Call[]) {
    if (!user) return;
    await pushCalls(user.id, ls);
    callStore.saveCalls([]);
    const remote = await loadCloudCalls(user.id);
    markKnown(remote); setCalls(remote); setLocalCalls([]);
  }

  useEffect(() => {
    if (!loaded) return;
    if (cloud && user) pushCalls(user.id, calls).catch((e) => setErr((e as Error).message));
    else if (!user) callStore.saveCalls(calls);
    callStore.saveApiLog(log);
  }, [calls, log, loaded, cloud, user]);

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

  const status = (
        <div className="flex items-center gap-2">
          {mode === null && <Badge variant="outline"><Loader2 className="animate-spin" aria-hidden />Connecting to CoinMarketCap</Badge>}
          {mode === "sample" && <Badge variant="outline" className="border-warn/50 text-warn">{upErr ? "Sample data – CMC unavailable" : "Sample data – no API key"}</Badge>}
          {mode === "live" && <Badge variant="outline" className="border-primary/50 text-primary"><span className="size-1.5 rounded-full bg-primary motion-safe:animate-pulse" aria-hidden />Live CoinMarketCap data</Badge>}
        </div>
  );

  return (
    <>
    <SiteHeader status={status} />
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 sm:py-8">
      <div className="mb-4 lg:hidden">{status}</div>
      <ImportBanner local={localCalls} onImport={importLocal} />

      <section aria-label="Scoreboard and market mood" className="grid gap-8 pb-8 lg:grid-cols-[1fr_17rem] lg:gap-12">
        <div>
          <p className="text-sm text-muted-foreground">Log the call, settle it on live prices, and see whether you beat a coin flip.</p>
          {delta === null ? (
            <h1 className="font-display mt-3 max-w-[18ch] text-4xl leading-[1.05] font-medium sm:text-6xl">Nothing on the sheet yet.</h1>
          ) : (
            <h1 data-testid="headline" className="font-display mt-3 max-w-[20ch] text-4xl leading-[1.05] font-medium sm:text-6xl">
              {delta > 0 ? `You're beating the coin flip by +${delta.toFixed(0)} pts` : delta < 0 ? `The coin flip is beating you by ${Math.abs(delta).toFixed(0)} pts` : "You're level with the coin flip"}
            </h1>
          )}
          {delta === null && <p className="mt-3 max-w-[52ch] text-muted-foreground">Make a call below. Once a few settle, your hit rate shows up here against the 50% a coin flip gets you.</p>}

          <div className="mt-8 pt-5" role="img" aria-label={s.hit === null ? "No settled calls yet" : `Hit rate ${s.hit.toFixed(0)}% against a 50% coin flip`}>
            <div className="relative h-2 rounded-full bg-muted">
              {s.hit !== null && (
                <div className={cn("absolute inset-y-0 transition-[left,width] duration-700 ease-out", s.hit >= 50 ? "rounded-r-full bg-up" : "rounded-l-full bg-down")}
                  style={{ left: Math.min(50, s.hit) + "%", width: Math.abs(s.hit - 50) + "%" }} />
              )}
              <div className="absolute -top-2 left-1/2 h-6 w-px bg-foreground/70" />
              {s.hit !== null && (
                <div className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-foreground bg-background transition-[left] duration-700 ease-out" style={{ left: s.hit + "%" }} />
              )}
            </div>
            <div className="num mt-3 flex justify-between text-xs text-muted-foreground"><span>0%</span><span className="-ml-6">50% = coin flip</span><span>100%</span></div>
          </div>

          <div className="mt-6 grid grid-cols-3 divide-x divide-border border-y">
            <Stat label="Hit rate" value={s.hit === null ? "–" : s.hit.toFixed(0) + "%"} sub="coin flip is 50%" first />
            <Stat label="Streak" value={String(s.streak)} sub={s.streak === 1 ? "win in a row" : "wins in a row"} />
            <Stat label="Settled" value={`${s.wins}/${s.n}`} sub="wins of calls" />
          </div>
        </div>
        <aside aria-label="Market mood" className="h-fit rounded-lg border bg-card p-5">
          <h2 className="font-display text-lg font-medium">Crowd mood</h2>
          <p className="text-sm text-muted-foreground">CMC Fear &amp; Greed index</p>
          <div className="mt-4"><FngGauge value={fng?.value ?? null} label={fng?.classification} /></div>
          <p className="mt-3 text-center text-sm text-muted-foreground">{fng ? (crowdFrom(fng.value) === "neutral" ? "The crowd has no call right now." : `The crowd is calling ${crowdFrom(fng.value).toUpperCase()}.`) : "Loading…"}</p>
        </aside>
      </section>

      <Ticker coins={coins} />

      <div className="mt-8 grid gap-6 lg:grid-cols-5">
        <Card className="h-fit lg:col-span-2" aria-labelledby="make-call">
          <CardHeader>
            <CardTitle id="make-call" className="text-xl">Make a call</CardTitle>
            <CardDescription>Your entry price is the live CoinMarketCap price at the moment you tap.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <label className="text-sm text-muted-foreground" htmlFor="coin">Coin</label>
              <div className="mt-1.5"><CoinPicker coins={coins} value={coinId} onChange={setCoinId} /></div>
              {coin && <p className="num mt-1.5 font-mono text-xs text-muted-foreground">Last ${fmt(coin.price)} · 24h <span className={coin.change24h >= 0 ? "text-up" : "text-down"}>{coin.change24h.toFixed(2)}%</span></p>}
            </div>
            <div>
              <p id="win-label" className="text-sm text-muted-foreground">Window</p>
              <ToggleGroup aria-labelledby="win-label" variant="outline" spacing={0} value={[String(winMs)]} onValueChange={(v) => { if (v[0]) setWinMs(Number(v[0])); }} className="mt-1.5 grid w-full grid-cols-4">
                {WINDOWS.map((w) => (
                  <ToggleGroupItem key={w.ms} value={String(w.ms)} aria-label={WIN_SHORT[w.ms] + " – " + w.label} className="h-11 data-pressed:bg-primary/15 data-pressed:text-foreground">{WIN_SHORT[w.ms]}</ToggleGroupItem>
                ))}
              </ToggleGroup>
              <p className="mt-1.5 text-xs text-muted-foreground">{WINDOWS.find((w) => w.ms === winMs)?.label}</p>
            </div>
            <div>
              <p id="reason-label" className="text-sm text-muted-foreground">Why?</p>
              <div className="mt-1.5 flex flex-wrap gap-2" role="group" aria-labelledby="reason-label">
                {REASONS.map((r) => (
                  <button key={r} onClick={() => setReason(r)} aria-pressed={reason === r}
                    className={cn("min-h-11 rounded-md border px-4 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50", reason === r ? "border-primary bg-primary/15 text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>{r}</button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Button disabled={busy || !coin} onClick={() => place("up")} className="call-btn h-16 rounded-lg bg-up text-lg font-bold tracking-wide text-primary-foreground hover:bg-up">
                {busy ? <Loader2 className="animate-spin" aria-hidden /> : <ArrowUp className="size-6" strokeWidth={2.5} aria-hidden />} UP
              </Button>
              <Button disabled={busy || !coin} onClick={() => place("down")} className="call-btn h-16 rounded-lg bg-down text-lg font-bold tracking-wide text-primary-foreground hover:bg-down">
                {busy ? <Loader2 className="animate-spin" aria-hidden /> : <ArrowDown className="size-6" strokeWidth={2.5} aria-hidden />} DOWN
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
              {open.length === 0 ? <p className="text-sm text-muted-foreground">No open calls. Pick a coin and tap UP or DOWN. A 30s window settles fastest.</p> : (
                <ul className="space-y-2">
                  {open.map((c) => {
                    const pct = Math.min(100, Math.max(0, ((now - c.createdAt) / c.windowMs) * 100));
                    return (
                      <li key={c.id} className="rounded-lg border bg-background/60 p-3">
                        <div className="flex items-center justify-between gap-2 text-sm">
                          <span className="flex min-w-0 items-center gap-2">
                            <DirIcon dir={c.dir} />
                            <b>{c.symbol}</b>
                            <span className="num truncate font-mono text-[13px] text-muted-foreground">from ${fmt(c.entry)} · {c.reason}</span>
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
              <CardHeader><CardTitle className="text-lg">Hit rate by reason</CardTitle><CardDescription>Which instinct pays off for you.</CardDescription></CardHeader>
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
                      <Stat first label="You" value={`${s.crowd.youWins}/${s.crowd.n}`} sub="same calls" />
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
              {calls.length === 0 && !user && <Button variant="outline" className="h-11" onClick={() => setCalls(demoHistory())}>Load sample history</Button>}
            </CardHeader>
            <CardContent>
              {done.length === 0 ? <p className="text-sm text-muted-foreground">Nothing settled yet. Use a 30s window, or load sample history to see how this looks.</p> : (
                <ul className="divide-y">
                  {done.slice(0, 20).map((c) => (
                    <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                      <span className="flex min-w-0 items-center gap-2"><DirIcon dir={c.dir} /><b>{c.symbol}</b><span className="num font-mono text-[13px] text-muted-foreground">${fmt(c.entry)} → ${fmt(c.exit!)} · {c.reason}</span></span>
                      <span className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">crowd {c.crowd === "neutral" ? "had no call" : c.crowdWon ? "won" : "lost"}</span>
                        <span className={cn("w-12 text-right font-medium", c.result === "win" ? "text-up" : c.result === "loss" ? "text-down" : "text-muted-foreground")}>{c.result === "win" ? "Win" : c.result === "loss" ? "Loss" : "Tie"}</span>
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

      <footer className="mt-8 text-center text-xs text-muted-foreground">Not financial advice. {user ? "Your calls are saved to your CallSheet account." : "Signed out: calls are stored only in this browser."} Prices and Fear &amp; Greed by CoinMarketCap.</footer>
    </main>
    </>
  );
}

function DirIcon({ dir }: { dir: Dir }) {
  return dir === "up"
    ? <span className="grid size-6 shrink-0 place-items-center rounded-md bg-up/15 text-up"><ArrowUp className="size-3.5" aria-label="up" /></span>
    : <span className="grid size-6 shrink-0 place-items-center rounded-md bg-down/15 text-down"><ArrowDown className="size-3.5" aria-label="down" /></span>;
}

function Stat({ label, value, sub, first }: { label: string; value: string; sub: string; first?: boolean }) {
  return (
    <div className={cn("py-4 pr-3 pl-4 sm:pl-6", first && "pl-0 sm:pl-0")}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="font-display num mt-1 text-3xl leading-none font-medium sm:text-5xl">{value}</p>
      <p className="mt-2 text-xs text-muted-foreground">{sub}</p>
    </div>
  );
}
