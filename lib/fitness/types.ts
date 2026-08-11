export const WORKOUT_TYPES = [
  "Strength",
  "Cardio",
  "Running",
  "Walking",
  "Cycling",
  "Gym",
  "Home workout",
  "Stretching",
  "Other",
] as const;

export interface FitnessLog {
  id: string;
  user_id: string;
  /** "YYYY-MM-DD" */
  date: string;
  completed: boolean;
  workout_type: string | null;
  duration_minutes: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface WeeklyFitnessDay {
  /** "YYYY-MM-DD" */
  date: string;
  /** 0 (Sun) – 6 (Sat) */
  dayOfWeek: number;
  completed: boolean;
}

export interface WeeklyFitnessSummary {
  days: WeeklyFitnessDay[];
  completedCount: number;
  totalDays: number;
}

export function clampDuration(value: number): number {
  return Math.max(0, Math.round(value));
}
