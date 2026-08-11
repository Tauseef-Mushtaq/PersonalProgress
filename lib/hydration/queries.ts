import type { SupabaseClient } from "@supabase/supabase-js";
import type { HydrationLog } from "./types";

const HYDRATION_COLUMNS = "id, user_id, date, glasses, created_at, updated_at";

/**
 * Reads today's (or any date's) hydration count. Never creates a row —
 * a missing row simply means 0 glasses logged that day. Safe to call for
 * past dates, which must show history exactly as it was.
 */
export async function getHydrationForDate(
  supabase: SupabaseClient,
  userId: string,
  date: string
): Promise<HydrationLog | null> {
  const { data, error } = await supabase
    .from("hydration_logs")
    .select(HYDRATION_COLUMNS)
    .eq("user_id", userId)
    .eq("date", date)
    .maybeSingle();
  if (error) throw error;
  return (data as HydrationLog | null) ?? null;
}

/** Convenience: just the glass count for a date, 0 when no row exists yet. */
export async function getHydrationGlassesForDate(
  supabase: SupabaseClient,
  userId: string,
  date: string
): Promise<number> {
  const log = await getHydrationForDate(supabase, userId, date);
  return log?.glasses ?? 0;
}

/**
 * Hydration history across a date range (inclusive), ordered oldest to
 * newest. Dates with no logged glasses simply have no row — callers that
 * need a dense series should fill gaps with 0 themselves. Exists for a
 * future Progress module; no UI consumes this yet.
 */
export async function getHydrationHistory(
  supabase: SupabaseClient,
  userId: string,
  startDate: string,
  endDate: string
): Promise<HydrationLog[]> {
  const { data, error } = await supabase
    .from("hydration_logs")
    .select(HYDRATION_COLUMNS)
    .eq("user_id", userId)
    .gte("date", startDate)
    .lte("date", endDate)
    .order("date", { ascending: true });
  if (error) throw error;
  return (data ?? []) as HydrationLog[];
}
