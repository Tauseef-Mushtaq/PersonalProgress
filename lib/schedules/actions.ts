"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_TIMETABLE } from "./defaults";
import type { DayOfWeek, ScheduleCategory, ScheduleItemInput } from "./types";

type ActionResult = { ok: true } | { ok: false; error: string };

const VALID_CATEGORIES: ScheduleCategory[] = [
  "routine",
  "study",
  "fitness",
  "personal",
  "meal",
  "sleep",
  "break",
];

function isValidTime(value: string): boolean {
  return /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/.test(value);
}

function validateItemInput(input: ScheduleItemInput): string | null {
  if (!input.title || !input.title.trim()) return "Title is required.";
  if (!input.start_time || !isValidTime(input.start_time)) return "A valid start time is required.";
  if (!input.end_time || !isValidTime(input.end_time)) return "A valid end time is required.";
  if (input.end_time <= input.start_time) return "End time must be after start time.";
  if (!VALID_CATEGORIES.includes(input.category)) return "Invalid category.";
  return null;
}

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated.");
  return { supabase, user };
}

/** Confirms `scheduleId` belongs to the current user before mutating it. */
async function assertOwnsSchedule(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  scheduleId: string
) {
  const { data, error } = await supabase
    .from("schedules")
    .select("id")
    .eq("id", scheduleId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Schedule not found.");
}

export async function addScheduleItem(
  scheduleId: string,
  input: ScheduleItemInput
): Promise<ActionResult> {
  try {
    const { supabase, user } = await requireUser();
    const validationError = validateItemInput(input);
    if (validationError) return { ok: false, error: validationError };

    await assertOwnsSchedule(supabase, user.id, scheduleId);

    const { data: existing, error: maxError } = await supabase
      .from("schedule_items")
      .select("sort_order")
      .eq("schedule_id", scheduleId)
      .order("sort_order", { ascending: false })
      .limit(1);
    if (maxError) throw maxError;
    const nextSortOrder = existing && existing.length > 0 ? existing[0].sort_order + 1 : 0;

    const { error } = await supabase.from("schedule_items").insert({
      schedule_id: scheduleId,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      start_time: input.start_time,
      end_time: input.end_time,
      category: input.category,
      sort_order: nextSortOrder,
    });
    if (error) throw error;

    revalidatePath("/app");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to add item." };
  }
}

export async function updateScheduleItem(
  itemId: string,
  input: ScheduleItemInput
): Promise<ActionResult> {
  try {
    const { supabase, user } = await requireUser();
    const validationError = validateItemInput(input);
    if (validationError) return { ok: false, error: validationError };

    // Ownership check happens implicitly through RLS (update affects 0
    // rows if the item's parent schedule isn't the caller's), but we
    // confirm the row existed first so we can report a clean error.
    const { data: item, error: itemError } = await supabase
      .from("schedule_items")
      .select("id, schedule_id")
      .eq("id", itemId)
      .maybeSingle();
    if (itemError) throw itemError;
    if (!item) return { ok: false, error: "Item not found." };
    await assertOwnsSchedule(supabase, user.id, item.schedule_id);

    const { error } = await supabase
      .from("schedule_items")
      .update({
        title: input.title.trim(),
        description: input.description?.trim() || null,
        start_time: input.start_time,
        end_time: input.end_time,
        category: input.category,
      })
      .eq("id", itemId);
    if (error) throw error;

    revalidatePath("/app");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to update item." };
  }
}

export async function deleteScheduleItem(itemId: string): Promise<ActionResult> {
  try {
    const { supabase, user } = await requireUser();

    const { data: item, error: itemError } = await supabase
      .from("schedule_items")
      .select("id, schedule_id")
      .eq("id", itemId)
      .maybeSingle();
    if (itemError) throw itemError;
    if (!item) return { ok: false, error: "Item not found." };
    await assertOwnsSchedule(supabase, user.id, item.schedule_id);

    const { error } = await supabase.from("schedule_items").delete().eq("id", itemId);
    if (error) throw error;

    revalidatePath("/app");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to delete item." };
  }
}

/** Persists a full new ordering for a day's items in one round trip. */
export async function reorderScheduleItems(
  scheduleId: string,
  orderedItemIds: string[]
): Promise<ActionResult> {
  try {
    const { supabase, user } = await requireUser();
    await assertOwnsSchedule(supabase, user.id, scheduleId);

    await Promise.all(
      orderedItemIds.map((id, index) =>
        supabase
          .from("schedule_items")
          .update({ sort_order: index })
          .eq("id", id)
          .eq("schedule_id", scheduleId)
      )
    );

    revalidatePath("/app");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to reorder items." };
  }
}

/**
 * Copies fromDay's items onto toDay, replacing whatever toDay currently
 * has. fromDay is never modified.
 */
export async function copyDay(
  fromDay: DayOfWeek,
  toDay: DayOfWeek
): Promise<ActionResult> {
  try {
    if (fromDay === toDay) return { ok: false, error: "Pick two different days to copy between." };
    const { supabase, user } = await requireUser();

    const { data: schedules, error: schedulesError } = await supabase
      .from("schedules")
      .select("id, day_of_week")
      .eq("user_id", user.id)
      .in("day_of_week", [fromDay, toDay]);
    if (schedulesError) throw schedulesError;

    const fromSchedule = schedules?.find((s) => s.day_of_week === fromDay);
    const toSchedule = schedules?.find((s) => s.day_of_week === toDay);
    if (!fromSchedule || !toSchedule) return { ok: false, error: "Could not find both days." };

    const { data: sourceItems, error: sourceError } = await supabase
      .from("schedule_items")
      .select("title, description, start_time, end_time, category, sort_order")
      .eq("schedule_id", fromSchedule.id)
      .order("sort_order", { ascending: true });
    if (sourceError) throw sourceError;

    // Replace the destination day's items atomically-enough: delete then
    // insert. RLS still scopes both operations to the caller's own rows.
    const { error: deleteError } = await supabase
      .from("schedule_items")
      .delete()
      .eq("schedule_id", toSchedule.id);
    if (deleteError) throw deleteError;

    if (sourceItems && sourceItems.length > 0) {
      const { error: insertError } = await supabase.from("schedule_items").insert(
        sourceItems.map((item) => ({
          schedule_id: toSchedule.id,
          title: item.title,
          description: item.description,
          start_time: item.start_time,
          end_time: item.end_time,
          category: item.category,
          sort_order: item.sort_order,
        }))
      );
      if (insertError) throw insertError;
    }

    revalidatePath("/app");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to copy day." };
  }
}

/** Resets a single day back to the MYDAY default timetable. Other days are untouched. */
export async function restoreDayDefaults(day: DayOfWeek): Promise<ActionResult> {
  try {
    const { supabase, user } = await requireUser();

    const { data: schedule, error: scheduleError } = await supabase
      .from("schedules")
      .select("id")
      .eq("user_id", user.id)
      .eq("day_of_week", day)
      .maybeSingle();
    if (scheduleError) throw scheduleError;
    if (!schedule) return { ok: false, error: "Schedule not found for that day." };

    const { error: deleteError } = await supabase
      .from("schedule_items")
      .delete()
      .eq("schedule_id", schedule.id);
    if (deleteError) throw deleteError;

    const { error: insertError } = await supabase.from("schedule_items").insert(
      DEFAULT_TIMETABLE.map((block, index) => ({
        schedule_id: schedule.id,
        title: block.title,
        start_time: block.start_time,
        end_time: block.end_time,
        category: block.category,
        sort_order: index,
      }))
    );
    if (insertError) throw insertError;

    revalidatePath("/app");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to restore defaults." };
  }
}
