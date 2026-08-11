import type { ScheduleCategory } from "./types";

export interface DefaultBlock {
  start_time: string;
  end_time: string;
  title: string;
  category: ScheduleCategory;
}

/**
 * The MYDAY default timetable. Used to seed all 7 days for a brand new
 * user, and as the source of truth for "Restore default" on a single day.
 * Order here is the initial sort_order.
 */
export const DEFAULT_TIMETABLE: DefaultBlock[] = [
  { start_time: "08:00", end_time: "08:30", title: "Wake up, freshen up, breakfast", category: "routine" },
  { start_time: "08:30", end_time: "09:00", title: "Recite Holy Quran", category: "routine" },
  { start_time: "09:00", end_time: "09:30", title: "Sports / exercise", category: "fitness" },
  { start_time: "09:30", end_time: "10:00", title: "Freshen up", category: "routine" },
  { start_time: "10:00", end_time: "11:30", title: "Study Block 1", category: "study" },
  { start_time: "11:30", end_time: "12:00", title: "Break", category: "break" },
  { start_time: "12:00", end_time: "13:00", title: "Study Block 2", category: "study" },
  { start_time: "13:00", end_time: "13:30", title: "Lunch", category: "meal" },
  { start_time: "13:30", end_time: "14:00", title: "Personal space / buffer", category: "personal" },
  { start_time: "14:00", end_time: "15:00", title: "Study Block 3", category: "study" },
  { start_time: "15:00", end_time: "16:00", title: "Nap", category: "sleep" },
  { start_time: "16:00", end_time: "17:00", title: "Study Block 4", category: "study" },
  { start_time: "17:00", end_time: "18:30", title: "Personal space + social media", category: "personal" },
  { start_time: "18:30", end_time: "19:00", title: "Home tasks", category: "routine" },
  { start_time: "19:00", end_time: "19:30", title: "Dinner", category: "meal" },
  { start_time: "19:30", end_time: "20:30", title: "Study Block 5", category: "study" },
  { start_time: "20:30", end_time: "21:00", title: "Free time", category: "personal" },
  { start_time: "21:00", end_time: "23:00", title: "Free time", category: "personal" },
  { start_time: "23:00", end_time: "23:30", title: "Wind down, no screens", category: "routine" },
  // "23:30 Sleep" has no stated end in the spec; end_time is a required,
  // non-null column and items must not cross midnight, so this is closed
  // out at day's end (23:59) rather than left open.
  { start_time: "23:30", end_time: "23:59", title: "Sleep", category: "sleep" },
];
