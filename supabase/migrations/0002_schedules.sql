-- MYDAY — Module 2: weekly timetable (schedules + schedule_items)
-- Run this in the Supabase SQL editor (or via `supabase db push`) after
-- 0001_profiles.sql. Does not touch public.profiles or auth.

-- ============================================================
-- Day-of-week convention (used everywhere in the app — do not mix
-- representations): 0 = Sunday, 1 = Monday, ... 6 = Saturday.
-- ============================================================

-- 1. schedules -------------------------------------------------------
-- One row per (user, day of week). "What I planned to do" that day.
create table if not exists public.schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  name text not null default 'My Day',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Enforces "exactly one schedule per user per day" — this is what
  -- makes default-timetable initialization idempotent.
  unique (user_id, day_of_week)
);

comment on table public.schedules is
  'One row per user per day of week (0=Sun..6=Sat). Holds the planned timetable, not completion state — see Module 3 for that.';

create index if not exists schedules_user_id_idx on public.schedules (user_id);

drop trigger if exists schedules_set_updated_at on public.schedules;
create trigger schedules_set_updated_at
  before update on public.schedules
  for each row
  execute function public.set_updated_at();

-- 2. schedule_items ----------------------------------------------------
-- Individual timetable blocks belonging to a schedule.
create table if not exists public.schedule_items (
  id uuid primary key default gen_random_uuid(),
  schedule_id uuid not null references public.schedules (id) on delete cascade,
  title text not null,
  description text,
  start_time time not null,
  end_time time not null,
  category text not null check (
    category in ('routine', 'study', 'fitness', 'personal', 'meal', 'sleep', 'break')
  ),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint schedule_items_time_order check (end_time > start_time)
);

comment on table public.schedule_items is
  'Timetable blocks for a schedule (one day). Ownership flows through schedules.user_id — there is no user_id column here on purpose.';

create index if not exists schedule_items_schedule_id_idx on public.schedule_items (schedule_id);
create index if not exists schedule_items_schedule_sort_idx on public.schedule_items (schedule_id, sort_order);

drop trigger if exists schedule_items_set_updated_at on public.schedule_items;
create trigger schedule_items_set_updated_at
  before update on public.schedule_items
  for each row
  execute function public.set_updated_at();

-- 3. Row Level Security --------------------------------------------------
alter table public.schedules enable row level security;
alter table public.schedule_items enable row level security;

-- schedules: direct ownership via user_id.
drop policy if exists "schedules_select_own" on public.schedules;
create policy "schedules_select_own"
  on public.schedules for select
  using (auth.uid() = user_id);

drop policy if exists "schedules_insert_own" on public.schedules;
create policy "schedules_insert_own"
  on public.schedules for insert
  with check (auth.uid() = user_id);

drop policy if exists "schedules_update_own" on public.schedules;
create policy "schedules_update_own"
  on public.schedules for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "schedules_delete_own" on public.schedules;
create policy "schedules_delete_own"
  on public.schedules for delete
  using (auth.uid() = user_id);

-- schedule_items: ownership enforced through the parent schedule. No
-- `using (true)` anywhere — every policy re-checks the parent row's
-- user_id against auth.uid() via EXISTS.
drop policy if exists "schedule_items_select_own" on public.schedule_items;
create policy "schedule_items_select_own"
  on public.schedule_items for select
  using (
    exists (
      select 1 from public.schedules s
      where s.id = schedule_items.schedule_id
        and s.user_id = auth.uid()
    )
  );

drop policy if exists "schedule_items_insert_own" on public.schedule_items;
create policy "schedule_items_insert_own"
  on public.schedule_items for insert
  with check (
    exists (
      select 1 from public.schedules s
      where s.id = schedule_items.schedule_id
        and s.user_id = auth.uid()
    )
  );

drop policy if exists "schedule_items_update_own" on public.schedule_items;
create policy "schedule_items_update_own"
  on public.schedule_items for update
  using (
    exists (
      select 1 from public.schedules s
      where s.id = schedule_items.schedule_id
        and s.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.schedules s
      where s.id = schedule_items.schedule_id
        and s.user_id = auth.uid()
    )
  );

drop policy if exists "schedule_items_delete_own" on public.schedule_items;
create policy "schedule_items_delete_own"
  on public.schedule_items for delete
  using (
    exists (
      select 1 from public.schedules s
      where s.id = schedule_items.schedule_id
        and s.user_id = auth.uid()
    )
  );
