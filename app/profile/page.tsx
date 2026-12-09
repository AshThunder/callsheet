"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/social/auth-provider";

/** /profile redirects to your public profile, or to sign-in. */
export default function MyProfile() {
  const { ready, user, profile } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!ready) return;
    router.replace(user && profile ? "/u/" + profile.username : "/auth/sign-in?next=/profile");
  }, [ready, user, profile, router]);
  return <main className="flex-1 p-8 text-sm text-muted-foreground">Loading…</main>;
}
