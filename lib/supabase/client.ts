import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** False when the Supabase env is missing: the app then runs in local-only mode. */
export const supabaseEnabled = Boolean(url && key);
export const googleEnabled = process.env.NEXT_PUBLIC_GOOGLE_ENABLED === "true";

let client: SupabaseClient | null = null;

/** Browser Supabase client (publishable key, RLS enforced). */
export function supabase(): SupabaseClient {
  if (!supabaseEnabled) throw new Error("Supabase is not configured");
  client ??= createBrowserClient(url!, key!);
  return client;
}
