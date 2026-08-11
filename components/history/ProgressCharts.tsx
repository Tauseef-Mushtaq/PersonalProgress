"use client";

import { useEffect, useState, useTransition } from "react";
import { getTrendForRange, type TrendRangeDays } from "@/lib/progress/actions";
import type { DayTrendPoint, TrendSummary } from "@/lib/progress/trends";
import RangeSelector from "./RangeSelector";
import DayScoreChart from "./DayScoreChart";
import TaskCompletionChart from "./TaskCompletionChart";
import HydrationChart from "./HydrationChart";
import FitnessChart from "./FitnessChart";
import FocusChart from "./FocusChart";
import HistorySummary from "./HistorySummary";

interface ProgressChartsProps {
  /** "YYYY-MM-DD" for today, in the user's profile timezone. */
  todayDate: string;
}

/**
 * Client-side range switcher for the whole charts section. Changing the
 * range calls the read-only getTrendForRange() server action — it never
 * creates or modifies daily_tasks/hydration_logs/fitness_logs/
 * focus_sessions, it only reads existing rows for the new date window.
 */
export default function ProgressCharts({ todayDate }: ProgressChartsProps) {
  const [range, setRange] = useState<TrendRangeDays>(7);
  const [points, setPoints] = useState<DayTrendPoint[] | null>(null);
  const [summary, setSummary] = useState<TrendSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function load(nextRange: TrendRangeDays) {
    setRange(nextRange);
    setError(null);
    startTransition(async () => {
      const result = await getTrendForRange(nextRange);
      if (result.ok) {
        setPoints(result.points);
        setSummary(result.summary);
      } else {
        setPoints(null);
        setSummary(null);
        setError(result.error);
      }
    });
  }

  useEffect(() => {
    load(7);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <p className="font-mono text-xs tracking-[0.3em] text-acid">TRENDS</p>
        <RangeSelector value={range} onChange={load} disabled={isPending} />
      </div>

      {isPending && !points && <p className="text-mute text-sm">Loading…</p>}

      {error && <p className="font-mono text-[11px] tracking-[0.1em] text-red-400">{error}</p>}

      {points && summary && (
        <>
          <section className="rounded-2xl border border-line bg-surface/40 p-6 md:p-10">
            <p className="font-mono text-xs tracking-[0.3em] text-acid mb-6">DAY SCORE</p>
            <DayScoreChart points={points} todayDate={todayDate} />
          </section>

          <section className="rounded-2xl border border-line bg-surface/40 p-6 md:p-10">
            <p className="font-mono text-xs tracking-[0.3em] text-acid mb-6">CONSISTENCY</p>
            <HistorySummary summary={summary} />
          </section>

          <div className="grid md:grid-cols-2 gap-8">
            <section className="rounded-2xl border border-line bg-surface/40 p-6 md:p-10">
              <p className="font-mono text-xs tracking-[0.3em] text-acid mb-6">TASK COMPLETION</p>
              <TaskCompletionChart points={points} todayDate={todayDate} />
            </section>

            <section className="rounded-2xl border border-line bg-surface/40 p-6 md:p-10">
              <p className="font-mono text-xs tracking-[0.3em] text-acid mb-6">HYDRATION</p>
              <HydrationChart points={points} todayDate={todayDate} />
            </section>

            <section className="rounded-2xl border border-line bg-surface/40 p-6 md:p-10">
              <p className="font-mono text-xs tracking-[0.3em] text-acid mb-6">FITNESS</p>
              <FitnessChart points={points} todayDate={todayDate} />
            </section>

            <section className="rounded-2xl border border-line bg-surface/40 p-6 md:p-10">
              <p className="font-mono text-xs tracking-[0.3em] text-acid mb-6">FOCUS</p>
              <FocusChart points={points} todayDate={todayDate} />
            </section>
          </div>
        </>
      )}
    </div>
  );
}
