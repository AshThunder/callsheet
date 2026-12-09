"use client";

import { Home, Rss, Target, Trophy, User, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AccountSlot } from "@/components/social/account-slot";
import { cn } from "@/lib/utils";

const NAV = [
  { label: "Home", icon: Home, href: "/" },
  { label: "Feed", icon: Rss, href: "/feed" },
  { label: "Friends", icon: Users, href: "/friends" },
  { label: "Leaders", icon: Trophy, href: "/leaderboard" },
  { label: "Profile", icon: User, href: "/profile" },
] as const;

/** App shell header: brand, main nav, CMC status, and the account slot (Sign in / avatar). */
export function SiteHeader({ status }: { status?: ReactNode }) {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : href === "/profile" ? path === "/profile" || path.startsWith("/u/") : path.startsWith(href));
  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-3 px-4 sm:px-6">
        <Link href="/" className="flex min-h-11 items-center gap-2 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <span className="grid size-8 place-items-center rounded-lg bg-primary/15 text-primary"><Target className="size-4" aria-hidden /></span>
          <span className="text-lg font-semibold tracking-tight">Call<span className="text-primary">Sheet</span></span>
        </Link>
        <nav aria-label="Main" className="ml-4 hidden items-center gap-1 md:flex">
          {NAV.map((n) => <NavItem key={n.label} {...n} active={active(n.href)} />)}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <div className="hidden lg:block">{status}</div>
          <AccountSlot />
        </div>
      </div>
      <nav aria-label="Main mobile" className="mx-auto grid max-w-6xl grid-cols-5 border-t px-2 md:hidden">
        {NAV.map((n) => <NavItem key={n.label} {...n} active={active(n.href)} compact />)}
      </nav>
    </header>
  );
}

function NavItem({ label, icon: Icon, href, active, compact }: (typeof NAV)[number] & { active: boolean; compact?: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
        compact && "flex-col gap-0.5 px-1 py-1 text-xs",
        active && "bg-muted/60 text-foreground",
      )}
    >
      <Icon className="size-4" aria-hidden />{label}
    </Link>
  );
}
