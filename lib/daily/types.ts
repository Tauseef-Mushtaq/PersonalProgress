import type { ScheduleCategory } from "@/lib/schedules/types";

export interface DailyTask {
  id: string;
  user_id: string;
  schedule_item_id: string | null;
  /** "YYYY-MM-DD" */
  date: string;
  title: string;
  description: string | null;
  start_time: string;
  end_time: string;
  category: ScheduleCategory;
  sort_order: number;
  completed: boolean;
  completed_at: string | null;
}

export interface DayProgress {
  completed: number;
  total: number;
  /** 0-100, rounded. 0 when total is 0. */
  percent: number;
}

export function computeProgress(tasks: DailyTask[]): DayProgress {
  const total = tasks.length;
  const completed = tasks.filter((t) => t.completed).length;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  return { completed, total, percent };
}
