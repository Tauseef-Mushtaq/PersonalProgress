-- MYDAY — Module 1: profiles table + RLS + auto-provisioning
-- Run this in the Supabase SQL editor (or via `supabase db push` if you're
-- using the CLI with this file under supabase/migrations/).

-- 1. Table -------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  name text,
  timezone text not null default 'Asia/Karachi',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is
  'One row per authenticated user. Owns no auth credentials — Supabase Auth (auth.users) is the source of truth for those.';

-- Keep updated_at current on every update.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

-- 2. Row Level Security --------------------------------------------------
alter table public.profiles enable row level security;

-- A user may only ever see, create, or edit their own row. No policy here
-- ever uses `using (true)` for this table — ownership is always checked
-- against auth.uid().
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = user_id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = user_id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Deliberately no delete policy yet — account deletion isn't in scope for
-- this module. With RLS enabled and no delete policy, deletes are denied
-- by default.

-- 3. Auto-create a profile row whenever a new auth user signs up --------
-- SECURITY DEFINER: this function runs with the privileges of its owner
-- (not the calling user), which is required because the trigger fires
-- before the new user technically "owns" any rows the RLS policies above
-- would otherwise let them write.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (user_id, name, timezone)
  values (
    new.id,
    new.raw_user_meta_data ->> 'name',
    coalesce(new.raw_user_meta_data ->> 'timezone', 'Asia/Karachi')
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();
