import type { SupabaseClient } from "@supabase/supabase-js";
import { getDayOfWeekInTimezone } from "@/lib/schedules/queries";
import type { DailyTask } from "./types";

/** "YYYY-MM-DD" for `date` as seen in the given IANA timezone. */
export function formatDateInTimezone(date: Date, timezone: string): string {
  // en-CA formats as YYYY-MM-DD, which matches Postgres `date` input.
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(date);
}

const DAILY_TASK_COLUMNS =
  "id, user_id, schedule_item_id, date, title, description, start_time, end_time, category, sort_order, completed, completed_at";

/**
 * Reads whatever daily_tasks already exist for a date. Never creates
 * anything — safe to call for past dates, which must show history
 * exactly as it was, not be regenerated from the current schedule.
 */
export async function getDailyTasksForDate(
  supabase: SupabaseClient,
  userId: string,
  date: string
): Promise<DailyTask[]> {
  const { data, error } = await supabase
    .from("daily_tasks")
    .select(DAILY_TASK_COLUMNS)
    .eq("user_id", userId)
    .eq("date", date)
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return (data ?? []) as DailyTask[];
}

/**
 * daily_tasks across a date range (inclusive), ordered oldest to newest
 * then by sort_order. Never creates anything. Exists so a multi-day view
 * (e.g. a trend chart) can fetch once instead of once per day.
 */
export async function getDailyTasksForRange(
  supabase: SupabaseClient,
  userId: string,
  startDate: string,
  endDate: string
): Promise<DailyTask[]> {
  const { data, error } = await supabase
    .from("daily_tasks")
    .select(DAILY_TASK_COLUMNS)
    .eq("user_id", userId)
    .gte("date", startDate)
    .lte("date", endDate)
    .order("date", { ascending: true })
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return (data ?? []) as DailyTask[];
}

/**
 * Ensures today's daily_tasks exist (snapshotted from today's schedule
 * the first time it's opened), then returns them.
 *
 * Idempotent: guarded by the (user_id, date, schedule_item_id) partial
 * unique index, so a refresh or a second tab never duplicates the
 * snapshot. If tasks for `date` already exist, they're returned as-is —
 * schedule edits made afterward never touch them.
 */
export async function getOrInitializeDay(
  supabase: SupabaseClient,
  userId: string,
  date: string,
  timezone: string
): Promise<DailyTask[]> {
  const existing = await getDailyTasksForDate(supabase, userId, date);
  if (existing.length > 0) return existing;

  // Figure out which day-of-week schedule to snapshot from. `date` is a
  // "YYYY-MM-DD" already resolved in the user's timezone, so parsing it
  // as a UTC noon instant avoids DST/midnight boundary drift.
  const dayOfWeek = getDayOfWeekInTimezone(new Date(`${date}T12:00:00`), timezone);

  const { data: schedule, error: scheduleError } = await supabase
    .from("schedules")
    .select("id")
    .eq("user_id", userId)
    .eq("day_of_week", dayOfWeek)
    .maybeSingle();
  if (scheduleError) throw scheduleError;

  // No schedule for this weekday yet (shouldn't normally happen once
  // Module 2's weekly init has run) — nothing to snapshot.
  if (!schedule) return [];

  const { data: items, error: itemsError } = await supabase
    .from("schedule_items")
    .select("id, title, description, start_time, end_time, category, sort_order")
    .eq("schedule_id", schedule.id)
    .order("sort_order", { ascending: true });
  if (itemsError) throw itemsError;

  if (!items || items.length === 0) return [];

  const { error: insertError } = await supabase.from("daily_tasks").insert(
    items.map((item) => ({
      user_id: userId,
      schedule_item_id: item.id,
      date,
      title: item.title,
      description: item.description,
      start_time: item.start_time,
      end_time: item.end_time,
      category: item.category,
      sort_order: item.sort_order,
    }))
  );

  if (insertError) {
    // 23505 = unique_violation — another request (double click, second
    // tab) snapshotted the same date first. That's fine; just re-read.
    const code = (insertError as { code?: string }).code;
    if (code !== "23505") throw insertError;
  }

  return getDailyTasksForDate(supabase, userId, date);
}
