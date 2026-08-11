import { getDashboardContext } from "@/lib/dashboard/session";
import ProgressHistory from "@/components/history/ProgressHistory";

/**
 * /app/history — "What did I do on previous days?" Moved as-is from
 * /app: same ProgressHistory component, which itself is strictly
 * read-only (see lib/progress/queries.ts / actions.ts) — browsing here
 * never creates or modifies daily tasks, hydration, fitness, or focus
 * rows, and never allows a date after "today" in the user's timezone.
 */
export default async function HistoryPage() {
  const { todayDate } = await getDashboardContext();

  return (
    <>
      <div className="mb-12">
        <h1 className="font-display uppercase leading-[0.9] text-[11vw] md:text-5xl text-bone">
          History
        </h1>
        <p className="mt-3 text-mute text-sm">Browse your previous days.</p>
      </div>

      <section className="rounded-2xl border border-line bg-surface/40 p-6 md:p-10">
        <ProgressHistory todayDate={todayDate} />
      </section>
    </>
  );
}
