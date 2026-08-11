-- MYDAY — Module 3: daily task completion (daily_tasks)
-- Run after 0001_profiles.sql and 0002_schedules.sql.
--
-- Core idea: a daily_task is a SNAPSHOT of a schedule_item for one
-- specific calendar date. It is created once (idempotently) when the
-- user first opens that date's routine, and from then on it is the
-- source of truth for that date — later edits to the schedule (or even
-- deleting the schedule item) must never change historical daily_tasks.

-- 1. daily_tasks --------------------------------------------------------
create table if not exists public.daily_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- Traceability back to the schedule item this was snapshotted from.
  -- ON DELETE SET NULL (not cascade): deleting/editing the schedule item
  -- later must never remove or corrupt a historical completion record.
  schedule_item_id uuid references public.schedule_items (id) on delete set null,
  date date not null,
  -- Snapshotted fields — copied at creation time, independent of
  -- whatever schedule_items now contains.
  title text not null,
  description text,
  start_time time not null,
  end_time time not null,
  category text not null check (
    category in ('routine', 'study', 'fitness', 'personal', 'meal', 'sleep', 'break')
  ),
  sort_order integer not null default 0,
  completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint daily_tasks_time_order check (end_time > start_time),
  constraint daily_tasks_completed_at_consistency check (
    (completed = true and completed_at is not null) or
    (completed = false and completed_at is null)
  )
);

comment on table public.daily_tasks is
  'Per-date snapshot of planned schedule items plus completion state ("what I actually did"). Independent of schedules/schedule_items after creation — see schedule_item_id comment.';

create index if not exists daily_tasks_user_date_idx on public.daily_tasks (user_id, date);
create index if not exists daily_tasks_schedule_item_idx on public.daily_tasks (schedule_item_id);

-- Duplicate protection: a given schedule item can snapshot into a given
-- user's given date at most once. Partial (schedule_item_id can become
-- NULL after the source item is deleted, and NULLs must not collide with
-- each other or block future distinct snapshots).
create unique index if not exists daily_tasks_user_date_item_unique
  on public.daily_tasks (user_id, date, schedule_item_id)
  where schedule_item_id is not null;

drop trigger if exists daily_tasks_set_updated_at on public.daily_tasks;
create trigger daily_tasks_set_updated_at
  before update on public.daily_tasks
  for each row
  execute function public.set_updated_at();

-- 2. Row Level Security --------------------------------------------------
alter table public.daily_tasks enable row level security;

drop policy if exists "daily_tasks_select_own" on public.daily_tasks;
create policy "daily_tasks_select_own"
  on public.daily_tasks for select
  using (auth.uid() = user_id);

drop policy if exists "daily_tasks_insert_own" on public.daily_tasks;
create policy "daily_tasks_insert_own"
  on public.daily_tasks for insert
  with check (auth.uid() = user_id);

drop policy if exists "daily_tasks_update_own" on public.daily_tasks;
create policy "daily_tasks_update_own"
  on public.daily_tasks for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "daily_tasks_delete_own" on public.daily_tasks;
create policy "daily_tasks_delete_own"
  on public.daily_tasks for delete
  using (auth.uid() = user_id);
