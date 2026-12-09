import { Home, LogIn, Rss, Target, User, Users } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV = [
  { label: "Home", icon: Home, href: "/", ready: true },
  { label: "Feed", icon: Rss, href: "/feed", ready: false },
  { label: "Friends", icon: Users, href: "/friends", ready: false },
  { label: "Profile", icon: User, href: "/u/me", ready: false },
] as const;

/**
 * App shell header. Feed/Friends/Profile and Sign in are placeholders for the
 * upcoming Supabase social layer; the account slot will hold an avatar menu once signed in.
 */
export function SiteHeader({ status }: { status?: ReactNode }) {
  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-3 px-4 sm:px-6">
        <Link href="/" className="flex min-h-11 items-center gap-2 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <span className="grid size-8 place-items-center rounded-lg bg-primary/15 text-primary"><Target className="size-4" aria-hidden /></span>
          <span className="text-lg font-semibold tracking-tight">Call<span className="text-primary">Sheet</span></span>
        </Link>
        <nav aria-label="Main" className="ml-4 hidden items-center gap-1 md:flex">
          {NAV.map((n) => <NavItem key={n.label} {...n} />)}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <div className="hidden lg:block">{status}</div>
          <Button variant="outline" className="h-11 px-4" disabled title="Accounts are coming soon">
            <LogIn aria-hidden /> Sign in
          </Button>
        </div>
      </div>
      <nav aria-label="Main mobile" className="mx-auto grid max-w-6xl grid-cols-4 border-t px-2 md:hidden">
        {NAV.map((n) => <NavItem key={n.label} {...n} compact />)}
      </nav>
    </header>
  );
}

function NavItem({ label, icon: Icon, href, ready, compact }: (typeof NAV)[number] & { compact?: boolean }) {
  const cls = cn(
    "flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
    compact && "flex-col gap-0.5 py-1 text-xs",
    label === "Home" ? "text-foreground" : "text-muted-foreground",
  );
  if (!ready)
    return (
      <span className={cn(cls, "cursor-not-allowed opacity-60")} aria-disabled="true" title={label + " – coming soon"}>
        <Icon className="size-4" aria-hidden />{label}
      </span>
    );
  return <Link href={href} className={cn(cls, "bg-muted/60")} aria-current="page"><Icon className="size-4" aria-hidden />{label}</Link>;
}
