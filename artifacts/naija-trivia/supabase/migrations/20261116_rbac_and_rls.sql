-- ==============================================================================
-- NAIJA TRIVIA: SUPABASE RBAC & ROW LEVEL SECURITY (RLS) MIGRATION
-- ==============================================================================
-- Run this script directly in the Supabase SQL Editor (Dashboard -> SQL Editor).
-- It configures Role-Based Access Control and locks down administrative tables.
-- ==============================================================================

-- 1. PROFILES TABLE & ROLE COLUMN (1:1 with auth.users - email lives in auth.users)
create table if not exists public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  name text,
  role text default 'player' not null check (role in ('guest', 'player', 'moderator', 'admin')),
  avatar_url text,
  quizzes_played integer default 0 not null,
  accuracy integer default 0 not null,
  high_score integer default 0 not null,
  streak integer default 0 not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Safely remove redundant email column from profiles if existing
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'email') then
    alter table public.profiles drop column email;
  end if;
end $$;

-- Ensure the 'role' column exists if profiles table was created prior
do $$
begin
  if not exists (
    select 1 from information_schema.columns 
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'role'
  ) then
    alter table public.profiles add column role text default 'player' not null check (role in ('guest', 'player', 'moderator', 'admin'));
  end if;
end $$;

-- Enable RLS on profiles
alter table public.profiles enable row level security;

-- 2. QUESTIONS TABLE
create table if not exists public.questions (
  id text primary key,
  question text not null,
  category text not null check (category in ('history', 'geography', 'current-affairs')),
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  options jsonb not null, -- Array of 4 strings
  correct_index integer not null check (correct_index between 0 and 3),
  explanation text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS on questions
alter table public.questions enable row level security;

-- 3. CATEGORIES TABLE
create table if not exists public.categories (
  id text primary key,
  label text not null,
  description text,
  color text,
  active boolean default true not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS on categories
alter table public.categories enable row level security;

-- 4. APP_SETTINGS TABLE (VERSIONING, FEATURE FLAGS, DIFFICULTY MATRIX)
create table if not exists public.app_settings (
  key text primary key,
  value text not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Seed default settings if not exists
insert into public.app_settings (key, value)
values
  ('dataset_version', '1'),
  ('maintenance_mode', 'false'),
  ('daily_quest_active', 'true'),
  ('timer_seconds', '15'),
  ('questions_per_round', '10')
on conflict (key) do nothing;

-- Enable RLS on app_settings
alter table public.app_settings enable row level security;

-- ==============================================================================
-- HELPER FUNCTIONS FOR SECURITY CHECKS
-- ==============================================================================

-- Checks if the authenticated user has 'admin' role in public.profiles
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

-- Checks if the authenticated user has at least 'moderator' or 'admin'
create or replace function public.is_moderator_or_admin()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role in ('moderator', 'admin')
  );
$$;

-- ==============================================================================
-- RLS POLICIES
-- ==============================================================================

-- Clean up existing policies to avoid duplicate errors
drop policy if exists "Profiles are viewable by authenticated users" on public.profiles;
drop policy if exists "Users can update their own profile" on public.profiles;
drop policy if exists "Admins can manage all profiles" on public.profiles;

drop policy if exists "Questions are viewable by all players" on public.questions;
drop policy if exists "Only admins can insert questions" on public.questions;
drop policy if exists "Only admins can update questions" on public.questions;
drop policy if exists "Only admins can delete questions" on public.questions;

drop policy if exists "Categories are viewable by all players" on public.categories;
drop policy if exists "Only admins can modify categories" on public.categories;

drop policy if exists "App settings are viewable by everyone" on public.app_settings;
drop policy if exists "Only admins can modify app settings" on public.app_settings;

-- ------------------------------------------------------------------------------
-- A. PROFILES POLICIES
-- ------------------------------------------------------------------------------
-- Any authenticated user can read public profile summaries
create policy "Profiles are viewable by authenticated users"
  on public.profiles for select
  to authenticated
  using (true);

-- Regular users can only update their own non-role fields (name, avatar)
create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    -- Prevent non-admins from self-promoting to admin/moderator
    and (role = (select role from public.profiles where id = auth.uid()))
  );

-- Admins have full read/write/update access to manage user accounts and roles
create policy "Admins can manage all profiles"
  on public.profiles for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ------------------------------------------------------------------------------
-- B. QUESTIONS POLICIES
-- ------------------------------------------------------------------------------
-- Players and guests can read all questions for active quiz rounds
create policy "Questions are viewable by all players"
  on public.questions for select
  using (true);

-- Only admins can INSERT questions
create policy "Only admins can insert questions"
  on public.questions for insert
  to authenticated
  with check (public.is_admin());

-- Only admins can UPDATE questions
create policy "Only admins can update questions"
  on public.questions for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Only admins can DELETE questions
create policy "Only admins can delete questions"
  on public.questions for delete
  to authenticated
  using (public.is_admin());

-- ------------------------------------------------------------------------------
-- C. CATEGORIES POLICIES
-- ------------------------------------------------------------------------------
-- Everyone can read categories
create policy "Categories are viewable by all players"
  on public.categories for select
  using (true);

-- Only admins can insert, update, or delete categories
create policy "Only admins can modify categories"
  on public.categories for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ------------------------------------------------------------------------------
-- D. APP_SETTINGS POLICIES
-- ------------------------------------------------------------------------------
-- Everyone can read settings (dataset version, maintenance mode, etc.)
create policy "App settings are viewable by everyone"
  on public.app_settings for select
  using (true);

-- Only admins can modify app settings
create policy "Only admins can modify app settings"
  on public.app_settings for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ==============================================================================
-- AUTOMATIC PROFILE CREATION TRIGGER ON AUTH.SIGNUP
-- ==============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1), 'Player'),
    'player'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
