import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseEnv } from "./env";

export function isSupabaseConfigured(): boolean {
  return getSupabaseEnv() !== null;
}

export function createSupabaseBrowserClient() {
  const env = getSupabaseEnv();
  if (!env) {
    throw new Error(
      "Supabase is not configured. Set a valid NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local."
    );
  }

  return createBrowserClient(env.url, env.anonKey);
}
