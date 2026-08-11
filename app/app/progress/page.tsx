import { getDashboardContext } from "@/lib/dashboard/session";
import { getDailyProgress, getWeeklyProgress } from "@/lib/progress/queries";
import { toSafeMessage } from "@/lib/errors";
import ProgressDashboard from "@/components/progress/ProgressDashboard";

/**
 * /app/progress — "How am I improving?" Reuses the exact same
 * getDailyProgress()/getWeeklyProgress() queries and the same
 * ProgressDashboard component that used to render inline on /app —
 * moved here as the dedicated analytics destination rather than
 * duplicated. ProgressDashboard already shows Day Score, the
 * routine/hydration/fitness/focus breakdown, and the week strip; deeper
 * analytics (streaks, longer-range trends) aren't implemented in the
 * existing codebase, so they're intentionally left out here rather than
 * invented — this page shows exactly what the underlying data supports
 * today.
 */
export default async function ProgressPage() {
  const { supabase, user, profile, todayDate } = await getDashboardContext();

  let dailyProgress = null;
  let weeklyProgressDays: Awaited<ReturnType<typeof getWeeklyProgress>>["days"] = [];
  let progressLoadError: string | null = null;
  try {
    const [progress, weekly] = await Promise.all([
      getDailyProgress(supabase, user.id, todayDate),
      getWeeklyProgress(supabase, user.id, todayDate, profile?.timezone ?? "Asia/Karachi"),
    ]);
    dailyProgress = progress;
    weeklyProgressDays = weekly.days;
  } catch (err) {
    progressLoadError = toSafeMessage(err, "Failed to load progress.");
  }

  return (
    <>
      <div className="mb-12">
        <h1 className="font-display uppercase leading-[0.9] text-[11vw] md:text-5xl text-bone">
          Progress
        </h1>
        <p className="mt-3 text-mute text-sm">How you&apos;re doing this week.</p>
      </div>

      <section className="rounded-2xl border border-line bg-surface/40 p-6 md:p-10">
        {progressLoadError || !dailyProgress ? (
          <p className="text-red-400 text-sm">
            {progressLoadError ?? "Couldn't load progress."} Try refreshing the page.
          </p>
        ) : (
          <ProgressDashboard
            progress={dailyProgress}
            week={weeklyProgressDays}
            todayDate={todayDate}
          />
        )}
      </section>
    </>
  );
}
