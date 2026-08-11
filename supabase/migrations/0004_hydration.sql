-- MYDAY — Module 4: hydration (hydration_logs)
-- Run after 0001_profiles.sql, 0002_schedules.sql, 0003_daily_tasks.sql.
--
-- One row per user per calendar date, holding the number of glasses
-- logged that day (0-14). Historical rows are never deleted or reset —
-- a new date simply has no row until the user logs their first glass.

-- 1. hydration_logs ------------------------------------------------------
create table if not exists public.hydration_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  glasses smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint hydration_logs_glasses_range check (glasses >= 0 and glasses <= 14)
);

comment on table public.hydration_logs is
  'Per-date hydration count (glasses of water, 0-14) for a user. Historical rows are permanent — a missing row for a date just means 0, it is never backfilled.';

create index if not exists hydration_logs_user_date_idx on public.hydration_logs (user_id, date);

create unique index if not exists hydration_logs_user_date_unique
  on public.hydration_logs (user_id, date);

drop trigger if exists hydration_logs_set_updated_at on public.hydration_logs;
create trigger hydration_logs_set_updated_at
  before update on public.hydration_logs
  for each row
  execute function public.set_updated_at();

-- 2. Row Level Security --------------------------------------------------
alter table public.hydration_logs enable row level security;

drop policy if exists "hydration_logs_select_own" on public.hydration_logs;
create policy "hydration_logs_select_own"
  on public.hydration_logs for select
  using (auth.uid() = user_id);

drop policy if exists "hydration_logs_insert_own" on public.hydration_logs;
create policy "hydration_logs_insert_own"
  on public.hydration_logs for insert
  with check (auth.uid() = user_id);

drop policy if exists "hydration_logs_update_own" on public.hydration_logs;
create policy "hydration_logs_update_own"
  on public.hydration_logs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "hydration_logs_delete_own" on public.hydration_logs;
create policy "hydration_logs_delete_own"
  on public.hydration_logs for delete
  using (auth.uid() = user_id);

-- 3. Atomic increment/decrement RPC ---------------------------------------
-- Avoids an unsafe client-side read -> modify -> write race: the clamp
-- and upsert happen in one statement. SECURITY INVOKER (the default) —
-- runs as the calling user, so RLS above still applies; auth.uid() is
-- re-checked against the caller inside the function body too.
create or replace function public.adjust_hydration(p_date date, p_delta smallint)
returns public.hydration_logs
language plpgsql
security invoker
as $$
declare
  v_row public.hydration_logs;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated.';
  end if;

  insert into public.hydration_logs (user_id, date, glasses)
  values (auth.uid(), p_date, greatest(0, least(14, p_delta)))
  on conflict (user_id, date)
  do update set glasses = greatest(0, least(14, public.hydration_logs.glasses + p_delta))
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.adjust_hydration(date, smallint) from public;
grant execute on function public.adjust_hydration(date, smallint) to authenticated;
