# MYDAY — Own your every day.

A personal daily routine and wellness app: a cinematic, scroll-driven
marketing homepage in front of a real authenticated dashboard, both backed
by the same Supabase data.

## Routes

| Route      | Description                                                        |
| ---------- | ------------------------------------------------------------------- |
| `/`        | Cinematic scroll-driven homepage (Hero → Routine → Hydration → Fitness → Focus → Progress). Reads real data for logged-in visitors, never creates it. |
| `/login`   | Log in with email/password.                                        |
| `/signup`  | Create an account.                                                  |
| `/app`     | Authenticated dashboard — the functional application.               |

Both `/` and `/app` share one MYDAY header/nav: the brand mark on the
homepage scrolls to top / links to `/`; on the dashboard it links back to
`/`. Logged-in visitors see "Dashboard" in the nav (→ `/app`); logged-out
visitors see "Log in" (→ `/login`). Navigation uses `next/link`, so moving
between the two surfaces never triggers a full page reload.

## Features

- **Authentication** — Supabase email/password auth, SSR-aware middleware
  that refreshes the session on every request, and a server-verified
  (`getUser()`, not just a cookie read) guard on `/app`.
- **Weekly timetable** — view/edit all 7 days, add/edit/delete/reorder
  items, copy one day to another, restore the default timetable. Single
  source of truth for defaults: `lib/schedules/defaults.ts`.
- **Daily task snapshots** — today's schedule is copied into `daily_tasks`
  once per day, so editing the weekly timetable later never rewrites
  history.
- **Task completion** — check/uncheck today's tasks with optimistic UI.
- **Hydration tracking** — 0–14 glasses per day, backed by an atomic
  `adjust_hydration` RPC to avoid read-modify-write races. The goal (14) is
  defined once, in `lib/hydration/types.ts` (`HYDRATION_GOAL`), and
  re-exported (not redefined) everywhere else it's needed — hydration
  validation, the dashboard tracker, the homepage Hydration scene, and
  Progress/Day Score calculations.
- **Fitness tracking** — mark a day's fitness complete; a completed day
  only counts once the user actually marks it, not just because the day
  has started.
- **Focus tracking** — timed focus sessions, with today's and this week's
  totals.
- **Progress / Day Score** — a single weighted calculation
  (`computeDayScore()` in `lib/progress/types.ts`) derived from routine,
  hydration, fitness, and focus, used identically by the dashboard, the
  homepage, and history.
- **Historical progress** — browse any past day's score and task list via
  `components/history/ProgressHistory.tsx`. Strictly read-only: it never
  creates or backfills daily tasks, hydration, fitness, or focus rows, and
  both the UI (date picker `max`) and the server action
  (`lib/progress/actions.ts`) reject dates after "today" in the user's own
  profile timezone.
- **Homepage ↔ dashboard shared data** — the dashboard is where data is
  written; the homepage only ever reads the same tables to show real
  metrics to logged-in visitors, and falls back to demo placeholder values
  for logged-out visitors or on any read failure. Visiting `/` never
  creates a record.

## Architecture

```
                    SUPABASE
                       │
       ┌───────────────┼────────────────┐
       │               │                │
   schedules      daily_tasks      activity logs
                                      │
                         ┌────────────┼────────────┐
                         │            │            │
                     hydration     fitness       focus
                         │            │            │
                         └────────────┼────────────┘
                                      ↓
                               Progress Engine
                                      │
                         ┌────────────┴────────────┐
                         ↓                         ↓
                    Dashboard                  Homepage
                    /app                       /
                         │                         │
                  WRITE + READ                  READ ONLY
```

- **Dashboard (`/app`)** — the functional control center. Reads and writes
  schedules, daily tasks, hydration, fitness, focus, and derives progress
  from them.
- **Homepage (`/`)** — the cinematic visualization/marketing layer. Reads
  the same tables for a logged-in visitor and displays real numbers, but
  never writes to them.

## Database

Tables (see `supabase/migrations/`, run in order):

- `profiles` — one row per user (name, timezone), auto-created on signup.
- `schedules` / `schedule_items` — the user's editable weekly timetable.
- `daily_tasks` — a permanent per-date snapshot of that day's schedule
  plus completion state.
- `hydration_logs` — one row per user/date, `glasses` (0–14).
- `fitness_logs` — one row per user/date, `completed` boolean.
- `focus_sessions` — timed focus session rows per user/date.

All tables have RLS enabled with owner-only policies (`auth.uid() =
user_id`) — no policy anywhere uses `using (true)`.

## Technology

- Next.js 14 (App Router) + React 18 + TypeScript
- Tailwind CSS
- Supabase (`@supabase/ssr`, `@supabase/supabase-js`) — auth, Postgres, RLS
- GSAP + ScrollTrigger — scroll-scrubbed homepage animation
- Lenis — smooth scrolling, synced to GSAP's ticker

## Setup

1. In your Supabase project's SQL Editor, run each file in
   `supabase/migrations/` in order (`0001` → `0006`).
2. Copy `.env.local.example` to `.env.local` and fill in your project's
   URL and anon key (Supabase dashboard → Project Settings → API).
   `.env.local` is git-ignored — never commit it.
3. Install and run:

   ```bash
   npm install
   npm run dev
   ```

   Open http://localhost:3000.

By default Supabase requires email confirmation before login works. To
test signup/login quickly during development, you can turn off "Confirm
email" under Authentication → Providers → Email (turn it back on before
shipping).

### Security notes

- Only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are
  used anywhere in this codebase. No service role key is present — if a
  future module needs one, it must be named `SUPABASE_SERVICE_ROLE_KEY`
  (no `NEXT_PUBLIC_` prefix) and only ever read from server-only code.
- `app/app/page.tsx` checks `getUser()`, not `getSession()` —
  `getUser()` re-verifies the token against Supabase's auth server rather
  than trusting a decoded local cookie.
