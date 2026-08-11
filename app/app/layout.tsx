import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DashboardNav from "@/components/nav/DashboardNav";

/**
 * Shared shell for the whole authenticated area: /app, /app/schedule,
 * /app/history, /app/progress all render inside this layout, so the
 * auth guard and the dashboard nav only exist in one place.
 *
 * getUser() re-verifies against the auth server (not just decoding a
 * local cookie) — this is the actual access check for every route under
 * /app. Individual pages no longer need to repeat it for protection
 * purposes; they still call it via getDashboardContext() to get the
 * user id/profile needed for their own data fetching, but by the time
 * any page body runs, this layout has already guaranteed a real user.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-ink">
      <DashboardNav />
      <div className="max-w-[1000px] mx-auto px-6 py-16 md:py-24">{children}</div>
    </div>
  );
}
