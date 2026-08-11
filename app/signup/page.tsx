"use client";

import { createClient } from "@/lib/supabase/client";
import { friendlyAuthError } from "@/lib/supabase/authErrors";
import AuthForm from "@/components/auth/AuthForm";

export default function SignupPage() {
  const supabase = createClient();

  async function handleSignup(email: string, password: string) {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (error) return friendlyAuthError(error.message);
    return null;
  }

  return <AuthForm mode="signup" onSubmit={handleSignup} />;
}
