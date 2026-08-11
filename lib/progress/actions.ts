"use server";

import { createClient } from "@/lib/supabase/server";
import { formatDateInTimezone } from "@/lib/daily/queries";
import { toSafeMessage } from "@/lib/errors";
import { getDailyProgressDetail, type DailyProgressDetail } from "./queries";
import { getProgressTrend, getTrendSummary, type DayTrendPoint, type TrendSummary } from "./trends";

type ProgressForDateResult =
  | { ok: true; detail: DailyProgressDetail }
  | { ok: false; error: string };

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Read-only server action powering the History UI's date picker. Reuses
 * getDailyProgressDetail — the same calculation and source tables as
 * today's Progress section — so a past day's score is never computed
 * differently from today's. Rejects dates after "today" (in the user's
 * own profile timezone) since there is nothing to show for a day that
 * hasn't happened yet.
 */
export async function getProgressForDate(date: string): Promise<ProgressForDateResult> {
  try {
    if (!DATE_PATTERN.test(date)) {
      return { ok: false, error: "Invalid date." };
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "Not authenticated." };

    const { data: profile } = await supabase
      .from("profiles")
      .select("timezone")
      .eq("user_id", user.id)
      .maybeSingle();
    const timezone = profile?.timezone ?? "Asia/Karachi";
    const today = formatDateInTimezone(new Date(), timezone);

    if (date > today) {
      return { ok: false, error: "That date hasn't happened yet." };
    }

    const detail = await getDailyProgressDetail(supabase, user.id, date);
    return { ok: true, detail };
  } catch (err) {
    return {
      ok: false,
      error: toSafeMessage(err, "Couldn't load that day's progress. Please try again."),
    };
  }
}

export type TrendRangeDays = 7 | 30 | 90;

type TrendForRangeResult =
  | { ok: true; points: DayTrendPoint[]; summary: TrendSummary }
  | { ok: false; error: string };

/**
 * Read-only server action powering the History page's Day Score/task/
 * hydration/fitness/focus charts. Resolves "today" and the range start
 * date in the user's own profile timezone, then delegates entirely to
 * getProgressTrend() — the only place the four source tables are
 * queried for a range — and getTrendSummary() for the headline stats.
 * Never creates or modifies any row.
 */
export async function getTrendForRange(rangeDays: TrendRangeDays): Promise<TrendForRangeResult> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "Not authenticated." };

    const { data: profile } = await supabase
      .from("profiles")
      .select("timezone")
      .eq("user_id", user.id)
      .maybeSingle();
    const timezone = profile?.timezone ?? "Asia/Karachi";
    const today = formatDateInTimezone(new Date(), timezone);

    const [y, m, d] = today.split("-").map(Number);
    const start = new Date(Date.UTC(y, m - 1, d));
    start.setUTCDate(start.getUTCDate() - (rangeDays - 1));
    const startDate = start.toISOString().slice(0, 10);

    const points = await getProgressTrend(supabase, user.id, startDate, today, timezone);
    const summary = getTrendSummary(points);
    return { ok: true, points, summary };
  } catch (err) {
    return {
      ok: false,
      error: toSafeMessage(err, "Couldn't load your history. Please try again."),
    };
  }
}
