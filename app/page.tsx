import Nav from '@/components/nav/Nav';
import Hero from '@/components/hero/Hero';
import RoutineScene from '@/components/scenes/RoutineScene';
import ChapterRail from '@/components/scenes/ChapterRail';
import HydrationScene from '@/components/scenes/HydrationScene';
import FitnessScene from '@/components/scenes/FitnessScene';
import FocusScene from '@/components/scenes/FocusScene';
import ProgressScene from '@/components/scenes/ProgressScene';
import ScrollRefresh from '@/components/ScrollRefresh';
import { createClient } from '@/lib/supabase/server';
import {
  formatDateInTimezone,
  getDailyTasksForDate,
} from '@/lib/daily/queries';
import { computeProgress } from '@/lib/daily/types';
import { getHydrationGlassesForDate } from '@/lib/hydration/queries';
import { getWeeklyFitness } from '@/lib/fitness/queries';
import { getFocusForDate } from '@/lib/focus/queries';
import { getDailyProgress } from '@/lib/progress/queries';
import type { DailyProgress } from '@/lib/progress/types';
import { HYDRATION_GOAL } from '@/lib/hydration/types';

/**
 * Best-effort: if the visitor is logged in and already has today's
 * routine generated (they've opened /app today), show the real count.
 * Never generates data here — this is the marketing page, not /app —
 * and any failure just falls back to the placeholder metric.
 */
async function getDailyTasksHeroValue(): Promise<string | undefined> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return undefined;

    const { data: profile } = await supabase
      .from('profiles')
      .select('timezone')
      .eq('user_id', user.id)
      .maybeSingle();
    const timezone = profile?.timezone ?? 'Asia/Karachi';
    const today = formatDateInTimezone(new Date(), timezone);

    const tasks = await getDailyTasksForDate(supabase, user.id, today);
    if (tasks.length === 0) return undefined;

    const { completed, total } = computeProgress(tasks);
    return `${completed} / ${total}`;
  } catch {
    return undefined;
  }
}

/**
 * Reads (never creates) today's real hydration count for a logged-in
 * visitor. Returns undefined for logged-out visitors or on any failure,
 * so both Hero and HydrationScene fall back to their demo values.
 */
async function getHydrationHeroValue(): Promise<number | undefined> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return undefined;

    const { data: profile } = await supabase
      .from('profiles')
      .select('timezone')
      .eq('user_id', user.id)
      .maybeSingle();
    const timezone = profile?.timezone ?? 'Asia/Karachi';
    const today = formatDateInTimezone(new Date(), timezone);

    return await getHydrationGlassesForDate(supabase, user.id, today);
  } catch {
    return undefined;
  }
}

/**
 * Reads (never creates) the visitor's real weekly fitness pattern, when
 * logged in. Returns undefined for logged-out visitors or on any
 * failure, so FitnessScene falls back to its demo pattern. Side-effect
 * free: getWeeklyFitness only reads fitness_logs, it never initializes
 * today's row — that only happens from the dashboard.
 */
async function getFitnessHeroValue(): Promise<
  { week: boolean[]; completedCount: number } | undefined
> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return undefined;

    const { data: profile } = await supabase
      .from('profiles')
      .select('timezone')
      .eq('user_id', user.id)
      .maybeSingle();
    const timezone = profile?.timezone ?? 'Asia/Karachi';
    const today = formatDateInTimezone(new Date(), timezone);

    const summary = await getWeeklyFitness(supabase, user.id, today, timezone);
    return {
      week: summary.days.map((d) => d.completed),
      completedCount: summary.completedCount,
    };
  } catch {
    return undefined;
  }
}

/**
 * Reads (never creates) the visitor's real total completed focus time
 * for today, when logged in. Returns undefined for logged-out visitors
 * or on any failure, so FocusScene falls back to its demo value.
 * Side-effect free — getFocusForDate only reads completed sessions.
 */
async function getFocusHeroValue(): Promise<number | undefined> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return undefined;

    const { data: profile } = await supabase
      .from('profiles')
      .select('timezone')
      .eq('user_id', user.id)
      .maybeSingle();
    const timezone = profile?.timezone ?? 'Asia/Karachi';
    const today = formatDateInTimezone(new Date(), timezone);

    return await getFocusForDate(supabase, user.id, today);
  } catch {
    return undefined;
  }
}

/**
 * Reads (never creates) the visitor's full real progress breakdown for
 * today, when logged in — the single source of truth for the Day Score
 * shown identically in Hero, ProgressScene, and /app. Returns undefined
 * for logged-out visitors or on any failure, so both fall back to their
 * demo values. Side-effect free — getDailyProgress only reads from
 * daily_tasks/hydration_logs/fitness_logs/focus_sessions.
 */
async function getProgressHeroValue(): Promise<DailyProgress | undefined> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return undefined;

    const { data: profile } = await supabase
      .from('profiles')
      .select('timezone')
      .eq('user_id', user.id)
      .maybeSingle();
    const timezone = profile?.timezone ?? 'Asia/Karachi';
    const today = formatDateInTimezone(new Date(), timezone);

    return await getDailyProgress(supabase, user.id, today);
  } catch {
    return undefined;
  }
}

export default async function Home() {
  const [dailyTasksValue, hydrationGlasses, fitnessWeek, todayFocusSeconds, progress] =
    await Promise.all([
      getDailyTasksHeroValue(),
      getHydrationHeroValue(),
      getFitnessHeroValue(),
      getFocusHeroValue(),
      getProgressHeroValue(),
    ]);

  const hydrationValue =
    hydrationGlasses !== undefined ? `${hydrationGlasses} / ${HYDRATION_GOAL}` : undefined;

  return (
    <>
      <ScrollRefresh />
      <Nav />
      <main>
        <Hero
          dailyTasksValue={dailyTasksValue}
          hydrationValue={hydrationValue}
          dayScore={progress?.dayScore}
        />
        <RoutineScene />
        <ChapterRail />
        <HydrationScene value={hydrationGlasses} />
        <FitnessScene week={fitnessWeek?.week} completedCount={fitnessWeek?.completedCount} />
        <FocusScene todayFocusSeconds={todayFocusSeconds} />
        <ProgressScene progress={progress} />
        <footer className='bg-ink border-t border-line py-10 px-6 md:px-12'>
          <div className='max-w-[1600px] mx-auto flex flex-col md:flex-row justify-between gap-4 text-xs text-mute font-mono tracking-[0.15em]'>
            <span>MYDAY</span>
            <span>OWN YOUR EVERY DAY.</span>
          </div>
        </footer>
      </main>
    </>
  );
}
