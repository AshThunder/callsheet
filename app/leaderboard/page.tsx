"use client";

import { useAuth } from "@/components/social/auth-provider";
import { LeaderboardCard } from "@/components/social/leaderboard-card";
import { SignedOut } from "@/components/social/signed-out";

export default function LeaderboardPage() {
  const { ready, user } = useAuth();
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-4 px-4 py-6 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight">Leaderboard</h1>
      {!ready ? null : user ? <LeaderboardCard me={user.id} /> : <SignedOut what="how you rank against your friends" />}
    </main>
  );
}
