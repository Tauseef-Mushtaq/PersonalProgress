"use client";

import type { DayTrendPoint } from "@/lib/progress/trends";
import { tickIndices, shortDateLabel, weekdayLetter } from "./chartUtils";

interface TaskCompletionChartProps {
  points: DayTrendPoint[];
  todayDate: string;
}

/**
 * completed/total tasks per day. A day with no daily_tasks snapshot
 * (routine.hasRecord === false) draws as an empty dashed-outline slot,
 * not a 0%-filled bar — there's a real difference between "did none of
 * the planned tasks" and "the day was never opened/tracked".
 */
export default function TaskCompletionChart({ points, todayDate }: TaskCompletionChartProps) {
  const n = points.length;
  const ticks = tickIndices(n);
  const anyTracked = points.some((p) => p.routine.hasRecord);
  const gapPx = n > 31 ? 1 : n > 7 ? 2 : 4;

  return (
    <div>
      <div className="flex items-end h-28 md:h-32" style={{ gap: `${gapPx}px` }}>
        {points.map((p) => {
          const isToday = p.date === todayDate;
          if (!p.routine.hasRecord) {
            return (
              <div
                key={p.date}
                title={`${p.date} — no routine tracked`}
                className="flex-1 h-full rounded-t-sm border border-dashed border-line/60"
              />
            );
          }
          const heightPct = Math.max(4, p.routine.percentage);
          return (
            <div
              key={p.date}
              title={`${p.date} — ${p.routine.completed}/${p.routine.total} tasks (${p.routine.percentage}%)`}
              className="flex-1 h-full flex items-end"
            >
              <div
                style={{ height: `${heightPct}%` }}
                className={`w-full rounded-t-sm ${isToday ? "bg-acid" : "bg-acid/50"}`}
              />
            </div>
          );
        })}
      </div>

      <div className="mt-2 flex justify-between font-mono text-[9px] md:text-[10px] tracking-[0.1em] text-mute">
        {points.map((p, i) =>
          ticks.has(i) ? (
            <span key={p.date} className={p.date === todayDate ? "text-acid" : undefined}>
              {n <= 7 ? weekdayLetter(p) : shortDateLabel(p.date)}
            </span>
          ) : (
            <span key={p.date} aria-hidden />
          )
        )}
      </div>

      {!anyTracked && <p className="mt-4 text-mute text-sm">No routine tracked in this period yet.</p>}
    </div>
  );
}
