import { getDashboardContext } from "@/lib/dashboard/session";
import { getOrInitializeWeek } from "@/lib/schedules/queries";
import { toSafeMessage } from "@/lib/errors";
import WeeklySchedule from "@/components/routine/WeeklySchedule";

/**
 * /app/schedule — "How is my week organized?" Moved as-is from /app:
 * same getOrInitializeWeek() query and the same WeeklySchedule component,
 * with all its existing add/edit/delete/reorder/copy-day/restore-defaults
 * behavior untouched.
 */
export default async function SchedulePage() {
  const { supabase, user, todayDay } = await getDashboardContext();

  let week;
  let weekLoadError: string | null = null;
  try {
    week = await getOrInitializeWeek(supabase, user.id);
  } catch (err) {
    weekLoadError = toSafeMessage(err, "Failed to load your schedule.");
  }

  return (
    <>
      <div className="mb-12">
        <h1 className="font-display uppercase leading-[0.9] text-[11vw] md:text-5xl text-bone">
          Schedule
        </h1>
        <p className="mt-3 text-mute text-sm">Manage your weekly timetable.</p>
      </div>

      <section className="rounded-2xl border border-line bg-surface/40 p-6 md:p-10">
        <p className="font-mono text-xs tracking-[0.3em] text-acid mb-6">WEEKLY SCHEDULE</p>
        {weekLoadError || !week ? (
          <p className="text-red-400 text-sm">
            {weekLoadError ?? "Couldn't load your schedule."} Try refreshing the page.
          </p>
        ) : (
          <WeeklySchedule initialWeek={week} todayDay={todayDay} />
        )}
      </section>
    </>
  );
}
