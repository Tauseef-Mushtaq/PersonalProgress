"use client";

import type { DayTrendPoint } from "@/lib/progress/trends";
import { tickIndices, shortDateLabel, weekdayLetter } from "./chartUtils";

interface FitnessChartProps {
  points: DayTrendPoint[];
  todayDate: string;
}

/**
 * A compact activity strip: one square per day. Filled acid = completed,
 * outlined = fitness_logs row exists but not completed, dashed/dim = no
 * fitness_logs row at all for that date (never treated as "missed").
 */
export default function FitnessChart({ points, todayDate }: FitnessChartProps) {
  const n = points.length;
  const ticks = tickIndices(n);
  const anyTracked = points.some((p) => p.fitness.hasRecord);
  const gapPx = n > 31 ? 1 : n > 7 ? 3 : 6;

  return (
    <div>
      <div
        className="grid"
        style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, gap: `${gapPx}px` }}
      >
        {points.map((p) => {
          const isToday = p.date === todayDate;
          let cls = "border border-dashed border-line/60"; // no record
          let label = `${p.date} — no fitness record`;
          if (p.fitness.hasRecord) {
            if (p.fitness.completed) {
              cls = isToday ? "bg-acid" : "bg-acid/70";
              label = `${p.date} — fitness completed`;
            } else {
              cls = "border border-line";
              label = `${p.date} — not completed`;
            }
          }
          return (
            <div
              key={p.date}
              title={label}
              className={`aspect-square rounded-[3px] ${cls}`}
            />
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

      {!anyTracked && <p className="mt-3 text-mute text-sm">No fitness logged in this period yet.</p>}
    </div>
  );
}
