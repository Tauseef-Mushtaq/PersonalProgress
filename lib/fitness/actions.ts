"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { formatDateInTimezone } from "@/lib/daily/queries";
import { toSafeMessage } from "@/lib/errors";
import { clampDuration, WORKOUT_TYPES, type FitnessLog } from "./types";

type FitnessActionResult =
  | { ok: true; log: FitnessLog }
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

/**
 * Toggles today's workout-completed flag via the toggle_fitness_completion
 * RPC (upsert + set in one statement), avoiding a client read-modify-write
 * race — mirrors incrementHydration/decrementHydration.
 */
export async function toggleFitnessCompletion(completed: boolean): Promise<FitnessActionResult> {
  try {
    const { supabase, timezone } = await requireUserAndTimezone();
    const today = formatDateInTimezone(new Date(), timezone);

    const { data, error } = await supabase
      .rpc("toggle_fitness_completion", { p_date: today, p_completed: completed })
      .single();
    if (error) throw error;

    revalidatePath("/app");
    revalidatePath("/");
    return { ok: true, log: data as FitnessLog };
  } catch (err) {
    return { ok: false, error: toSafeMessage(err, "Couldn't update fitness. Please try again.") };
  }
}

interface FitnessDetailsInput {
  workoutType?: string | null;
  durationMinutes?: number;
  notes?: string | null;
}

/**
 * Updates today's workout type / duration / notes. Ownership is enforced
 * both explicitly (.eq("user_id", ...)) and by RLS as a second layer —
 * a mismatched row updates zero rows either way. Upserts on
 * (user_id, date) since a details edit may be the first write of the day.
 */
export async function updateFitnessDetails(input: FitnessDetailsInput): Promise<FitnessActionResult> {
  try {
    const { supabase, user, timezone } = await requireUserAndTimezone();
    const today = formatDateInTimezone(new Date(), timezone);

    const workoutType =
      input.workoutType === undefined
        ? undefined
        : input.workoutType && WORKOUT_TYPES.includes(input.workoutType as (typeof WORKOUT_TYPES)[number])
        ? input.workoutType
        : input.workoutType || null;

    if (workoutType && workoutType.length > 60) {
      return { ok: false, error: "Workout type is too long." };
    }
    if (input.notes && input.notes.length > 500) {
      return { ok: false, error: "Notes are too long (max 500 characters)." };
    }

    const { data, error } = await supabase
      .from("fitness_logs")
      .upsert(
        {
          user_id: user.id,
          date: today,
          ...(workoutType !== undefined ? { workout_type: workoutType } : {}),
          ...(input.durationMinutes !== undefined
            ? { duration_minutes: clampDuration(input.durationMinutes) }
            : {}),
          ...(input.notes !== undefined ? { notes: input.notes || null } : {}),
        },
        { onConflict: "user_id,date" }
      )
      .select("id, user_id, date, completed, workout_type, duration_minutes, notes, created_at, updated_at")
      .single();
    if (error) throw error;

    revalidatePath("/app");
    revalidatePath("/");
    return { ok: true, log: data as FitnessLog };
  } catch (err) {
    return { ok: false, error: toSafeMessage(err, "Couldn't save workout details. Please try again.") };
  }
}
