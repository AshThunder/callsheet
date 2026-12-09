import { ArrowDown, ArrowUp } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { fmt } from "@/lib/format";
import type { CallRow, Profile } from "@/lib/supabase/types";
import { displayName } from "@/lib/supabase/types";
import { cn } from "@/lib/utils";
import { Avatar } from "./avatar";

const WIN: Record<number, string> = { 30000: "30s", 300000: "5m", 3600000: "1h", 86400000: "24h" };

function ago(iso: string) {
  const s = Math.max(1, Math.round((Date.now() - Date.parse(iso)) / 1000));
  return s < 60 ? s + "s ago" : s < 3600 ? Math.round(s / 60) + "m ago" : s < 86400 ? Math.round(s / 3600) + "h ago" : Math.round(s / 86400) + "d ago";
}

export function CallRowItem({ c, who }: { c: CallRow; who?: Pick<Profile, "username" | "display_name" | "is_demo"> | null }) {
  const open = !c.result;
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
      <span className="flex min-w-0 flex-wrap items-center gap-2">
        {who && (
          <Link href={"/u/" + who.username} className="flex items-center gap-2 font-medium hover:underline">
            <Avatar name={displayName(who)} className="size-7" />{displayName(who)}
            {who.is_demo && <Badge variant="outline" className="text-[10px]">demo</Badge>}
          </Link>
        )}
        <span className={cn("grid size-6 shrink-0 place-items-center rounded-md", c.direction === "up" ? "bg-up/15 text-up" : "bg-down/15 text-down")}>
          {c.direction === "up" ? <ArrowUp className="size-3.5" aria-label="up" /> : <ArrowDown className="size-3.5" aria-label="down" />}
        </span>
        <b>{c.symbol}</b>
        <span className="num text-muted-foreground">${fmt(c.entry_price)}{c.exit_price != null && <> → ${fmt(c.exit_price)}</>} · {WIN[c.window_ms] ?? ""} · {c.reason}</span>
      </span>
      <span className="ml-auto flex shrink-0 items-center gap-2">
        <span className="text-xs text-muted-foreground">{ago(c.entry_at)}</span>
        <Badge className={cn(open ? "bg-muted text-muted-foreground" : c.result === "win" ? "bg-up/15 text-up" : c.result === "loss" ? "bg-down/15 text-down" : "bg-muted")}>{open ? "OPEN" : c.result!.toUpperCase()}</Badge>
      </span>
    </li>
  );
}
