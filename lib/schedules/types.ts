/**
 * Day-of-week convention used everywhere in the app: 0 = Sunday ... 6 =
 * Saturday. Do not introduce a second representation anywhere else.
 */
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const DAYS_OF_WEEK: DayOfWeek[] = [0, 1, 2, 3, 4, 5, 6];

export const DAY_LABELS: Record<DayOfWeek, string> = {
  0: "SUN",
  1: "MON",
  2: "TUE",
  3: "WED",
  4: "THU",
  5: "FRI",
  6: "SAT",
};

export const DAY_NAMES: Record<DayOfWeek, string> = {
  0: "Sunday",
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
};

export type ScheduleCategory =
  | "routine"
  | "study"
  | "fitness"
  | "personal"
  | "meal"
  | "sleep"
  | "break";

export const SCHEDULE_CATEGORIES: ScheduleCategory[] = [
  "routine",
  "study",
  "fitness",
  "personal",
  "meal",
  "sleep",
  "break",
];

export interface ScheduleItem {
  id: string;
  schedule_id: string;
  title: string;
  description: string | null;
  /** "HH:MM" or "HH:MM:SS" (Postgres `time`) */
  start_time: string;
  end_time: string;
  category: ScheduleCategory;
  sort_order: number;
}

export interface Schedule {
  id: string;
  user_id: string;
  day_of_week: DayOfWeek;
  name: string;
  items: ScheduleItem[];
}

/** Full week, keyed by day_of_week. */
export type WeekSchedule = Record<DayOfWeek, Schedule>;

/** Shape sent up from the client when adding/editing an item. */
export interface ScheduleItemInput {
  title: string;
  description?: string | null;
  start_time: string;
  end_time: string;
  category: ScheduleCategory;
}
