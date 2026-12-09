"use client";

import { ChevronDown, Code2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { ApiRecord } from "@/lib/cmc";
import { cn } from "@/lib/utils";

export type Rec = ApiRecord & { label: string; at: number };

export function ApiPanel({ log, open, onOpenChange, sel, onSel }: { log: Rec[]; open: boolean; onOpenChange: (o: boolean) => void; sel: number; onSel: (i: number) => void }) {
  const cur = log[Math.min(sel, Math.max(log.length - 1, 0))];
  return (
    <Card className="gap-0 p-0">
      <Collapsible open={open} onOpenChange={onOpenChange}>
        <CollapsibleTrigger className="flex min-h-14 w-full items-center gap-3 rounded-xl px-5 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <Code2 className="size-5 text-primary" aria-hidden />
          <span className="flex-1">
            <span className="block font-semibold">Show the API call</span>
            <span className="block text-xs text-muted-foreground">The exact CoinMarketCap request (key redacted) and raw JSON behind every number.</span>
          </span>
          <ChevronDown className={cn("size-5 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="border-t px-5 pt-4 pb-5" data-testid="api-panel">
            {!cur ? <p className="text-sm text-muted-foreground">No API calls yet. They appear here as the app talks to CoinMarketCap.</p> : (
              <>
                <div className="flex flex-wrap gap-2" role="group" aria-label="API call history">
                  {log.map((l, i) => (
                    <button key={l.at + l.label + i} onClick={() => onSel(i)} aria-pressed={sel === i}
                      className={cn("min-h-9 rounded-full border px-3 text-xs transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50", sel === i ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted")}>
                      {l.label}{i === 0 ? " · latest" : ""}
                    </button>
                  ))}
                </div>
                {cur.upstreamError && <p role="status" className="mt-3 rounded-lg border border-warn/40 bg-warn/10 p-2 text-xs text-warn">CoinMarketCap answered: {cur.upstreamError}. Showing sample data instead.</p>}
                <div className="mt-4 flex items-center gap-2">
                  <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Request</p>
                  <Badge variant={cur.mode === "live" ? "default" : "outline"}>{cur.mode === "live" ? "LIVE" : "SAMPLE"}</Badge>
                </div>
                <pre className="mt-2 overflow-x-auto rounded-lg border bg-background p-3 font-mono text-xs leading-relaxed text-primary">{`${cur.request.method} ${cur.request.url}\n${Object.entries(cur.request.params).map(([k, v]) => `  ?${k}=${v}`).join("\n")}\n${Object.entries(cur.request.headers).map(([k, v]) => `${k}: ${v}`).join("\n")}`}</pre>
                <p className="mt-4 text-xs font-medium tracking-wide text-muted-foreground uppercase">Raw JSON response</p>
                <pre className="mt-2 max-h-80 overflow-auto rounded-lg border bg-background p-3 font-mono text-xs leading-relaxed text-foreground/85">{JSON.stringify(cur.response, null, 2)}</pre>
              </>
            )}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}
