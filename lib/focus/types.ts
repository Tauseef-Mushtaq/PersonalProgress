export type FocusStatus = "active" | "paused" | "completed" | "cancelled";

export interface FocusSession {
  id: string;
  user_id: string;
  /** "YYYY-MM-DD" */
  date: string;
  started_at: string;
  /** Non-null only while status === "active". */
  segment_started_at: string | null;
  ended_at: string | null;
  /** Accumulated, confirmed seconds — excludes any currently-running segment. */
  duration_seconds: number;
  status: FocusStatus;
  title: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface FocusDaySummary {
  /** "YYYY-MM-DD" */
  date: string;
  totalSeconds: number;
  sessions: FocusSession[];
}

export interface WeeklyFocusDay {
  /** "YYYY-MM-DD" */
  date: string;
  /** 0 (Sun) – 6 (Sat) */
  dayOfWeek: number;
  totalSeconds: number;
}

export interface WeeklyFocusSummary {
  days: WeeklyFocusDay[];
  totalSeconds: number;
}

/**
 * Live elapsed seconds for a session, safe to call on any status.
 * For 'active' sessions, adds the running segment (now - segment_started_at)
 * on top of the already-confirmed duration_seconds. For every other status
 * duration_seconds alone is already the final answer.
 */
export function getLiveElapsedSeconds(session: FocusSession, now: Date = new Date()): number {
  if (session.status !== "active" || !session.segment_started_at) {
    return session.duration_seconds;
  }
  const segmentStart = new Date(session.segment_started_at).getTime();
  const liveDelta = Math.max(0, Math.floor((now.getTime() - segmentStart) / 1000));
  return session.duration_seconds + liveDelta;
}

/** "HH:MM:SS", for the running timer readout. */
export function formatTimer(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

/** "2h 45m" (or "45m" under an hour, "0m" for zero), for summary totals. */
export function formatDurationShort(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  if (hours <= 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

/** "3.5 HRS" — used by the homepage cinematic scene metric. */
export function formatHoursLabel(totalSeconds: number): string {
  const hours = Math.max(0, totalSeconds) / 3600;
  const rounded = Math.round(hours * 10) / 10;
  return `${rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(1)} HRS`;
}

export function clampTitle(title: string | null | undefined): string | null {
  if (!title) return null;
  const trimmed = title.trim();
  return trimmed.length > 0 ? trimmed.slice(0, 120) : null;
}
