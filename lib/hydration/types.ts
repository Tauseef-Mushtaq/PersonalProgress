/**
 * Daily hydration goal, in glasses. This is the SINGLE source of truth
 * for this value across the whole project — hydration validation,
 * dashboard UI, the homepage cinematic scene, and progress/Day Score
 * calculations all import it from here (progress re-exports it as
 * HYDRATION_GOAL_GLASSES for naming consistency with its other goal
 * constants, but the underlying value always comes from this file).
 * Do not redeclare this number anywhere else.
 */
export const HYDRATION_GOAL = 14;

export interface HydrationLog {
  id: string;
  user_id: string;
  /** "YYYY-MM-DD" */
  date: string;
  glasses: number;
  created_at: string;
  updated_at: string;
}

export function clampGlasses(value: number): number {
  return Math.max(0, Math.min(HYDRATION_GOAL, value));
}
