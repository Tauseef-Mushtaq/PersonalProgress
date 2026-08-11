"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { formatDateInTimezone } from "@/lib/daily/queries";
import { toSafeMessage } from "@/lib/errors";
import { clampTitle, type FocusSession } from "./types";

type FocusActionResult =
  | { ok: true; session: FocusSession }
  | { ok: false; error: string };

async function requireUserAndTimezone() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated.");

  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("user_id", user.id)
    .maybeSingle();

  return { supabase, user, timezone: profile?.timezone ?? "Asia/Karachi" };
}

function revalidateFocus() {
  revalidatePath("/app");
  revalidatePath("/");
}

/**
 * Starts a new focus session for "today" (in the user's profile
 * timezone). Fails if a session is already active or paused — the
 * start_focus_session RPC checks this server-side (backed by a partial
 * unique index for the active case), so a stale client never creates a
 * second concurrent session.
 */
export async function startFocusSession(title?: string): Promise<FocusActionResult> {
  try {
    const { supabase, timezone } = await requireUserAndTimezone();
    const today = formatDateInTimezone(new Date(), timezone);

    const safeTitle = clampTitle(title);
    if (title && !safeTitle) {
      // title was provided but was only whitespace — treat as none.
    }

    const { data, error } = await supabase
      .rpc("start_focus_session", { p_date: today, p_title: safeTitle })
      .single();
    if (error) throw error;

    revalidateFocus();
    return { ok: true, session: data as FocusSession };
  } catch (err) {
    return {
      ok: false,
      error: toSafeMessage(err, "Unable to start focus session. Please try again."),
    };
  }
}

/**
 * Pauses the current active session. The database recomputes elapsed
 * time from segment_started_at at the moment of the call — the client's
 * own ticking display is only ever a visual approximation.
 */
export async function pauseFocusSession(): Promise<FocusActionResult> {
  try {
    const { supabase } = await requireUserAndTimezone();
    const { data, error } = await supabase.rpc("pause_focus_session").single();
    if (error) throw error;

    revalidateFocus();
    return { ok: true, session: data as FocusSession };
  } catch (err) {
    return {
      ok: false,
      error: toSafeMessage(err, "Unable to pause focus session. Please try again."),
    };
  }
}

/** Resumes a paused session, starting a fresh timing segment. */
export async function resumeFocusSession(): Promise<FocusActionResult> {
  try {
    const { supabase } = await requireUserAndTimezone();
    const { data, error } = await supabase.rpc("resume_focus_session").single();
    if (error) throw error;

    revalidateFocus();
    return { ok: true, session: data as FocusSession };
  } catch (err) {
    return {
      ok: false,
      error: toSafeMessage(err, "Unable to resume focus session. Please try again."),
    };
  }
}

/**
 * Completes the current session (active or paused), permanently storing
 * its final duration. Only completed sessions count toward today's
 * total, history, and weekly stats.
 */
export async function completeFocusSession(): Promise<FocusActionResult> {
  try {
    const { supabase } = await requireUserAndTimezone();
    const { data, error } = await supabase.rpc("complete_focus_session").single();
    if (error) throw error;

    revalidateFocus();
    return { ok: true, session: data as FocusSession };
  } catch (err) {
    return {
      ok: false,
      error: toSafeMessage(err, "Unable to complete focus session. Please try again."),
    };
  }
}

/**
 * Cancels the current session. Cancelled sessions are excluded from all
 * progress stats by every query in lib/focus/queries.ts.
 */
export async function cancelFocusSession(): Promise<FocusActionResult> {
  try {
    const { supabase } = await requireUserAndTimezone();
    const { data, error } = await supabase.rpc("cancel_focus_session").single();
    if (error) throw error;

    revalidateFocus();
    return { ok: true, session: data as FocusSession };
  } catch (err) {
    return {
      ok: false,
      error: toSafeMessage(err, "Unable to cancel focus session. Please try again."),
    };
  }
}

/**
 * Updates the title/notes on the user's current in-progress session.
 * Ownership is enforced both explicitly (.eq("user_id", ...)) and by
 * RLS as a second layer.
 */
export async function updateFocusSessionDetails(input: {
  title?: string | null;
  notes?: string | null;
}): Promise<FocusActionResult> {
  try {
    const { supabase, user } = await requireUserAndTimezone();

    if (input.notes && input.notes.length > 500) {
      return { ok: false, error: "Notes are too long (max 500 characters)." };
    }

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (input.title !== undefined) updates.title = clampTitle(input.title);
    if (input.notes !== undefined) updates.notes = input.notes || null;

    const { data, error } = await supabase
      .from("focus_sessions")
      .update(updates)
      .eq("user_id", user.id)
      .in("status", ["active", "paused"])
      .select(
        "id, user_id, date, started_at, segment_started_at, ended_at, duration_seconds, status, title, notes, created_at, updated_at"
      )
      .single();
    if (error) throw error;

    revalidateFocus();
    return { ok: true, session: data as FocusSession };
  } catch (err) {
    return {
      ok: false,
      error: toSafeMessage(err, "Couldn't save session details. Please try again."),
    };
  }
}
