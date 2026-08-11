import Link from "next/link";
import { getDashboardContext } from "@/lib/dashboard/session";
import { getOrInitializeDay } from "@/lib/daily/queries";
import { getHydrationGlassesForDate } from "@/lib/hydration/queries";
import { getFitnessForDate, getWeeklyFitness } from "@/lib/fitness/queries";
import {
  getActiveOrPausedFocusSession,
  getFocusSessionsForDate,
  getWeeklyFocus,
} from "@/lib/focus/queries";
import { getDailyProgress } from "@/lib/progress/queries";
import { toSafeMessage } from "@/lib/errors";
import TodayRoutine from "@/components/routine/TodayRoutine";
import HydrationTracker from "@/components/routine/HydrationTracker";
import FitnessTracker from "@/components/routine/FitnessTracker";
import FocusTracker from "@/components/routine/FocusTracker";

/**
 * /app — "What do I need to do today?" Today's routine, hydration,
 * fitness, and focus, plus a small Day Score summary linking through to
 * the deeper /app/progress view. Weekly schedule management moved to
 * /app/schedule, and full progress/history moved to /app/progress and
 * /app/history respectively — see those pages for that functionality.
 * All data fetching below reuses the exact same query functions those
 * pages use; nothing here is a new calculation.
 */
export default async function AppHome() {
  const { supabase, user, profile, todayDate, todayDateLabel } = await getDashboardContext();

  let todayTasks;
  let todayLoadError: string | null = null;
  try {
    todayTasks = await getOrInitializeDay(supabase, user.id, todayDate, profile?.timezone ?? "Asia/Karachi");
  } catch (err) {
    todayLoadError = toSafeMessage(err, "Failed to load today's routine.");
  }

  let hydrationGlasses = 0;
  let hydrationLoadError: string | null = null;
  try {
    hydrationGlasses = await getHydrationGlassesForDate(supabase, user.id, todayDate);
  } catch (err) {
    hydrationLoadError = toSafeMessage(err, "Failed to load hydration.");
  }

  let fitnessLog = null;
  let weeklyFitness = null;
  let fitnessLoadError: string | null = null;
  try {
    [fitnessLog, weeklyFitness] = await Promise.all([
      getFitnessForDate(supabase, user.id, todayDate),
      getWeeklyFitness(supabase, user.id, todayDate, profile?.timezone ?? "Asia/Karachi"),
    ]);
  } catch (err) {
    fitnessLoadError = toSafeMessage(err, "Failed to load fitness.");
  }

  let focusSession = null;
  let focusTodaySessions: Awaited<ReturnType<typeof getFocusSessionsForDate>> = [];
  let focusWeekSeconds = 0;
  let focusLoadError: string | null = null;
  try {
    const [session, todaySessions, weeklyFocus] = await Promise.all([
      getActiveOrPausedFocusSession(supabase, user.id),
      getFocusSessionsForDate(supabase, user.id, todayDate),
      getWeeklyFocus(supabase, user.id, todayDate, profile?.timezone ?? "Asia/Karachi"),
    ]);
    focusSession = session;
    focusTodaySessions = todaySessions;
    focusWeekSeconds = weeklyFocus.totalSeconds;
  } catch (err) {
    focusLoadError = toSafeMessage(err, "Failed to load focus.");
  }
  const focusTodaySeconds = focusTodaySessions.reduce((sum, s) => sum + s.duration_seconds, 0);

  let dayScore: number | null = null;
  let progressLoadError: string | null = null;
  try {
    const progress = await getDailyProgress(supabase, user.id, todayDate);
    dayScore = progress.dayScore;
  } catch (err) {
    progressLoadError = toSafeMessage(err, "Failed to load progress.");
  }

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6 mb-12">
        <div>
          <h1 className="font-display uppercase leading-[0.9] text-[11vw] md:text-5xl text-bone">
            Your day
          </h1>
          <p className="mt-3 text-mute text-sm">
            Signed in as {user.email}
            {profile?.timezone && ` · ${profile.timezone}`}
          </p>
        </div>

        <Link
          href="/app/progress"
          className="rounded-2xl border border-line bg-surface/40 px-6 py-4 hover:border-acid transition-colors text-left sm:text-right"
        >
          <p className="font-mono text-[10px] tracking-[0.2em] text-mute mb-1">
            DAY SCORE — VIEW PROGRESS →
          </p>
          <p className="font-display text-4xl text-bone tabular-nums leading-none">
            {progressLoadError || dayScore === null ? "—" : dayScore}
            {dayScore !== null && <span className="text-mute text-xl">%</span>}
          </p>
        </Link>
      </div>

      <section className="rounded-2xl border border-line bg-surface/40 p-6 md:p-10 mb-8">
        {todayLoadError || !todayTasks ? (
          <p className="text-red-400 text-sm">
            {todayLoadError ?? "Couldn't load today's routine."} Try refreshing the page.
          </p>
        ) : (
          <TodayRoutine initialTasks={todayTasks} dateLabel={todayDateLabel} />
        )}
      </section>

      <section className="rounded-2xl border border-line bg-surface/40 p-6 md:p-10 mb-8">
        {hydrationLoadError ? (
          <p className="text-red-400 text-sm">
            {hydrationLoadError} Try refreshing the page.
          </p>
        ) : (
          <HydrationTracker initialGlasses={hydrationGlasses} />
        )}
      </section>

      <section className="rounded-2xl border border-line bg-surface/40 p-6 md:p-10 mb-8">
        {fitnessLoadError || !weeklyFitness ? (
          <p className="text-red-400 text-sm">
            {fitnessLoadError ?? "Couldn't load fitness."} Try refreshing the page.
          </p>
        ) : (
          <FitnessTracker
            initialLog={fitnessLog}
            initialWeek={weeklyFitness}
            todayDate={todayDate}
          />
        )}
      </section>

      <section className="rounded-2xl border border-line bg-surface/40 p-6 md:p-10">
        {focusLoadError ? (
          <p className="text-red-400 text-sm">
            {focusLoadError} Try refreshing the page.
          </p>
        ) : (
          <FocusTracker
            initialSession={focusSession}
            initialTodaySeconds={focusTodaySeconds}
            initialTodaySessions={focusTodaySessions}
            initialWeekSeconds={focusWeekSeconds}
          />
        )}
      </section>
    </>
  );
}
