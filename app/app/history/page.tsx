import { getDashboardContext } from "@/lib/dashboard/session";
import ProgressHistory from "@/components/history/ProgressHistory";
import ProgressCharts from "@/components/history/ProgressCharts";

/**
 * /app/history — "How am I doing with my life and routine?" Two parts:
 * the trend charts (ProgressCharts, reading via the read-only
 * getTrendForRange server action) for the reflective/consistency view,
 * and the existing per-day detail browser (ProgressHistory) unchanged
 * below it for "what exactly happened on this specific day". Both are
 * strictly read-only — neither ever creates or backfills daily_tasks,
 * hydration_logs, fitness_logs, or focus_sessions rows.
 */
export default async function HistoryPage() {
  const { todayDate } = await getDashboardContext();

  return (
    <>
      <div className="mb-12">
        <h1 className="font-display uppercase leading-[0.9] text-[11vw] md:text-5xl text-bone">
          History
        </h1>
        <p className="mt-3 font-display text-lg md:text-xl text-bone">See how you showed up.</p>
        <p className="mt-2 max-w-xl text-mute text-sm">
          Track your consistency, understand your patterns, and see your progress over time.
        </p>
      </div>

      <div className="mb-8">
        <ProgressCharts todayDate={todayDate} />
      </div>

      <section className="rounded-2xl border border-line bg-surface/40 p-6 md:p-10">
        <ProgressHistory todayDate={todayDate} />
      </section>
    </>
  );
}
