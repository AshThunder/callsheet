"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Mail, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { googleEnabled, supabase, supabaseEnabled } from "@/lib/supabase/client";

const RATE_LIMIT_MSG =
  "Too many sign-in emails were sent recently, so the email provider paused sending. Use email and password above, or tap \"Try the demo account\" instead.";

function friendly(message: string, code?: string, status?: number) {
  const m = message.toLowerCase();
  if (code === "over_email_send_rate_limit" || status === 429 || m.includes("rate limit") || m.includes("too many")) return RATE_LIMIT_MSG;
  if (m.includes("invalid login credentials")) return "That email and password don't match. New here? Choose \"Create account\".";
  return message;
}

export function SignInForm() {
  const params = useSearchParams();
  const router = useRouter();
  const next = params.get("next") ?? "/";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<null | "magic" | "signin" | "signup" | "demo">(null);
  const [sent, setSent] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(params.get("error"));
  const redirectTo = () => window.location.origin + "/auth/callback?next=" + encodeURIComponent(safeNext);

  async function magic() {
    if (!email) { setErr("Enter your email first."); return; }
    setErr(null); setInfo(null); setBusy("magic");
    const { error } = await supabase().auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo() } });
    setBusy(null);
    if (error) setErr(friendly(error.message, error.code, error.status)); else setSent(true);
  }
  async function passwordSignIn(e: React.FormEvent) {
    e.preventDefault(); setErr(null); setInfo(null); setBusy("signin");
    const { error } = await supabase().auth.signInWithPassword({ email, password });
    if (error) { setErr(friendly(error.message, error.code, error.status)); setBusy(null); return; }
    router.replace(safeNext); router.refresh();
  }
  async function passwordSignUp() {
    if (!email || password.length < 6) { setErr("Enter an email and a password of at least 6 characters."); return; }
    setErr(null); setInfo(null); setBusy("signup");
    const { data, error } = await supabase().auth.signUp({ email, password, options: { emailRedirectTo: redirectTo() } });
    if (error) { setErr(friendly(error.message, error.code, error.status)); setBusy(null); return; }
    if (data.session) { router.replace(safeNext); router.refresh(); return; }
    setBusy(null);
    setInfo("Account created. Email confirmation is on, so open the confirmation link we emailed to " + email + ", then come back and sign in with your password. No email? Use the demo account.");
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
        {!supabaseEnabled ? <p className="text-sm text-muted-foreground">Accounts are not configured on this deployment. You can still use CallSheet in local mode.</p> : (
          <>
            <form method="post" action="/auth/demo" className="space-y-1.5">
              <input type="hidden" name="next" value={safeNext} />
              <Button type="submit" size="lg" className="h-12 w-full text-base" onClick={() => setBusy("demo")} disabled={busy === "demo"}>
                {busy === "demo" ? <Loader2 className="animate-spin" aria-hidden /> : <Play aria-hidden />}Try the demo account
              </Button>
              <p className="text-center text-xs text-muted-foreground">One tap, no email. Opens a pre-filled profile with 10 calls.</p>
            </form>
            <div className="flex items-center gap-3 text-xs text-muted-foreground" aria-hidden><span className="h-px flex-1 bg-border" />or use your own account<span className="h-px flex-1 bg-border" /></div>
            {sent ? (
              <p role="status" className="rounded-lg border border-primary/40 bg-primary/10 p-3 text-sm">Check <b>{email}</b> for your sign-in link. You can close this tab after you click it.</p>
            ) : (
              <form onSubmit={passwordSignIn} className="space-y-3">
                <label htmlFor="email" className="text-sm font-medium">Email</label>
                <Input id="email" type="email" required autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="h-11" />
                <label htmlFor="password" className="text-sm font-medium">Password</label>
                <Input id="password" type="password" autoComplete="current-password" placeholder="At least 6 characters" value={password} onChange={(e) => setPassword(e.target.value)} className="h-11" />
                <div className="grid grid-cols-2 gap-2">
                  <Button type="submit" className="h-11" disabled={busy !== null || !password}>
                    {busy === "signin" && <Loader2 className="animate-spin" aria-hidden />}Sign in
                  </Button>
                  <Button type="button" variant="outline" className="h-11" onClick={passwordSignUp} disabled={busy !== null}>
                    {busy === "signup" && <Loader2 className="animate-spin" aria-hidden />}Create account
                  </Button>
                </div>
                <Button type="button" variant="ghost" className="h-10 w-full" onClick={magic} disabled={busy !== null}>
                  {busy === "magic" ? <Loader2 className="animate-spin" aria-hidden /> : <Mail aria-hidden />}Email me a magic link instead
                </Button>
              </form>
            )}
            {googleEnabled && <Button variant="outline" className="h-11 w-full" onClick={google}>Continue with Google</Button>}
          </>
        )}
        {info && <p role="status" className="rounded-lg border border-primary/40 bg-primary/10 p-3 text-sm">{info}</p>}
        {err && <p role="alert" className="text-sm text-down">{err}</p>}
        <p className="text-xs text-muted-foreground">Just looking? <Link href="/" className="underline underline-offset-4">Use local mode</Link>, no account needed. Calls stay in this browser and you can import them after you sign in.</p>
      </CardContent>
    </Card>
  );
}
