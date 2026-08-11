import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getDayOfWeekInTimezone } from "@/lib/schedules/queries";
import { formatDateInTimezone } from "@/lib/daily/queries";

/**
 * Common per-request context every /app/* page needs: the verified user,
 * their profile/timezone, and today's date computed in that timezone.
 *
 * This does NOT replace the auth check in app/app/layout.tsx — the layout
 * already redirects unauthenticated visitors before any page body runs.
 * This helper exists purely to avoid re-deriving "who is this user, what
 * timezone are they in, what date is it for them" separately in the
 * dashboard, schedule, history, and progress pages. It intentionally
 * contains no business logic of its own — it only composes the existing
 * lib/supabase, lib/schedules, and lib/daily helpers.
 */
export async function getDashboardContext() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("name, timezone")
    .eq("user_id", user.id)
    .maybeSingle();

  const timezone = profile?.timezone ?? "Asia/Karachi";
  const now = new Date();
  const todayDay = getDayOfWeekInTimezone(now, timezone);
  const todayDate = formatDateInTimezone(now, timezone);
  const todayDateLabel = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(now);

  return { supabase, user, profile, timezone, todayDay, todayDate, todayDateLabel };
}
