"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { formatDateInTimezone } from "@/lib/daily/queries";
import { toSafeMessage } from "@/lib/errors";
import type { HydrationLog } from "./types";

type HydrationActionResult =
  | { ok: true; glasses: number }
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
 * Atomically adjusts today's glass count by +1/-1 via the adjust_hydration
 * RPC (clamped server-side to 0..14), avoiding a client read-modify-write
 * race. `delta` should be 1 or -1.
 */
async function adjustHydration(delta: 1 | -1): Promise<HydrationActionResult> {
  try {
    const { supabase, timezone } = await requireUserAndTimezone();
    const today = formatDateInTimezone(new Date(), timezone);

    const { data, error } = await supabase
      .rpc("adjust_hydration", { p_date: today, p_delta: delta })
      .single();
    if (error) throw error;

    revalidatePath("/app");
    revalidatePath("/");
    return { ok: true, glasses: (data as HydrationLog).glasses };
  } catch (err) {
    return { ok: false, error: toSafeMessage(err, "Couldn't update hydration. Please try again.") };
  }
}

export async function incrementHydration(): Promise<HydrationActionResult> {
  return adjustHydration(1);
}

export async function decrementHydration(): Promise<HydrationActionResult> {
  return adjustHydration(-1);
}
