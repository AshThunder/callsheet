"use client";

import Link from "next/link";
import { LogIn, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabaseEnabled } from "@/lib/supabase/client";
import { displayName } from "@/lib/supabase/types";
import { useAuth } from "./auth-provider";
import { Avatar } from "./avatar";

/** Header account slot: Sign in when signed out, avatar + sign out when signed in. */
export function AccountSlot() {
  const { ready, user, profile, signOut } = useAuth();
  if (!supabaseEnabled) return null;
  if (!ready) return <span className="h-11 w-24" aria-hidden />;
  if (!user)
    return <Button render={<Link href="/auth/sign-in" />} nativeButton={false} variant="outline" className="h-11 px-4"><LogIn aria-hidden />Sign in</Button>;
  return (
    <div className="flex items-center gap-1">
      <Link href={profile ? "/u/" + profile.username : "/profile"} className="flex min-h-11 items-center gap-2 rounded-lg px-2 hover:bg-muted" aria-label="Your profile">
        <Avatar name={displayName(profile)} /><span className="hidden max-w-32 truncate text-sm lg:inline">{displayName(profile)}</span>
      </Link>
      <Button variant="ghost" size="icon" className="size-11" onClick={signOut} aria-label="Sign out"><LogOut aria-hidden /></Button>
    </div>
  );
}
