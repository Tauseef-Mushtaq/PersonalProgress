import type { SupabaseClient } from "@supabase/supabase-js";
import { getDayOfWeekInTimezone } from "@/lib/schedules/queries";
import { getDailyTasksForDate } from "@/lib/daily/queries";
import { computeProgress } from "@/lib/daily/types";
import type { DailyTask } from "@/lib/daily/types";
import { getHydrationForDate, getHydrationHistory } from "@/lib/hydration/queries";
import type { HydrationLog } from "@/lib/hydration/types";
import { getFitnessForDate, getFitnessHistory } from "@/lib/fitness/queries";
import type { FitnessLog } from "@/lib/fitness/types";
import { getFocusHistory } from "@/lib/focus/queries";
import type { FocusSession } from "@/lib/focus/types";
import {
  clampPercentage,
  computeDayScore,
  FOCUS_GOAL_SECONDS,
  HYDRATION_GOAL_GLASSES,
  type DailyProgress,
  type WeeklyProgress,
} from "./types";

/**
 * Pure calculation from already-fetched source rows into a DailyProgress
 * breakdown — the ONE place computeDayScore() is ever invoked from a
 * single day's raw data. getDailyProgress and getDailyProgressDetail both
 * delegate here so there is never a second, slightly-different formula.
 */
function buildDailyProgress(
  date: string,
  tasks: DailyTask[],
  hydrationLog: HydrationLog | null,
  fitnessLog: FitnessLog | null,
  focusSessions: FocusSession[]
): DailyProgress {
  const routineRaw = computeProgress(tasks);
  const routine = {
    completed: routineRaw.completed,
    total: routineRaw.total,
    percentage: routineRaw.percent,
  };

  const glasses = hydrationLog?.glasses ?? 0;
  const hydration = {
    glasses,
    goal: HYDRATION_GOAL_GLASSES,
    percentage: clampPercentage((glasses / HYDRATION_GOAL_GLASSES) * 100),
  };

  const fitnessCompleted = fitnessLog?.completed ?? false;
  const fitness = {
    completed: fitnessCompleted,
    percentage: fitnessCompleted ? 100 : 0,
  };

  const focusSeconds = focusSessions.reduce((sum, s) => sum + s.duration_seconds, 0);
  const focus = {
    seconds: focusSeconds,
    goalSeconds: FOCUS_GOAL_SECONDS,
    percentage: clampPercentage((focusSeconds / FOCUS_GOAL_SECONDS) * 100),
  };

  const dayScore = computeDayScore({
    routinePercentage: routine.percentage,
    hydrationPercentage: hydration.percentage,
    fitnessPercentage: fitness.percentage,
    focusPercentage: focus.percentage,
  });

  return { date, routine, hydration, fitness, focus, dayScore };
}

/**
 * Full progress breakdown for a single date, derived entirely from the
 * existing tracking tables (daily_tasks, hydration_logs, fitness_logs,
 * focus_sessions). Read-only — never creates or backfills a row in any
 * of those tables. Safe (and required, for accuracy) to call for past
 * dates: a missing daily_tasks snapshot, hydration row, fitness row, or
 * focus session for that date simply contributes 0 to its area, never
 * NaN or an error.
 */
export async function getDailyProgress(
  supabase: SupabaseClient,
  userId: string,
  date: string
): Promise<DailyProgress> {
  const [tasks, hydrationLog, fitnessLog, focusSessions] = await Promise.all([
    getDailyTasksForDate(supabase, userId, date),
    getHydrationForDate(supabase, userId, date),
    getFitnessForDate(supabase, userId, date),
    getFocusHistory(supabase, userId, date, date),
  ]);

  return buildDailyProgress(date, tasks, hydrationLog, fitnessLog, focusSessions);
}

/** getDailyProgress's breakdown, plus the actual daily_tasks rows for that date. */
export interface DailyProgressDetail extends DailyProgress {
  tasks: DailyTask[];
}

/**
 * Same breakdown as getDailyProgress, plus the raw daily_tasks list for
 * that date (so a history view can show which specific tasks were done).
 * Fetches each source table exactly once — routine's task list and
 * routine's percentage come from the same query, never two separate
 * reads of daily_tasks. Powers the History UI's per-day detail view.
 */
export async function getDailyProgressDetail(
  supabase: SupabaseClient,
  userId: string,
  date: string
): Promise<DailyProgressDetail> {
  const [tasks, hydrationLog, fitnessLog, focusSessions] = await Promise.all([
    getDailyTasksForDate(supabase, userId, date),
    getHydrationForDate(supabase, userId, date),
    getFitnessForDate(supabase, userId, date),
    getFocusHistory(supabase, userId, date, date),
  ]);

  const progress = buildDailyProgress(date, tasks, hydrationLog, fitnessLog, focusSessions);
  return { ...progress, tasks };
}

/**
 * "YYYY-MM-DD" for the Monday that starts the week containing `date`
 * (`date` resolved in the given IANA timezone). Mirrors
 * lib/fitness/queries.ts's getMondayOfWeek / lib/focus/queries.ts's.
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
 * Day scores for the Monday–Sunday week (in the user's timezone)
 * containing `referenceDate`. Reconstructed from source data on every
 * call — there is no cached/stored history, so editing today's schedule
 * can never retroactively change a past day's score.
 *
 * Hydration/fitness/focus are fetched as one range query each (mirroring
 * getWeeklyFitness); daily_tasks has no range query yet, so routine is
 * fetched with one call per day — an acceptable cost for a 7-day window.
 */
export async function getWeeklyProgress(
  supabase: SupabaseClient,
  userId: string,
  referenceDate: string,
  timezone: string
): Promise<WeeklyProgress> {
  const monday = getMondayOfWeek(referenceDate, timezone);
  const mondayDate = new Date(`${monday}T12:00:00Z`);
  const sunday = new Date(mondayDate);
  sunday.setUTCDate(sunday.getUTCDate() + 6);
  const sundayStr = sunday.toISOString().slice(0, 10);

  const dateStrs = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(mondayDate);
    d.setUTCDate(d.getUTCDate() + i);
    return d.toISOString().slice(0, 10);
  });

  const [hydrationLogs, fitnessLogs, focusSessions, tasksByDate] = await Promise.all([
    getHydrationHistory(supabase, userId, monday, sundayStr),
    getFitnessHistory(supabase, userId, monday, sundayStr),
    getFocusHistory(supabase, userId, monday, sundayStr),
    Promise.all(dateStrs.map((d) => getDailyTasksForDate(supabase, userId, d))),
  ]);

  const hydrationByDate = new Map(hydrationLogs.map((h) => [h.date, h.glasses]));
  const fitnessByDate = new Map(fitnessLogs.map((f) => [f.date, f.completed]));
  const focusSecondsByDate = new Map<string, number>();
  for (const s of focusSessions) {
    focusSecondsByDate.set(s.date, (focusSecondsByDate.get(s.date) ?? 0) + s.duration_seconds);
  }

  const days = dateStrs.map((dateStr, i) => {
    const routineRaw = computeProgress(tasksByDate[i]);
    const glasses = hydrationByDate.get(dateStr) ?? 0;
    const fitnessCompleted = fitnessByDate.get(dateStr) ?? false;
    const focusSeconds = focusSecondsByDate.get(dateStr) ?? 0;

    const dayScore = computeDayScore({
      routinePercentage: routineRaw.percent,
      hydrationPercentage: clampPercentage((glasses / HYDRATION_GOAL_GLASSES) * 100),
      fitnessPercentage: fitnessCompleted ? 100 : 0,
      focusPercentage: clampPercentage((focusSeconds / FOCUS_GOAL_SECONDS) * 100),
    });

    return {
      date: dateStr,
      dayOfWeek: getDayOfWeekInTimezone(new Date(`${dateStr}T12:00:00`), timezone),
      dayScore,
    };
  });

  const averageScore =
    days.length === 0 ? 0 : Math.round(days.reduce((sum, d) => sum + d.dayScore, 0) / days.length);

  return { days, averageScore };
}
