import type { DayTrendPoint } from "@/lib/progress/trends";

const WEEKDAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"]; // index = dayOfWeek, 0=Sun

/** Short single/2-letter weekday label for a trend point, e.g. "M", "T". */
export function weekdayLetter(point: DayTrendPoint): string {
  return WEEKDAY_LETTERS[point.dayOfWeek];
}

/** "Mon 11" style label, used for tooltips and the 30/90-day sparse ticks. */
export function shortDateLabel(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric" }).format(dt);
}

/**
 * Which point indices should get a visible x-axis label, given how many
 * points are on screen. All 7 get one; 30/90-day views only label a
 * handful so labels never overlap.
 */
export function tickIndices(count: number): Set<number> {
  if (count <= 7) return new Set(Array.from({ length: count }, (_, i) => i));
  const maxTicks = count <= 31 ? 6 : 7;
  const step = Math.ceil((count - 1) / (maxTicks - 1));
  const indices = new Set<number>();
  for (let i = 0; i < count; i += step) indices.add(i);
  indices.add(count - 1);
  return indices;
}
