import { HYDRATION_GOAL } from "@/lib/hydration/types";

/**
 * Progress is entirely DERIVED from existing tracking tables
 * (daily_tasks, hydration_logs, fitness_logs, focus_sessions) — there is
 * no progress_logs table. This keeps history accurate by construction:
 * routine/hydration/fitness/focus rows for a past date are permanent
 * snapshots, so recomputing a past day's score always reproduces the
 * same result, even if today's schedule changes later.
 */

/**
 * Daily hydration goal, in glasses. Re-exported (not redefined) from
 * lib/hydration/types.ts, which is the single source of truth for this
 * value — never hardcode 14 here or anywhere else.
 */
export const HYDRATION_GOAL_GLASSES = HYDRATION_GOAL;

/** Daily deep-work focus goal, in minutes. Used only for the Progress percentage/UI. */
export const FOCUS_GOAL_MINUTES = 120;
export const FOCUS_GOAL_SECONDS = FOCUS_GOAL_MINUTES * 60;

/**
 * Day Score weighting — the SINGLE source of truth for how much each
 * area contributes to the overall score. No weighting existed anywhere
 * else in the project prior to this module, so this uses the weighting
 * given in the Progress module spec. Must sum to 1.
 */
export const DAY_SCORE_WEIGHTS = {
  routine: 0.4,
  hydration: 0.2,
  fitness: 0.2,
  focus: 0.2,
} as const;

export interface RoutineProgress {
  completed: number;
  total: number;
  /** 0-100, rounded. 0 when total is 0 (no schedule/snapshot yet that day). */
  percentage: number;
}

export interface HydrationProgress {
  glasses: number;
  goal: number;
  /** 0-100, rounded, clamped at 100 even if glasses exceeds the goal. */
  percentage: number;
}

export interface FitnessProgress {
  completed: boolean;
  /** 0 or 100 — fitness is a single daily completion flag, not a partial score. */
  percentage: number;
}

export interface FocusProgress {
  /** Total completed focus time for the day, in seconds. */
  seconds: number;
  goalSeconds: number;
  /** 0-100, rounded, clamped at 100 even if seconds exceeds the goal. */
  percentage: number;
}

export interface DailyProgress {
  /** "YYYY-MM-DD" */
  date: string;
  routine: RoutineProgress;
  hydration: HydrationProgress;
  fitness: FitnessProgress;
  focus: FocusProgress;
  /** 0-100, rounded integer. Deterministic weighted combination of the four areas above. */
  dayScore: number;
}

export interface WeeklyProgressDay {
  /** "YYYY-MM-DD" */
  date: string;
  /** 0 (Sun) – 6 (Sat) */
  dayOfWeek: number;
  dayScore: number;
}

export interface WeeklyProgress {
  days: WeeklyProgressDay[];
  /** Average of the week's day scores, rounded. 0 when the week has no data at all. */
  averageScore: number;
}

/** Clamps a 0-100 percentage, rounding to the nearest whole number. Never returns NaN. */
export function clampPercentage(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

/**
 * Deterministic weighted Day Score from the four area percentages.
 * Centralized here so Hero, ProgressScene, and the dashboard can never
 * calculate it differently from one another — they only ever display a
 * value already computed by lib/progress/queries.ts.
 */
export function computeDayScore(parts: {
  routinePercentage: number;
  hydrationPercentage: number;
  fitnessPercentage: number;
  focusPercentage: number;
}): number {
  const weighted =
    parts.routinePercentage * DAY_SCORE_WEIGHTS.routine +
    parts.hydrationPercentage * DAY_SCORE_WEIGHTS.hydration +
    parts.fitnessPercentage * DAY_SCORE_WEIGHTS.fitness +
    parts.focusPercentage * DAY_SCORE_WEIGHTS.focus;

  return clampPercentage(weighted);
}

/** "1h 42m" (or "42m" under an hour), for the Progress focus readout. */
export function formatFocusDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  if (hours <= 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}
