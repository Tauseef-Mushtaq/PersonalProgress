"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type ActionResult = { ok: true } | { ok: false; error: string };

/**
 * Flips a single daily_task's completion state. Ownership is enforced
 * both explicitly (the .eq("user_id", ...) below) and by RLS as a
 * second layer — a mismatched id/user_id updates zero rows either way.
 */
export async function toggleTaskCompletion(
  taskId: string,
  completed: boolean
): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "Not authenticated." };

    const { data, error } = await supabase
      .from("daily_tasks")
      .update({
        completed,
        completed_at: completed ? new Date().toISOString() : null,
      })
      .eq("id", taskId)
      .eq("user_id", user.id)
      .select("id");
    if (error) throw error;
    if (!data || data.length === 0) return { ok: false, error: "Task not found." };

    revalidatePath("/app");
    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to update task." };
  }
}
