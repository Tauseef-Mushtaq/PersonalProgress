import type { SupabaseClient } from "@supabase/supabase-js";
import { getDayOfWeekInTimezone } from "@/lib/schedules/queries";
import type { FitnessLog, WeeklyFitnessSummary } from "./types";

const FITNESS_COLUMNS =
  "id, user_id, date, completed, workout_type, duration_minutes, notes, created_at, updated_at";

/**
 * Reads today's (or any date's) fitness log. Never creates a row — a
 * missing row simply means no workout logged that day. Safe to call for
 * past dates, which must show history exactly as it was.
 */
export async function getFitnessForDate(
  supabase: SupabaseClient,
  userId: string,
  date: string
): Promise<FitnessLog | null> {
  const { data, error } = await supabase
    .from("fitness_logs")
    .select(FITNESS_COLUMNS)
    .eq("user_id", userId)
    .eq("date", date)
    .maybeSingle();
  if (error) throw error;
  return (data as FitnessLog | null) ?? null;
}

/**
 * "YYYY-MM-DD" for the Monday that starts the week containing `date`
 * (`date` resolved in the given IANA timezone). Parses at UTC noon to
 * dodge DST/midnight boundary drift, matching the pattern used by
 * lib/daily/queries.ts's getOrInitializeDay.
 */
function getMondayOfWeek(date: string, timezone: string): string {
  const dayOfWeek = getDayOfWeekInTimezone(new Date(`${date}T12:00:00`), timezone); // 0=Sun..6=Sat
  const offsetFromMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;

  const [y, m, d] = date.split("-").map(Number);
  const monday = new Date(Date.UTC(y, m - 1, d));
  monday.setUTCDate(monday.getUTCDate() - offsetFromMonday);

  return monday.toISOString().slice(0, 10);
}

/**
 * Fitness history across a date range (inclusive), ordered oldest to
 * newest. Dates with no logged workout simply have no row — callers that
 * need a dense series should fill gaps themselves.
 */
export async function getFitnessHistory(
  supabase: SupabaseClient,
  userId: string,
  startDate: string,
  endDate: string
): Promise<FitnessLog[]> {
  const { data, error } = await supabase
    .from("fitness_logs")
    .select(FITNESS_COLUMNS)
    .eq("user_id", userId)
    .gte("date", startDate)
    .lte("date", endDate)
    .order("date", { ascending: true });
  if (error) throw error;
  return (data ?? []) as FitnessLog[];
}

/**
 * The current week's (Monday–Sunday, in the user's timezone) fitness
 * status, one entry per day, built dynamically from Supabase — never
 * hardcoded. `referenceDate` ("YYYY-MM-DD") anchors which week; defaults
 * to whichever date the caller resolved as "today".
 */
export async function getWeeklyFitness(
  supabase: SupabaseClient,
  userId: string,
  referenceDate: string,
  timezone: string
): Promise<WeeklyFitnessSummary> {
  const monday = getMondayOfWeek(referenceDate, timezone);

  const mondayDate = new Date(`${monday}T12:00:00Z`);
  const sunday = new Date(mondayDate);
  sunday.setUTCDate(sunday.getUTCDate() + 6);
  const sundayStr = sunday.toISOString().slice(0, 10);

  const logs = await getFitnessHistory(supabase, userId, monday, sundayStr);
  const completedDates = new Set(logs.filter((l) => l.completed).map((l) => l.date));

  const days = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(mondayDate);
    d.setUTCDate(d.getUTCDate() + i);
    const dateStr = d.toISOString().slice(0, 10);
    return {
      date: dateStr,
      dayOfWeek: getDayOfWeekInTimezone(new Date(`${dateStr}T12:00:00`), timezone),
      completed: completedDates.has(dateStr),
    };
  });

  return {
    days,
    completedCount: days.filter((d) => d.completed).length,
    totalDays: days.length,
  };
}
