import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";

/**
 * Supabase client for use on the server: Server Components, Server Actions,
 * and Route Handlers. Reads/writes the session via Next's cookie store.
 *
 * IMPORTANT: cookies() can only be *written* from a Server Action or Route
 * Handler. If this is called from a plain Server Component render, the
 * `set`/`remove` calls below will throw — that's expected and safe to
 * ignore there, because middleware.ts is what actually persists refreshed
 * session cookies on every request.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options as CookieOptions);
            });
          } catch {
            // Called from a Server Component render — writes are ignored.
            // Middleware refreshes and persists the session instead.
          }
        },
      },
    }
  );
}
