/**
 * Supabase returns its own error strings/status codes for auth failures.
 * We don't show those raw to the user — map the ones we expect to plain
 * language, and fall back to a generic message for anything else so we
 * never leak internal details.
 */
export function friendlyAuthError(message: string | undefined): string {
  const m = (message || "").toLowerCase();

  if (m.includes("invalid login credentials")) {
    return "That email or password doesn't match our records.";
  }
  if (m.includes("email not confirmed")) {
    return "Please confirm your email before logging in — check your inbox.";
  }
  if (m.includes("user already registered") || m.includes("already registered")) {
    return "An account with that email already exists. Try logging in instead.";
  }
  if (m.includes("password should be at least")) {
    return "Password is too short — use at least 6 characters.";
  }
  if (m.includes("rate limit") || m.includes("too many requests")) {
    return "Too many attempts. Please wait a moment and try again.";
  }
  if (m.includes("network") || m.includes("fetch failed")) {
    return "Couldn't reach the server. Check your connection and try again.";
  }
  if (m.includes("session") && m.includes("expired")) {
    return "Your session expired — please log in again.";
  }

  return "Something went wrong. Please try again.";
}
