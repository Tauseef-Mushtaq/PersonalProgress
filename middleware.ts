import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Refreshes the Supabase auth session on every matched request and keeps
 * the session cookie in sync between the browser and the server. Server
 * Components can't write cookies themselves, so without this, sessions
 * would silently go stale.
 *
 * This does NOT do route protection by itself — see app/app/layout.tsx
 * for the actual "redirect if logged out" check shared by every route
 * under /app.
 */
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Verified against the auth server (not just decoding the local cookie),
  // and this call is what actually triggers the token refresh.
  await supabase.auth.getUser();

  return response;
}

export const config = {
  matcher: [
    /*
     * Run on everything except static assets and image optimization
     * files, so we're not doing an auth round-trip on every asset request.
     */
    "/((?!_next/static|_next/image|favicon.ico|images/).*)",
  ],
};
