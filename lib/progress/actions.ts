"use server";

import { createClient } from "@/lib/supabase/server";
import { formatDateInTimezone } from "@/lib/daily/queries";
import { toSafeMessage } from "@/lib/errors";
import { getDailyProgressDetail, type DailyProgressDetail } from "./queries";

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
