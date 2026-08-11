"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { friendlyAuthError } from "@/lib/supabase/authErrors";
import AuthForm from "@/components/auth/AuthForm";

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();

  async function handleLogin(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return friendlyAuthError(error.message);

    router.push("/app");
    router.refresh();
    return null;
  }

  return <AuthForm mode="login" onSubmit={handleLogin} />;
}
