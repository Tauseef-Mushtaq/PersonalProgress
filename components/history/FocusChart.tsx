"use client";

import type { DayTrendPoint } from "@/lib/progress/trends";
import { formatFocusDuration } from "@/lib/progress/types";
import { tickIndices, shortDateLabel, weekdayLetter } from "./chartUtils";

interface FocusChartProps {
  points: DayTrendPoint[];
  todayDate: string;
}

/**
 * Focus time per day, scaled against the highest value actually present
 * in the range (not a fixed goal) so the chart stays legible whether the
 * user typically focuses for 20 minutes or 4 hours. A day with no
 * completed focus_sessions draws as an empty dashed slot, not a 0 bar.
 */
export default function FocusChart({ points, todayDate }: FocusChartProps) {
  const n = points.length;
  const ticks = tickIndices(n);
  const tracked = points.filter((p) => p.focus.hasRecord);
  const maxSeconds = Math.max(1, ...tracked.map((p) => p.focus.seconds));
  const gapPx = n > 31 ? 1 : n > 7 ? 2 : 4;

  return (
    <div>
      <div className="flex items-end h-28 md:h-32" style={{ gap: `${gapPx}px` }}>
        {points.map((p) => {
          const isToday = p.date === todayDate;
          if (!p.focus.hasRecord) {
            return (
              <div
                key={p.date}
                title={`${p.date} — no focus recorded`}
                className="flex-1 h-full rounded-t-sm border border-dashed border-line/60"
              />
            );
          }
          const heightPct = Math.max(4, (p.focus.seconds / maxSeconds) * 100);
          return (
            <div
              key={p.date}
              title={`${p.date} — ${formatFocusDuration(p.focus.seconds)}`}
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

      {tracked.length === 0 && <p className="mt-4 text-mute text-sm">No focus sessions in this period yet.</p>}
    </div>
  );
}
