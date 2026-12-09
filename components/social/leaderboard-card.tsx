"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { leaderboard, type BoardRow } from "@/lib/social";
import { displayName } from "@/lib/supabase/types";
import { Avatar } from "./avatar";

export function LeaderboardCard({ me }: { me: string }) {
  const [rows, setRows] = useState<BoardRow[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { leaderboard(me).then(setRows).catch((e) => setErr(e.message)); }, [me]);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg"><Trophy className="size-4 text-primary" aria-hidden />Friends leaderboard</CardTitle>
        <CardDescription>Ranked by hit rate (min 3 settled calls), then current streak. The coin flip is 50%.</CardDescription>
      </CardHeader>
      <CardContent>
        {err && <p role="alert" className="text-sm text-down">{err}</p>}
        {!rows ? <p className="text-sm text-muted-foreground">Loading…</p> : (
          <ol className="divide-y">
            {rows.map((r, i) => {
              const ranked = r.n >= 3;
              return (
                <li key={r.profile.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="num w-5 text-right text-muted-foreground">{ranked ? i + 1 : "–"}</span>
                    <Avatar name={displayName(r.profile)} />
                    <Link href={"/u/" + r.profile.username} className="truncate font-medium hover:underline">{displayName(r.profile)}</Link>
                    {r.profile.id === me && <Badge variant="outline">you</Badge>}
                    {r.profile.is_demo && <Badge variant="outline" className="text-[10px]">demo</Badge>}
                  </span>
                  <span className="num flex shrink-0 items-center gap-4 text-right">
                    <span><b className={ranked && r.hit !== null ? (r.hit >= 50 ? "text-up" : "text-down") : ""}>{ranked && r.hit !== null ? r.hit.toFixed(0) + "%" : "n/a"}</b><span className="block text-xs text-muted-foreground">{r.n} settled</span></span>
                    <span><b>{r.streak}</b><span className="block text-xs text-muted-foreground">streak</span></span>
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
