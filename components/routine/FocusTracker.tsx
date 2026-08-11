"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import {
  cancelFocusSession,
  completeFocusSession,
  pauseFocusSession,
  resumeFocusSession,
  startFocusSession,
} from "@/lib/focus/actions";
import {
  formatDurationShort,
  formatTimer,
  getLiveElapsedSeconds,
  type FocusSession,
} from "@/lib/focus/types";

interface FocusTrackerProps {
  initialSession: FocusSession | null;
  initialTodaySeconds: number;
  initialTodaySessions: FocusSession[];
  initialWeekSeconds: number;
}

export default function FocusTracker({
  initialSession,
  initialTodaySeconds,
  initialTodaySessions,
  initialWeekSeconds,
}: FocusTrackerProps) {
  const [session, setSession] = useState(initialSession);
  const [todaySeconds, setTodaySeconds] = useState(initialTodaySeconds);
  const [todaySessions, setTodaySessions] = useState(initialTodaySessions);
  const [weekSeconds] = useState(initialWeekSeconds);
  const [titleDraft, setTitleDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [, startTransition] = useTransition();
  const [pending, setPending] = useState(false);

  // Ticks the on-screen timer once a second while a session is active.
  // This is purely visual — the server always recomputes real elapsed
  // time from timestamps whenever an action is taken, so a slow tab,
  // a sleeping laptop, or a missed tick here never corrupts the record.
  useEffect(() => {
    if (session?.status !== "active") return;
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [session?.status]);

  const liveElapsed = useMemo(() => {
    if (!session) return 0;
    return getLiveElapsedSeconds(session, now);
  }, [session, now]);

  function flashError(message: string) {
    setError(message);
    window.setTimeout(() => setError(null), 3500);
  }

  function handleStart() {
    setError(null);
    setPending(true);
    const title = titleDraft;
    startTransition(async () => {
      const result = await startFocusSession(title || undefined);
      setPending(false);
      if (result.ok) {
        setSession(result.session);
        setTitleDraft("");
        setNow(new Date());
      } else {
        flashError(result.error);
      }
    });
  }

  function handlePause() {
    const previous = session;
    setPending(true);
    setError(null);
    startTransition(async () => {
      const result = await pauseFocusSession();
      setPending(false);
      if (result.ok) {
        setSession(result.session);
      } else {
        setSession(previous);
        flashError(result.error);
      }
    });
  }

  function handleResume() {
    const previous = session;
    setPending(true);
    setError(null);
    startTransition(async () => {
      const result = await resumeFocusSession();
      setPending(false);
      if (result.ok) {
        setSession(result.session);
        setNow(new Date());
      } else {
        setSession(previous);
        flashError(result.error);
      }
    });
  }

  function handleComplete() {
    setPending(true);
    setError(null);
    startTransition(async () => {
      const result = await completeFocusSession();
      setPending(false);
      if (!result.ok) {
        flashError(result.error);
        return;
      }
      const completed = result.session;
      setSession(null);
      setTodaySeconds((s) => s + completed.duration_seconds);
      setTodaySessions((list) => [...list, completed]);
    });
  }

  function handleCancel() {
    setPending(true);
    setError(null);
    startTransition(async () => {
      const result = await cancelFocusSession();
      setPending(false);
      if (!result.ok) {
        flashError(result.error);
        return;
      }
      setSession(null);
    });
  }

  const isActive = session?.status === "active";
  const isPaused = session?.status === "paused";

  return (
    <div>
      <div className="flex items-baseline justify-between gap-4 mb-6">
        <div>
          <p className="font-mono text-xs tracking-[0.3em] text-acid mb-1">FOCUS</p>
          <p className="text-mute text-sm">
            {session ? "Session in progress" : "Ready for deep work?"}
          </p>
        </div>
        <p className="font-display text-lg text-bone tabular-nums text-right">
          {formatDurationShort(weekSeconds)}
          <span className="text-mute text-sm block font-mono tracking-[0.1em] text-[10px] mt-1">
            THIS WEEK
          </span>
        </p>
      </div>

      {session ? (
        <div className="rounded-xl border border-line bg-ink/40 p-6 md:p-8 text-center mb-8">
          {session.title && (
            <p className="font-mono text-xs tracking-[0.2em] text-acidDim mb-3 uppercase truncate">
              {session.title}
            </p>
          )}
          <p
            className={[
              "font-display text-[13vw] sm:text-5xl md:text-6xl tabular-nums leading-none",
              isPaused ? "text-mute" : "text-bone",
            ].join(" ")}
          >
            {formatTimer(liveElapsed)}
          </p>
          <p className="mt-2 font-mono text-[10px] tracking-[0.2em] text-mute uppercase">
            {isPaused ? "Paused" : "Deep work"}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {isActive && (
              <button
                type="button"
                disabled={pending}
                onClick={handlePause}
                className="rounded-full border border-line px-5 py-2.5 text-sm uppercase tracking-[0.1em] text-bone hover:border-acid hover:text-acid transition-colors disabled:opacity-50"
              >
                Pause
              </button>
            )}
            {isPaused && (
              <button
                type="button"
                disabled={pending}
                onClick={handleResume}
                className="rounded-full border border-line px-5 py-2.5 text-sm uppercase tracking-[0.1em] text-bone hover:border-acid hover:text-acid transition-colors disabled:opacity-50"
              >
                Resume
              </button>
            )}
            <button
              type="button"
              disabled={pending}
              onClick={handleComplete}
              className="rounded-full border border-acid bg-acid px-5 py-2.5 text-sm uppercase tracking-[0.1em] text-ink hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              Complete
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={handleCancel}
              className="rounded-full border border-line px-5 py-2.5 text-sm uppercase tracking-[0.1em] text-mute hover:border-red-400/60 hover:text-red-400 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-line bg-ink/40 p-6 md:p-8 mb-8">
          <label className="block mb-4">
            <span className="font-mono text-[10px] tracking-[0.2em] text-acidDim">
              WHAT ARE YOU WORKING ON? (OPTIONAL)
            </span>
            <input
              type="text"
              maxLength={120}
              value={titleDraft}
              placeholder="AWS Certification, University Assignment…"
              onChange={(e) => setTitleDraft(e.target.value)}
              className="mt-2 w-full rounded-lg border border-line bg-surface/40 px-3 py-2.5 text-sm text-bone placeholder:text-mute/50 focus:border-acid focus:outline-none"
            />
          </label>
          <button
            type="button"
            disabled={pending}
            onClick={handleStart}
            className="w-full rounded-full border border-acid bg-acid px-5 py-3 text-sm uppercase tracking-[0.15em] text-ink hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            Start Focus
          </button>
        </div>
      )}

      <div>
        <div className="flex items-baseline justify-between gap-4 mb-3">
          <p className="font-mono text-xs tracking-[0.3em] text-acid">TODAY</p>
          <p className="font-display text-lg text-bone tabular-nums">
            {formatDurationShort(todaySeconds)}
            <span className="text-mute text-sm"> FOCUSED</span>
          </p>
        </div>

        {todaySessions.length === 0 ? (
          <p className="text-mute text-sm">No completed sessions yet today.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {todaySessions.map((s) => (
              <li
                key={s.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface/40 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="font-mono text-xs text-bone tabular-nums">
                    {formatClock(s.started_at)} → {s.ended_at ? formatClock(s.ended_at) : "—"}
                  </p>
                  {s.title && (
                    <p className="text-mute text-xs mt-0.5 truncate">{s.title}</p>
                  )}
                </div>
                <span className="shrink-0 font-mono text-xs text-acidDim tabular-nums">
                  {formatDurationShort(s.duration_seconds)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {error && (
        <p className="mt-4 font-mono text-[11px] tracking-[0.1em] text-red-400">{error}</p>
      )}
    </div>
  );
}

function formatClock(isoString: string): string {
  return new Date(isoString).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
