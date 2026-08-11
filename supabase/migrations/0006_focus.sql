-- MYDAY — Module 6: focus (focus_sessions)
-- Run after 0001_profiles.sql, 0002_schedules.sql, 0003_daily_tasks.sql,
-- 0004_hydration.sql, 0005_fitness.sql.
--
-- One row per focus session. Unlike hydration/fitness (one row per
-- user per date), a user can have many focus sessions on the same date.
-- Elapsed time is always derived from timestamps, never trusted from a
-- client-held counter — `duration_seconds` is the accumulated, confirmed
-- time for segments that have already ended (via pause/complete/cancel);
-- `segment_started_at` marks when the *current* running segment began and
-- is only non-null while status = 'active'. Live elapsed time for a
-- running session is therefore:
--   duration_seconds + extract(epoch from (now() - segment_started_at))
-- computed on the client for display, and re-derived from timestamps
-- server-side on every pause/resume/complete/cancel — never persisted
-- as a bare "elapsed_seconds" the client could drift out of sync with.

-- 1. focus_sessions --------------------------------------------------------
create table if not exists public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  started_at timestamptz not null,
  segment_started_at timestamptz,
  ended_at timestamptz,
  duration_seconds integer not null default 0,
  status text not null default 'active',
  title text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint focus_sessions_status_check check (
    status in ('active', 'paused', 'completed', 'cancelled')
  ),
  constraint focus_sessions_duration_non_negative check (duration_seconds >= 0),
  constraint focus_sessions_title_length check (
    title is null or char_length(title) <= 120
  ),
  constraint focus_sessions_notes_length check (
    notes is null or char_length(notes) <= 500
  ),
  -- Only an active session has a running segment; paused/completed/
  -- cancelled sessions must not have a "live" clock still ticking.
  constraint focus_sessions_segment_started_only_when_active check (
    (status = 'active' and segment_started_at is not null)
    or (status <> 'active' and segment_started_at is null)
  )
);

comment on table public.focus_sessions is
  'Deep-work focus sessions. Multiple rows per user per date. duration_seconds is the accumulated confirmed time; segment_started_at marks the start of the currently-running segment (non-null only while active). Elapsed time is always derived from timestamps, never a bare client counter.';

create index if not exists focus_sessions_user_date_idx on public.focus_sessions (user_id, date);
create index if not exists focus_sessions_user_status_idx on public.focus_sessions (user_id, status);

-- A user may have at most one active session at a time. Enforced at the
-- database level, not just the frontend.
create unique index if not exists focus_sessions_one_active_per_user
  on public.focus_sessions (user_id)
  where (status = 'active');

drop trigger if exists focus_sessions_set_updated_at on public.focus_sessions;
create trigger focus_sessions_set_updated_at
  before update on public.focus_sessions
  for each row
  execute function public.set_updated_at();

-- 2. Row Level Security ----------------------------------------------------
alter table public.focus_sessions enable row level security;

drop policy if exists "focus_sessions_select_own" on public.focus_sessions;
create policy "focus_sessions_select_own"
  on public.focus_sessions for select
  using (auth.uid() = user_id);

drop policy if exists "focus_sessions_insert_own" on public.focus_sessions;
create policy "focus_sessions_insert_own"
  on public.focus_sessions for insert
  with check (auth.uid() = user_id);

drop policy if exists "focus_sessions_update_own" on public.focus_sessions;
create policy "focus_sessions_update_own"
  on public.focus_sessions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "focus_sessions_delete_own" on public.focus_sessions;
create policy "focus_sessions_delete_own"
  on public.focus_sessions for delete
  using (auth.uid() = user_id);

-- 3. Lifecycle RPCs ---------------------------------------------------------
-- All SECURITY INVOKER (the default) — run as the calling user, so RLS
-- above still applies; auth.uid() is re-checked inside every function too.
-- None of these trust a client-supplied user_id or elapsed time: the user
-- comes from auth.uid(), and elapsed time is always recomputed from
-- started_at/segment_started_at/now().

-- 3a. Start ------------------------------------------------------------
-- Fails with a friendly-enough error if an active OR paused session
-- already exists (the unique index only covers 'active', so the extra
-- check here also blocks starting a new session while one is paused —
-- avoids two live/half-live sessions for the same user).
create or replace function public.start_focus_session(p_date date, p_title text default null)
returns public.focus_sessions
language plpgsql
security invoker
as $$
declare
  v_row public.focus_sessions;
  v_existing_status text;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated.';
  end if;

  select status into v_existing_status
  from public.focus_sessions
  where user_id = auth.uid() and status in ('active', 'paused')
  limit 1;

  if v_existing_status is not null then
    raise exception 'A focus session is already in progress.';
  end if;

  insert into public.focus_sessions (
    user_id, date, started_at, segment_started_at, duration_seconds, status, title
  )
  values (
    auth.uid(), p_date, now(), now(), 0, 'active',
    nullif(trim(coalesce(p_title, '')), '')
  )
  returning * into v_row;

  return v_row;
end;
$$;

-- 3b. Pause --------------------------------------------------------------
create or replace function public.pause_focus_session()
returns public.focus_sessions
language plpgsql
security invoker
as $$
declare
  v_row public.focus_sessions;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated.';
  end if;

  update public.focus_sessions
  set
    duration_seconds = duration_seconds
      + greatest(0, extract(epoch from (now() - segment_started_at))::integer),
    segment_started_at = null,
    status = 'paused'
  where user_id = auth.uid() and status = 'active'
  returning * into v_row;

  if v_row.id is null then
    raise exception 'No active focus session to pause.';
  end if;

  return v_row;
end;
$$;

-- 3c. Resume ---------------------------------------------------------------
create or replace function public.resume_focus_session()
returns public.focus_sessions
language plpgsql
security invoker
as $$
declare
  v_row public.focus_sessions;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated.';
  end if;

  update public.focus_sessions
  set
    segment_started_at = now(),
    status = 'active'
  where user_id = auth.uid() and status = 'paused'
  returning * into v_row;

  if v_row.id is null then
    raise exception 'No paused focus session to resume.';
  end if;

  return v_row;
end;
$$;

-- 3d. Complete ---------------------------------------------------------
-- Works whether the session is currently active (folds in the running
-- segment) or paused (duration_seconds is already accurate).
create or replace function public.complete_focus_session()
returns public.focus_sessions
language plpgsql
security invoker
as $$
declare
  v_row public.focus_sessions;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated.';
  end if;

  update public.focus_sessions
  set
    duration_seconds = duration_seconds
      + case
          when status = 'active'
          then greatest(0, extract(epoch from (now() - segment_started_at))::integer)
          else 0
        end,
    segment_started_at = null,
    ended_at = now(),
    status = 'completed'
  where user_id = auth.uid() and status in ('active', 'paused')
  returning * into v_row;

  if v_row.id is null then
    raise exception 'No focus session in progress to complete.';
  end if;

  return v_row;
end;
$$;

-- 3e. Cancel -----------------------------------------------------------
-- Cancelled sessions keep whatever duration had accumulated for the
-- record, but are excluded from stats by every query in lib/focus by
-- filtering on status = 'completed'.
create or replace function public.cancel_focus_session()
returns public.focus_sessions
language plpgsql
security invoker
as $$
declare
  v_row public.focus_sessions;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated.';
  end if;

  update public.focus_sessions
  set
    duration_seconds = duration_seconds
      + case
          when status = 'active'
          then greatest(0, extract(epoch from (now() - segment_started_at))::integer)
          else 0
        end,
    segment_started_at = null,
    ended_at = now(),
    status = 'cancelled'
  where user_id = auth.uid() and status in ('active', 'paused')
  returning * into v_row;

  if v_row.id is null then
    raise exception 'No focus session in progress to cancel.';
  end if;

  return v_row;
end;
$$;

revoke all on function public.start_focus_session(date, text) from public;
revoke all on function public.pause_focus_session() from public;
revoke all on function public.resume_focus_session() from public;
revoke all on function public.complete_focus_session() from public;
revoke all on function public.cancel_focus_session() from public;

grant execute on function public.start_focus_session(date, text) to authenticated;
grant execute on function public.pause_focus_session() to authenticated;
grant execute on function public.resume_focus_session() to authenticated;
grant execute on function public.complete_focus_session() to authenticated;
grant execute on function public.cancel_focus_session() to authenticated;
