"use client";

import type { DayTrendPoint } from "@/lib/progress/trends";
import { tickIndices, shortDateLabel, weekdayLetter } from "./chartUtils";

interface DayScoreChartProps {
  points: DayTrendPoint[];
  /** "YYYY-MM-DD" for today — used to highlight today's point. */
  todayDate: string;
}

const WIDTH = 100; // viewBox units; scales responsively via the svg's own width
const HEIGHT = 46;
const PAD_X = 3;
const PAD_TOP = 6;
const PAD_BOTTOM = 10;

/**
 * Day Score across the selected range. Untracked days (hasAnyData:
 * false) are gaps in the line, never plotted as 0% — the line simply
 * breaks and resumes at the next tracked day, and no dot is drawn for
 * that date.
 */
export default function DayScoreChart({ points, todayDate }: DayScoreChartProps) {
  const n = points.length;
  const plotWidth = WIDTH - PAD_X * 2;
  const plotHeight = HEIGHT - PAD_TOP - PAD_BOTTOM;

  const x = (i: number) => (n <= 1 ? WIDTH / 2 : PAD_X + (i / (n - 1)) * plotWidth);
  const y = (score: number) => PAD_TOP + plotHeight * (1 - score / 100);

  // Build one or more polyline segments, breaking at every untracked gap.
  const segments: { x: number; y: number }[][] = [];
  let current: { x: number; y: number }[] = [];
  points.forEach((p, i) => {
    if (p.dayScore === null) {
      if (current.length > 0) segments.push(current);
      current = [];
      return;
    }
    current.push({ x: x(i), y: y(p.dayScore) });
  });
  if (current.length > 0) segments.push(current);

  const ticks = tickIndices(n);
  const hasAnyTrackedDay = points.some((p) => p.dayScore !== null);

  return (
    <div>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        className="w-full h-40 md:h-48 overflow-visible"
        role="img"
        aria-label="Day Score over time"
      >
        {/* Reference lines at 50% and 100% */}
        {[50, 100].map((v) => (
          <line
            key={v}
            x1={PAD_X}
            x2={WIDTH - PAD_X}
            y1={y(v)}
            y2={y(v)}
            stroke="currentColor"
            className="text-line"
            strokeWidth="0.3"
            strokeDasharray={v === 100 ? undefined : "1.2 1.2"}
          />
        ))}

        {segments.map((seg, i) => (
          <polyline
            key={i}
            points={seg.map((pt) => `${pt.x},${pt.y}`).join(" ")}
            fill="none"
            stroke="currentColor"
            className="text-acid"
            strokeWidth="0.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}

        {points.map((p, i) => {
          if (p.dayScore === null) return null;
          const isToday = p.date === todayDate;
          return (
            <circle
              key={p.date}
              cx={x(i)}
              cy={y(p.dayScore)}
              r={isToday ? 1.6 : 1}
              className={isToday ? "fill-acid" : "fill-bone"}
            />
          );
        })}
      </svg>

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

      {!hasAnyTrackedDay && (
        <p className="mt-4 text-mute text-sm">No data tracked in this period yet.</p>
      )}
    </div>
  );
}
