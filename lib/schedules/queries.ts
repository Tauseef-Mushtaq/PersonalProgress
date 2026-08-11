import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_TIMETABLE } from "./defaults";
import {
  DAYS_OF_WEEK,
  type DayOfWeek,
  type Schedule,
  type ScheduleItem,
  type WeekSchedule,
} from "./types";

/**
 * Loads every schedule + its items for a user, keyed by day_of_week.
 * Does NOT create anything — use getOrInitializeWeek for first-load.
 */
export async function getWeek(
  supabase: SupabaseClient,
  userId: string
): Promise<WeekSchedule | null> {
  const { data: schedules, error: schedulesError } = await supabase
    .from("schedules")
    .select("id, user_id, day_of_week, name")
    .eq("user_id", userId);

  if (schedulesError) throw schedulesError;
  if (!schedules || schedules.length === 0) return null;

  const scheduleIds = schedules.map((s) => s.id);

  const { data: items, error: itemsError } = await supabase
    .from("schedule_items")
    .select("id, schedule_id, title, description, start_time, end_time, category, sort_order")
    .in("schedule_id", scheduleIds)
    .order("sort_order", { ascending: true });

  if (itemsError) throw itemsError;

  const itemsBySchedule = new Map<string, ScheduleItem[]>();
  for (const item of items ?? []) {
    const list = itemsBySchedule.get(item.schedule_id) ?? [];
    list.push(item as ScheduleItem);
    itemsBySchedule.set(item.schedule_id, list);
  }

  const week = {} as WeekSchedule;
  for (const s of schedules as Omit<Schedule, "items">[]) {
    week[s.day_of_week as DayOfWeek] = {
      ...s,
      items: itemsBySchedule.get(s.id) ?? [],
    };
  }

  // A user might be missing a day (e.g. a prior init was interrupted).
  // Treat that as "not fully initialized" so the caller tops it up.
  if (DAYS_OF_WEEK.some((d) => !week[d])) return null;

  return week;
}

/**
 * Ensures the user has exactly one schedule per day of week, each seeded
 * with the default timetable, then returns the full week.
 *
 * Idempotent: relies on the (user_id, day_of_week) unique constraint, so
 * repeated calls (refreshes, re-visits) never create duplicate schedules.
 * Only schedules that are newly created get default items inserted —
 * existing schedules (and any edits already made to them) are untouched.
 */
export async function getOrInitializeWeek(
  supabase: SupabaseClient,
  userId: string
): Promise<WeekSchedule> {
  const existing = await getWeek(supabase, userId);
  if (existing) return existing;

  const { data: currentSchedules, error: readError } = await supabase
    .from("schedules")
    .select("id, day_of_week")
    .eq("user_id", userId);
  if (readError) throw readError;

  const existingDays = new Set((currentSchedules ?? []).map((s) => s.day_of_week));
  const missingDays = DAYS_OF_WEEK.filter((d) => !existingDays.has(d));

  if (missingDays.length > 0) {
    const { data: created, error: insertError } = await supabase
      .from("schedules")
      .upsert(
        missingDays.map((day_of_week) => ({ user_id: userId, day_of_week, name: "My Day" })),
        { onConflict: "user_id,day_of_week", ignoreDuplicates: true }
      )
      .select("id, day_of_week");
    if (insertError) throw insertError;

    const newlyCreated = created ?? [];
    if (newlyCreated.length > 0) {
      const defaultItemRows = newlyCreated.flatMap((schedule) =>
        DEFAULT_TIMETABLE.map((block, index) => ({
          schedule_id: schedule.id,
          title: block.title,
          start_time: block.start_time,
          end_time: block.end_time,
          category: block.category,
          sort_order: index,
        }))
      );

      const { error: itemsInsertError } = await supabase
        .from("schedule_items")
        .insert(defaultItemRows);
      if (itemsInsertError) throw itemsInsertError;
    }
  }

  const week = await getWeek(supabase, userId);
  if (!week) {
    throw new Error("Failed to initialize weekly schedule.");
  }
  return week;
}

/** Maps a JS Date to our DayOfWeek convention (0=Sun..6=Sat) in a given IANA timezone. */
export function getDayOfWeekInTimezone(date: Date, timezone: string): DayOfWeek {
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "short",
  }).format(date);

  const map: Record<string, DayOfWeek> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  return map[weekday] ?? (date.getDay() as DayOfWeek);
}
