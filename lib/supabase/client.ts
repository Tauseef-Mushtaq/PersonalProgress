import { createBrowserClient } from "@supabase/ssr";

/**
 * Supabase client for use inside Client Components (`"use client"`).
 * Safe to call repeatedly — @supabase/ssr manages the underlying instance.
 */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
