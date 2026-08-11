import type { SupabaseClient } from "@supabase/supabase-js";
import { getDayOfWeekInTimezone } from "@/lib/schedules/queries";
import { getDailyTasksForRange } from "@/lib/daily/queries";
import { computeProgress } from "@/lib/daily/types";
import { getHydrationHistory } from "@/lib/hydration/queries";
import { getFitnessHistory } from "@/lib/fitness/queries";
import { getFocusHistory } from "@/lib/focus/queries";
import {
  clampPercentage,
  computeDayScore,
  FOCUS_GOAL_SECONDS,
  HYDRATION_GOAL_GLASSES,
} from "./types";

/**
 * One day's trend data, distinguishing "no record at all" from "recorded
 * zero" for each area — the charts need that distinction (see
 * DayScoreChart/HydrationChart/etc.) to avoid drawing an untracked day as
 * a 0%/0-glasses day.
 *
 * `hasAnyData` is true iff at least one of the four source tables has a
 * row for this date; `dayScore` is only ever non-null when that's true.
 * The per-area `hasRecord` flags are independent of each other — e.g. a
 * day can have a daily_tasks snapshot but no hydration row.
 */
export interface DayTrendPoint {
  /** "YYYY-MM-DD" */
  date: string;
  /** 0 (Sun) – 6 (Sat) */
  dayOfWeek: number;
  /** True if ANY of daily_tasks/hydration_logs/fitness_logs/focus_sessions has a row for this date. */
  hasAnyData: boolean;
  /** null when hasAnyData is false — an untracked day has no score, not a 0% score. */
  dayScore: number | null;
  routine: { completed: number; total: number; percentage: number; hasRecord: boolean };
  hydration: { glasses: number; goal: number; percentage: number; hasRecord: boolean };
  fitness: { completed: boolean; percentage: number; hasRecord: boolean };
  focus: { seconds: number; percentage: number; hasRecord: boolean };
}

export interface ProgressTrend {
  points: DayTrendPoint[];
  /** Summary stats derived only from tracked days — see getTrendSummary. */
}

function dateRange(startDate: string, endDate: string): string[] {
  const [sy, sm, sd] = startDate.split("-").map(Number);
  const start = new Date(Date.UTC(sy, sm - 1, sd));
  const [ey, em, ed] = endDate.split("-").map(Number);
  const end = new Date(Date.UTC(ey, em - 1, ed));

  const dates: string[] = [];
  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    dates.push(d.toISOString().slice(0, 10));
  }
  return dates;
}

/**
 * Trend data for every date in [startDate, endDate] (inclusive), in the
 * user's timezone. Fetches each source table exactly once for the whole
 * range (four queries total, regardless of range length) rather than
 * once per day — the same range-query pattern already used by
 * getWeeklyProgress, just generalized past a fixed 7-day window.
 *
 * Read-only: never creates or backfills daily_tasks, hydration_logs,
 * fitness_logs, or focus_sessions rows. Safe to call for any past range.
 */
export async function getProgressTrend(
  supabase: SupabaseClient,
  userId: string,
  startDate: string,
  endDate: string,
  timezone: string
): Promise<DayTrendPoint[]> {
  const dates = dateRange(startDate, endDate);

  const [tasks, hydrationLogs, fitnessLogs, focusSessions] = await Promise.all([
    getDailyTasksForRange(supabase, userId, startDate, endDate),
    getHydrationHistory(supabase, userId, startDate, endDate),
    getFitnessHistory(supabase, userId, startDate, endDate),
    getFocusHistory(supabase, userId, startDate, endDate),
  ]);

  const tasksByDate = new Map<string, typeof tasks>();
  for (const t of tasks) {
    tasksByDate.set(t.date, [...(tasksByDate.get(t.date) ?? []), t]);
  }
  const hydrationByDate = new Map(hydrationLogs.map((h) => [h.date, h.glasses]));
  const fitnessByDate = new Map(fitnessLogs.map((f) => [f.date, f.completed]));
  const focusSecondsByDate = new Map<string, number>();
  for (const s of focusSessions) {
    focusSecondsByDate.set(s.date, (focusSecondsByDate.get(s.date) ?? 0) + s.duration_seconds);
  }

  return dates.map((date) => {
    const dayTasks = tasksByDate.get(date) ?? [];
    const hasRoutineRecord = tasksByDate.has(date);
    const hasHydrationRecord = hydrationByDate.has(date);
    const hasFitnessRecord = fitnessByDate.has(date);
    const hasFocusRecord = focusSecondsByDate.has(date);
    const hasAnyData = hasRoutineRecord || hasHydrationRecord || hasFitnessRecord || hasFocusRecord;

    const routineRaw = computeProgress(dayTasks);
    const glasses = hydrationByDate.get(date) ?? 0;
    const hydrationPercentage = clampPercentage((glasses / HYDRATION_GOAL_GLASSES) * 100);
    const fitnessCompleted = fitnessByDate.get(date) ?? false;
    const focusSeconds = focusSecondsByDate.get(date) ?? 0;
    const focusPercentage = clampPercentage((focusSeconds / FOCUS_GOAL_SECONDS) * 100);

    const dayScore = hasAnyData
      ? computeDayScore({
          routinePercentage: routineRaw.percent,
          hydrationPercentage,
          fitnessPercentage: fitnessCompleted ? 100 : 0,
          focusPercentage,
        })
      : null;

    return {
      date,
      dayOfWeek: getDayOfWeekInTimezone(new Date(`${date}T12:00:00`), timezone),
      hasAnyData,
      dayScore,
      routine: {
        completed: routineRaw.completed,
        total: routineRaw.total,
        percentage: routineRaw.percent,
        hasRecord: hasRoutineRecord,
      },
      hydration: {
        glasses,
        goal: HYDRATION_GOAL_GLASSES,
        percentage: hydrationPercentage,
        hasRecord: hasHydrationRecord,
      },
      fitness: {
        completed: fitnessCompleted,
        percentage: fitnessCompleted ? 100 : 0,
        hasRecord: hasFitnessRecord,
      },
      focus: {
        seconds: focusSeconds,
        percentage: focusPercentage,
        hasRecord: hasFocusRecord,
      },
    };
  });
}

export interface TrendSummary {
  /** Consecutive tracked days ending today, walking backward; 0 if today itself has no data. */
  currentStreak: number;
  /** Highest dayScore in the range, or null if no day in range has any data. */
  bestDayScore: number | null;
  /** Average of tracked days' dayScore, rounded; null if no day in range has any data. */
  averageScore: number | null;
  /** completed/total tasks summed across days that have a routine snapshot. */
  taskCompletion: { completed: number; total: number } | null;
  /** Days that met the hydration goal, out of days that actually have a hydration record. */
  hydrationGoalDays: { met: number; trackedDays: number } | null;
  /** Days marked fitness-complete, out of days that have a fitness record. */
  fitnessDays: { completed: number; trackedDays: number } | null;
  /** Total focus time across days that have a focus record, in seconds. */
  focusTotalSeconds: number | null;
}

/**
 * Summary stats derived only from days that actually have data — an
 * untracked day never contributes a 0 to any of these, it's simply
 * excluded from the relevant count/average.
 */
export function getTrendSummary(points: DayTrendPoint[]): TrendSummary {
  const tracked = points.filter((p) => p.hasAnyData);

  let currentStreak = 0;
  for (let i = points.length - 1; i >= 0; i--) {
    if (points[i].hasAnyData) currentStreak++;
    else break;
  }

  const scores = tracked.map((p) => p.dayScore).filter((s): s is number => s !== null);
  const bestDayScore = scores.length > 0 ? Math.max(...scores) : null;
  const averageScore =
    scores.length > 0 ? Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length) : null;

  const routineTracked = points.filter((p) => p.routine.hasRecord);
  const taskCompletion =
    routineTracked.length > 0
      ? {
          completed: routineTracked.reduce((sum, p) => sum + p.routine.completed, 0),
          total: routineTracked.reduce((sum, p) => sum + p.routine.total, 0),
        }
      : null;

  const hydrationTracked = points.filter((p) => p.hydration.hasRecord);
  const hydrationGoalDays =
    hydrationTracked.length > 0
      ? {
          met: hydrationTracked.filter((p) => p.hydration.glasses >= p.hydration.goal).length,
          trackedDays: hydrationTracked.length,
        }
      : null;

  const fitnessTracked = points.filter((p) => p.fitness.hasRecord);
  const fitnessDays =
    fitnessTracked.length > 0
      ? {
          completed: fitnessTracked.filter((p) => p.fitness.completed).length,
          trackedDays: fitnessTracked.length,
        }
      : null;

  const focusTracked = points.filter((p) => p.focus.hasRecord);
  const focusTotalSeconds =
    focusTracked.length > 0
      ? focusTracked.reduce((sum, p) => sum + p.focus.seconds, 0)
      : null;

  return {
    currentStreak,
    bestDayScore,
    averageScore,
    taskCompletion,
    hydrationGoalDays,
    fitnessDays,
    focusTotalSeconds,
  };
}
