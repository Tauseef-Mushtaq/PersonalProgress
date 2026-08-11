import type { SupabaseClient } from "@supabase/supabase-js";
import { getDayOfWeekInTimezone } from "@/lib/schedules/queries";
import type { FocusSession, WeeklyFocusSummary } from "./types";

const FOCUS_COLUMNS =
  "id, user_id, date, started_at, segment_started_at, ended_at, duration_seconds, status, title, notes, created_at, updated_at";

/**
 * The user's current in-progress session (active or paused), if any.
 * The database enforces at most one such session per user, so this is
 * always at most a single row.
 */
export async function getActiveOrPausedFocusSession(
  supabase: SupabaseClient,
  userId: string
): Promise<FocusSession | null> {
  const { data, error } = await supabase
    .from("focus_sessions")
    .select(FOCUS_COLUMNS)
    .eq("user_id", userId)
    .in("status", ["active", "paused"])
    .maybeSingle();
  if (error) throw error;
  return (data as FocusSession | null) ?? null;
}

/**
 * Completed sessions for a single date, oldest first. Cancelled sessions
 * are intentionally excluded — they never contribute to history or
 * progress stats. Safe to call for past dates.
 */
export async function getFocusSessionsForDate(
  supabase: SupabaseClient,
  userId: string,
  date: string
): Promise<FocusSession[]> {
  const { data, error } = await supabase
    .from("focus_sessions")
    .select(FOCUS_COLUMNS)
    .eq("user_id", userId)
    .eq("date", date)
    .eq("status", "completed")
    .order("started_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as FocusSession[];
}

/** Total completed focus seconds for a single date. */
export async function getFocusForDate(
  supabase: SupabaseClient,
  userId: string,
  date: string
): Promise<number> {
  const sessions = await getFocusSessionsForDate(supabase, userId, date);
  return sessions.reduce((sum, s) => sum + s.duration_seconds, 0);
}

/**
 * Completed-session history across a date range (inclusive), ordered
 * oldest to newest. Cancelled sessions are excluded. Dates with no
 * completed session simply have no rows.
 */
export async function getFocusHistory(
  supabase: SupabaseClient,
  userId: string,
  startDate: string,
  endDate: string
): Promise<FocusSession[]> {
  const { data, error } = await supabase
    .from("focus_sessions")
    .select(FOCUS_COLUMNS)
    .eq("user_id", userId)
    .eq("status", "completed")
    .gte("date", startDate)
    .lte("date", endDate)
    .order("started_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as FocusSession[];
}

/** Sum of completed focus seconds across a date range (inclusive). */
export async function getTotalFocusForRange(
  supabase: SupabaseClient,
  userId: string,
  startDate: string,
  endDate: string
): Promise<number> {
  const sessions = await getFocusHistory(supabase, userId, startDate, endDate);
  return sessions.reduce((sum, s) => sum + s.duration_seconds, 0);
}

/**
 * "YYYY-MM-DD" for the Monday that starts the week containing `date`
 * (`date` resolved in the given IANA timezone). Parses at UTC noon to
 * dodge DST/midnight boundary drift — mirrors lib/fitness/queries.ts.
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
 * The current week's (Monday–Sunday, in the user's timezone) focus
 * totals, one entry per day, built dynamically from Supabase — never
 * hardcoded. `referenceDate` ("YYYY-MM-DD") anchors which week; defaults
 * to whichever date the caller resolved as "today". Mirrors
 * lib/fitness/queries.ts's getWeeklyFitness.
 */
export async function getWeeklyFocus(
  supabase: SupabaseClient,
  userId: string,
  referenceDate: string,
  timezone: string
): Promise<WeeklyFocusSummary> {
  const monday = getMondayOfWeek(referenceDate, timezone);

  const mondayDate = new Date(`${monday}T12:00:00Z`);
  const sunday = new Date(mondayDate);
  sunday.setUTCDate(sunday.getUTCDate() + 6);
  const sundayStr = sunday.toISOString().slice(0, 10);

  const sessions = await getFocusHistory(supabase, userId, monday, sundayStr);
  const totalsByDate = new Map<string, number>();
  for (const s of sessions) {
    totalsByDate.set(s.date, (totalsByDate.get(s.date) ?? 0) + s.duration_seconds);
  }

  const days = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(mondayDate);
    d.setUTCDate(d.getUTCDate() + i);
    const dateStr = d.toISOString().slice(0, 10);
    return {
      date: dateStr,
      dayOfWeek: getDayOfWeekInTimezone(new Date(`${dateStr}T12:00:00`), timezone),
      totalSeconds: totalsByDate.get(dateStr) ?? 0,
    };
  });

  return {
    days,
    totalSeconds: days.reduce((sum, d) => sum + d.totalSeconds, 0),
  };
}
