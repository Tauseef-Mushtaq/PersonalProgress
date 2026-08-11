"use client";

import { useState } from "react";
import Link from "next/link";

type Props = {
  mode: "login" | "signup";
  onSubmit: (email: string, password: string) => Promise<string | null>; // returns error message or null
};

export default function AuthForm({ mode, onSubmit }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const isLogin = mode === "login";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const err = await onSubmit(email, password);
    setLoading(false);
    if (err) {
      setError(err);
    } else {
      setDone(true);
    }
  }

  return (
    <div className="min-h-screen bg-ink flex items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <Link
          href="/"
          className="font-display text-lg tracking-widest text-bone block text-center mb-10"
        >
          MYDAY
        </Link>

        <h1 className="font-display uppercase text-3xl text-bone text-center mb-2">
          {isLogin ? "Welcome back" : "Create account"}
        </h1>
        <p className="text-mute text-sm text-center mb-8">
          {isLogin
            ? "Log in to your MYDAY."
            : "Start owning your every day."}
        </p>

        {done && !isLogin ? (
          <div className="rounded-xl border border-acid/40 bg-acid/5 px-4 py-4 text-sm text-bone text-center">
            Check your inbox to confirm your email, then log in.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div>
              <label htmlFor="email" className="block text-xs uppercase tracking-[0.15em] text-mute mb-2">
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-line bg-surface/50 px-4 py-3 text-bone placeholder:text-mute/60 outline-none focus:border-acid transition-colors"
                placeholder="you@example.com"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs uppercase tracking-[0.15em] text-mute mb-2">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={6}
                autoComplete={isLogin ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-line bg-surface/50 px-4 py-3 text-bone placeholder:text-mute/60 outline-none focus:border-acid transition-colors"
                placeholder="••••••••"
              />
            </div>

            {error && (
              <p role="alert" className="text-sm text-red-400">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 rounded-full bg-acid text-ink font-medium py-3 uppercase text-sm tracking-[0.1em] transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {loading ? "Please wait…" : isLogin ? "Log in" : "Sign up"}
            </button>
          </form>
        )}

        <p className="mt-8 text-center text-sm text-mute">
          {isLogin ? (
            <>
              Don't have an account?{" "}
              <Link href="/signup" className="text-acid hover:underline">
                Sign up
              </Link>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <Link href="/login" className="text-acid hover:underline">
                Log in
              </Link>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
