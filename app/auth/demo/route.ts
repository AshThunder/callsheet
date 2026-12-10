import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

/** One-click judge/demo sign-in. Credentials live in server env vars and never reach the client. */
export async function POST(request: Request) {
  const url = new URL(request.url);
  const form = await request.formData().catch(() => null);
  const rawNext = String(form?.get("next") ?? "/");
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";
  const fail = (msg: string) =>
    NextResponse.redirect(new URL("/auth/sign-in?error=" + encodeURIComponent(msg), url.origin), 303);

  const email = process.env.DEMO_EMAIL;
  const password = process.env.DEMO_PASSWORD;
  if (!email || !password) return fail("The demo account is not configured on this deployment.");

  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return fail("Demo sign-in failed. Try email and password instead.");
  return NextResponse.redirect(new URL(next, url.origin), 303);
}
