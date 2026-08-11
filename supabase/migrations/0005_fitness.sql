-- MYDAY — Module 5: fitness (fitness_logs)
-- Run after 0001_profiles.sql, 0002_schedules.sql, 0003_daily_tasks.sql, 0004_hydration.sql.
--
-- One row per user per calendar date, holding whether a workout was
-- completed that day plus optional details (type/duration/notes).
-- Historical rows are never deleted or reset — a new date simply has no
-- row until the user logs (or completes) a workout.

-- 1. fitness_logs ---------------------------------------------------------
create table if not exists public.fitness_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  completed boolean not null default false,
  workout_type text,
  duration_minutes smallint not null default 0,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fitness_logs_duration_non_negative check (duration_minutes >= 0),
  constraint fitness_logs_workout_type_length check (
    workout_type is null or char_length(workout_type) <= 60
  ),
  constraint fitness_logs_notes_length check (
    notes is null or char_length(notes) <= 500
  )
);

comment on table public.fitness_logs is
  'Per-date fitness log (completed flag + optional workout type/duration/notes) for a user. Historical rows are permanent — a missing row for a date just means no workout logged, it is never backfilled.';

create index if not exists fitness_logs_user_date_idx on public.fitness_logs (user_id, date);

create unique index if not exists fitness_logs_user_date_unique
  on public.fitness_logs (user_id, date);

drop trigger if exists fitness_logs_set_updated_at on public.fitness_logs;
create trigger fitness_logs_set_updated_at
  before update on public.fitness_logs
  for each row
  execute function public.set_updated_at();

-- 2. Row Level Security ----------------------------------------------------
alter table public.fitness_logs enable row level security;

drop policy if exists "fitness_logs_select_own" on public.fitness_logs;
create policy "fitness_logs_select_own"
  on public.fitness_logs for select
  using (auth.uid() = user_id);

drop policy if exists "fitness_logs_insert_own" on public.fitness_logs;
create policy "fitness_logs_insert_own"
  on public.fitness_logs for insert
  with check (auth.uid() = user_id);

drop policy if exists "fitness_logs_update_own" on public.fitness_logs;
create policy "fitness_logs_update_own"
  on public.fitness_logs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "fitness_logs_delete_own" on public.fitness_logs;
create policy "fitness_logs_delete_own"
  on public.fitness_logs for delete
  using (auth.uid() = user_id);

-- 3. Atomic toggle-completion RPC ------------------------------------------
-- Mirrors the adjust_hydration pattern: the upsert + toggle happen in one
-- statement to avoid a client-side read -> modify -> write race.
-- SECURITY INVOKER (the default) — runs as the calling user, so RLS above
-- still applies; auth.uid() is re-checked against the caller inside too.
create or replace function public.toggle_fitness_completion(p_date date, p_completed boolean)
returns public.fitness_logs
language plpgsql
security invoker
as $$
declare
  v_row public.fitness_logs;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated.';
  end if;

  insert into public.fitness_logs (user_id, date, completed)
  values (auth.uid(), p_date, p_completed)
  on conflict (user_id, date)
  do update set completed = p_completed
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.toggle_fitness_completion(date, boolean) from public;
grant execute on function public.toggle_fitness_completion(date, boolean) to authenticated;
