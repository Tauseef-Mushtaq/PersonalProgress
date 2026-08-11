"use client";

import type { DayTrendPoint } from "@/lib/progress/trends";
import { tickIndices, shortDateLabel, weekdayLetter } from "./chartUtils";

interface HydrationChartProps {
  points: DayTrendPoint[];
  todayDate: string;
}

/**
 * Glasses logged per day, against the shared HYDRATION_GOAL_GLASSES
 * (imported transitively via each point's hydration.goal — never a
 * second hardcoded 14 here). A day with no hydration_logs row draws as
 * an empty dashed slot, not a 0-glasses bar.
 */
export default function HydrationChart({ points, todayDate }: HydrationChartProps) {
  const n = points.length;
  const ticks = tickIndices(n);
  const goal = points.find((p) => p.hydration.hasRecord)?.hydration.goal ?? points[0]?.hydration.goal ?? 1;
  const anyTracked = points.some((p) => p.hydration.hasRecord);
  const gapPx = n > 31 ? 1 : n > 7 ? 2 : 4;

  return (
    <div>
      <div className="relative flex items-end h-28 md:h-32" style={{ gap: `${gapPx}px` }}>
        <div
          className="absolute left-0 right-0 border-t border-dashed border-mute/40"
          style={{ bottom: "100%" }}
          aria-hidden
        />
        {points.map((p) => {
          const isToday = p.date === todayDate;
          if (!p.hydration.hasRecord) {
            return (
              <div
                key={p.date}
                title={`${p.date} — no hydration logged`}
                className="flex-1 h-full rounded-t-sm border border-dashed border-line/60"
              />
            );
          }
          const heightPct = Math.max(4, Math.min(100, (p.hydration.glasses / goal) * 100));
          return (
            <div
              key={p.date}
              title={`${p.date} — ${p.hydration.glasses}/${p.hydration.goal} glasses`}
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

      <p className="mt-3 font-mono text-[10px] tracking-[0.15em] text-mute">GOAL — {goal} GLASSES</p>

      {!anyTracked && <p className="mt-2 text-mute text-sm">No hydration logged in this period yet.</p>}
    </div>
  );
}
