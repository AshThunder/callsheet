"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { googleEnabled, supabase, supabaseEnabled } from "@/lib/supabase/client";

export function SignInForm() {
  const params = useSearchParams();
  const next = params.get("next") ?? "/";
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [err, setErr] = useState<string | null>(params.get("error"));
  const redirectTo = () => window.location.origin + "/auth/callback?next=" + encodeURIComponent(next);

  async function magic(e: React.FormEvent) {
    e.preventDefault(); setErr(null); setState("sending");
    const { error } = await supabase().auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo() } });
    if (error) { setErr(error.message); setState("idle"); } else setState("sent");
  }
  async function google() {
    const { error } = await supabase().auth.signInWithOAuth({ provider: "google", options: { redirectTo: redirectTo() } });
    if (error) setErr(error.message);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Sign in to CallSheet</CardTitle>
        <CardDescription>Keep your calls across devices, get a public profile, add friends and climb the leaderboard. Still no money, no staking: it is a journal.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!supabaseEnabled ? <p className="text-sm text-muted-foreground">Accounts are not configured on this deployment. You can still use CallSheet in local mode.</p> : state === "sent" ? (
          <p role="status" className="rounded-lg border border-primary/40 bg-primary/10 p-3 text-sm">Check <b>{email}</b> for your sign-in link. You can close this tab after you click it.</p>
        ) : (
          <>
            <form onSubmit={magic} className="space-y-3">
              <label htmlFor="email" className="text-sm font-medium">Email</label>
              <Input id="email" type="email" required autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="h-11" />
              <Button type="submit" className="h-11 w-full" disabled={state === "sending"}>
                {state === "sending" ? <Loader2 className="animate-spin" aria-hidden /> : <Mail aria-hidden />}Email me a magic link
              </Button>
            </form>
            {googleEnabled && <Button variant="outline" className="h-11 w-full" onClick={google}>Continue with Google</Button>}
          </>
        )}
        {err && <p role="alert" className="text-sm text-down">{err}</p>}
        <p className="text-xs text-muted-foreground">Just looking? <Link href="/" className="underline underline-offset-4">Use local mode</Link>, no account needed. Calls stay in this browser and you can import them after you sign in.</p>
      </CardContent>
    </Card>
  );
}
