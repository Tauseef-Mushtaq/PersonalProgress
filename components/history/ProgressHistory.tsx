"use client";

import { useEffect, useState, useTransition } from "react";
import { getProgressForDate } from "@/lib/progress/actions";
import { formatFocusDuration } from "@/lib/progress/types";
import type { DailyProgressDetail } from "@/lib/progress/queries";

interface ProgressHistoryProps {
  /** "YYYY-MM-DD" for today (in the user's profile timezone) — the upper bound for date selection. */
  todayDate: string;
}

/** Shifts a "YYYY-MM-DD" string by `deltaDays`, staying string-based/UTC to avoid local-timezone drift. */
function shiftDate(date: string, deltaDays: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

function formatDateLabel(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(dt);
}

function formatClock(hhmmss: string): string {
  const [h, m] = hhmmss.split(":");
  const hour = parseInt(h, 10);
  const period = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${m} ${period}`;
}

export default function ProgressHistory({ todayDate }: ProgressHistoryProps) {
  const [selectedDate, setSelectedDate] = useState(() => shiftDate(todayDate, -1));
  const [detail, setDetail] = useState<DailyProgressDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function loadDate(date: string) {
    setSelectedDate(date);
    setError(null);
    startTransition(async () => {
      const result = await getProgressForDate(date);
      if (result.ok) {
        setDetail(result.detail);
      } else {
        setDetail(null);
        setError(result.error);
      }
    });
  }

  // Load the initial (yesterday) date on mount.
  useEffect(() => {
    loadDate(selectedDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isToday = selectedDate === todayDate;

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6">
        <div>
          <p className="font-mono text-xs tracking-[0.3em] text-acid mb-1">HISTORY</p>
          <p className="text-mute text-sm">Look back at any day.</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => loadDate(shiftDate(selectedDate, -1))}
            aria-label="Previous day"
            className="shrink-0 h-9 w-9 rounded-full border border-line text-bone hover:border-acid hover:text-acid transition-colors flex items-center justify-center"
          >
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden>
              <path d="M10 3L5 8l5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          <input
            type="date"
            value={selectedDate}
            max={todayDate}
            onChange={(e) => e.target.value && loadDate(e.target.value)}
            className="min-w-0 rounded-lg border border-line bg-surface/40 px-3 py-2 text-sm text-bone focus:border-acid focus:outline-none [color-scheme:dark]"
          />

          <button
            type="button"
            onClick={() => !isToday && loadDate(shiftDate(selectedDate, 1))}
            disabled={isToday}
            aria-label="Next day"
            className="shrink-0 h-9 w-9 rounded-full border border-line text-bone hover:border-acid hover:text-acid transition-colors flex items-center justify-center disabled:opacity-30 disabled:hover:border-line disabled:hover:text-bone"
          >
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden>
              <path d="M6 3l5 5-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>

      <p className="font-display text-lg md:text-xl text-bone mb-6">
        {formatDateLabel(selectedDate)}
        {isToday && <span className="text-mute text-sm font-body normal-case"> · today (so far)</span>}
      </p>

      {isPending && <p className="text-mute text-sm">Loading…</p>}

      {!isPending && error && (
        <p className="font-mono text-[11px] tracking-[0.1em] text-red-400">{error}</p>
      )}

      {!isPending && !error && detail && (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center gap-6 mb-8">
            <div className="shrink-0">
              <p className="font-display text-5xl text-bone tabular-nums leading-none">
                {detail.dayScore}
                <span className="text-mute text-xl">%</span>
              </p>
              <p className="mt-1 font-mono text-[10px] tracking-[0.2em] text-mute">DAY SCORE</p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 flex-1 w-full">
              <div className="rounded-xl border border-line bg-ink/40 p-3">
                <p className="font-mono text-[9px] tracking-[0.2em] text-acidDim">ROUTINE</p>
                <p className="font-display text-lg text-bone mt-1 tabular-nums">
                  {detail.routine.completed} / {detail.routine.total}
                </p>
                <p className="text-mute text-[11px]">{detail.routine.percentage}%</p>
              </div>
              <div className="rounded-xl border border-line bg-ink/40 p-3">
                <p className="font-mono text-[9px] tracking-[0.2em] text-acidDim">HYDRATION</p>
                <p className="font-display text-lg text-bone mt-1 tabular-nums">
                  {detail.hydration.glasses} / {detail.hydration.goal}
                </p>
                <p className="text-mute text-[11px]">{detail.hydration.percentage}%</p>
              </div>
              <div className="rounded-xl border border-line bg-ink/40 p-3">
                <p className="font-mono text-[9px] tracking-[0.2em] text-acidDim">FITNESS</p>
                <p className="font-display text-lg text-bone mt-1">
                  {detail.fitness.completed ? "Done" : "Not yet"}
                </p>
                <p className="text-mute text-[11px]">{detail.fitness.percentage}%</p>
              </div>
              <div className="rounded-xl border border-line bg-ink/40 p-3">
                <p className="font-mono text-[9px] tracking-[0.2em] text-acidDim">FOCUS</p>
                <p className="font-display text-lg text-bone mt-1 tabular-nums">
                  {formatFocusDuration(detail.focus.seconds)}
                </p>
                <p className="text-mute text-[11px]">{detail.focus.percentage}%</p>
              </div>
            </div>
          </div>

          <div>
            <p className="font-mono text-xs tracking-[0.3em] text-acid mb-3">
              TASKS {detail.tasks.length > 0 && `(${detail.routine.completed} / ${detail.routine.total})`}
            </p>
            {detail.tasks.length === 0 ? (
              <p className="text-mute text-sm">
                {isToday
                  ? "No routine snapshot yet today — open Today's Routine above to start one."
                  : "No routine snapshot exists for this date."}
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {detail.tasks.map((task) => (
                  <li
                    key={task.id}
                    className="flex items-center gap-3 rounded-lg border border-line bg-surface/40 px-3 py-2.5"
                  >
                    <span
                      className={[
                        "shrink-0 h-5 w-5 rounded-full border flex items-center justify-center",
                        task.completed
                          ? "border-acid bg-acid text-ink"
                          : "border-line text-transparent",
                      ].join(" ")}
                      aria-hidden
                    >
                      <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none">
                        <path
                          d="M3 8.5L6.2 11.5L13 4.5"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                    <span className="font-mono text-xs text-mute w-24 shrink-0 tabular-nums">
                      {formatClock(task.start_time)}
                    </span>
                    <span
                      className={[
                        "text-sm truncate",
                        task.completed ? "text-bone" : "text-mute",
                      ].join(" ")}
                    >
                      {task.title}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
