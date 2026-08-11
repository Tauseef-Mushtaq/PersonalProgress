"use client";

import { useState, useTransition } from "react";
import { toggleFitnessCompletion, updateFitnessDetails } from "@/lib/fitness/actions";
import { WORKOUT_TYPES, type FitnessLog, type WeeklyFitnessSummary } from "@/lib/fitness/types";

const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

interface FitnessTrackerProps {
  initialLog: FitnessLog | null;
  initialWeek: WeeklyFitnessSummary;
  /** "YYYY-MM-DD" for today, used to know which week-day cell is "today". */
  todayDate: string;
}

export default function FitnessTracker({ initialLog, initialWeek, todayDate }: FitnessTrackerProps) {
  const [completed, setCompleted] = useState(initialLog?.completed ?? false);
  const [workoutType, setWorkoutType] = useState(initialLog?.workout_type ?? "");
  const [duration, setDuration] = useState(initialLog?.duration_minutes ?? 0);
  const [notes, setNotes] = useState(initialLog?.notes ?? "");
  const [week, setWeek] = useState(initialWeek);
  const [error, setError] = useState<string | null>(null);
  const [savingDetails, setSavingDetails] = useState(false);
  const [, startTransition] = useTransition();

  function flashError(message: string) {
    setError(message);
    window.setTimeout(() => setError(null), 3000);
  }

  function handleToggleComplete() {
    const previous = completed;
    const previousWeek = week;
    const next = !completed;

    // Optimistic: flip immediately, reconcile the week strip too.
    setCompleted(next);
    setWeek((w) => ({
      ...w,
      days: w.days.map((d) => (d.date === todayDate ? { ...d, completed: next } : d)),
      completedCount: w.completedCount + (next ? 1 : -1),
    }));
    setError(null);

    startTransition(async () => {
      const result = await toggleFitnessCompletion(next);
      if (!result.ok) {
        setCompleted(previous);
        setWeek(previousWeek);
        flashError(result.error);
      }
    });
  }

  function handleDetailsBlurSave() {
    setSavingDetails(true);
    const previousType = workoutType;
    const previousDuration = duration;
    const previousNotes = notes;

    startTransition(async () => {
      const result = await updateFitnessDetails({
        workoutType: workoutType || null,
        durationMinutes: duration,
        notes: notes || null,
      });
      setSavingDetails(false);
      if (!result.ok) {
        setWorkoutType(previousType);
        setDuration(previousDuration);
        setNotes(previousNotes);
        flashError(result.error);
      }
    });
  }

  return (
    <div>
      <div className="flex items-baseline justify-between gap-4 mb-6">
        <div>
          <p className="font-mono text-xs tracking-[0.3em] text-acid mb-1">FITNESS</p>
          <p className="text-mute text-sm">Today&apos;s workout</p>
        </div>
        <button
          type="button"
          role="checkbox"
          aria-checked={completed}
          aria-label={completed ? "Mark workout incomplete" : "Mark workout complete"}
          onClick={handleToggleComplete}
          className={[
            "shrink-0 h-9 w-9 rounded-full border flex items-center justify-center transition-colors",
            completed
              ? "border-acid bg-acid text-ink"
              : "border-line text-transparent hover:border-acid/70",
          ].join(" ")}
        >
          <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" aria-hidden>
            <path
              d="M3 8.5L6.2 11.5L13 4.5"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>

      <div className="grid sm:grid-cols-2 gap-4 mb-8">
        <label className="block">
          <span className="font-mono text-[10px] tracking-[0.2em] text-acidDim">WORKOUT TYPE</span>
          <select
            value={workoutType}
            onChange={(e) => setWorkoutType(e.target.value)}
            onBlur={handleDetailsBlurSave}
            className="mt-2 w-full rounded-lg border border-line bg-surface/40 px-3 py-2.5 text-sm text-bone focus:border-acid focus:outline-none"
          >
            <option value="">Select…</option>
            {WORKOUT_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="font-mono text-[10px] tracking-[0.2em] text-acidDim">DURATION (MIN)</span>
          <input
            type="number"
            min={0}
            max={600}
            value={duration}
            onChange={(e) => setDuration(Math.max(0, Number(e.target.value) || 0))}
            onBlur={handleDetailsBlurSave}
            className="mt-2 w-full rounded-lg border border-line bg-surface/40 px-3 py-2.5 text-sm text-bone focus:border-acid focus:outline-none"
          />
        </label>

        <label className="block sm:col-span-2">
          <span className="font-mono text-[10px] tracking-[0.2em] text-acidDim">NOTES</span>
          <input
            type="text"
            maxLength={500}
            value={notes}
            placeholder="Upper body, legs, easy pace…"
            onChange={(e) => setNotes(e.target.value)}
            onBlur={handleDetailsBlurSave}
            className="mt-2 w-full rounded-lg border border-line bg-surface/40 px-3 py-2.5 text-sm text-bone placeholder:text-mute/50 focus:border-acid focus:outline-none"
          />
        </label>
      </div>

      <div>
        <div className="flex items-baseline justify-between gap-4 mb-3">
          <p className="font-mono text-xs tracking-[0.3em] text-acid">THIS WEEK</p>
          <p className="font-display text-lg text-bone tabular-nums">
            {week.completedCount} <span className="text-mute text-sm">/ {week.totalDays} DAYS</span>
          </p>
        </div>
        <div className="grid grid-cols-7 gap-1.5 sm:gap-3">
          {week.days.map((day, i) => {
            const isToday = day.date === todayDate;
            return (
              <div
                key={day.date}
                className={[
                  "flex flex-col items-center justify-center aspect-square rounded-full border min-w-0",
                  day.completed
                    ? "border-acid bg-acid/10 text-acid"
                    : "border-line text-mute",
                  isToday ? "ring-1 ring-acid/50" : "",
                ].join(" ")}
              >
                <span className="font-mono text-[10px] sm:text-xs">{DAY_LETTERS[i]}</span>
              </div>
            );
          })}
        </div>
      </div>

      {savingDetails && (
        <p className="mt-3 font-mono text-[11px] tracking-[0.1em] text-mute">Saving…</p>
      )}
      {error && (
        <p className="mt-3 font-mono text-[11px] tracking-[0.1em] text-red-400">{error}</p>
      )}
    </div>
  );
}
