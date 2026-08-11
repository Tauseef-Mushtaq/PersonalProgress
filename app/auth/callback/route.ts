import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Supabase sends users here after they click the confirmation link in
 * their signup email, with a `code` query param. We exchange it for a
 * real session (setting the auth cookies via the server client) and then
 * send them into the app.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}/app`);
    }
  }

  // Missing/invalid code — send them back to login with a hint.
  return NextResponse.redirect(`${origin}/login?confirm_error=1`);
}
