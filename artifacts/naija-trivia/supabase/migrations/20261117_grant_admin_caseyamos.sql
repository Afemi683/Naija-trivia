-- ==============================================================================
-- GRANT ADMIN ROLE TO caseyamos283@gmail.com
-- ==============================================================================
-- Run this in the Supabase SQL Editor (Dashboard -> SQL Editor -> New Query).
-- It grants 'admin' role if the user already exists, and updates the trigger
-- so they also get 'admin' automatically if they sign up later.
-- ==============================================================================

-- 1. If user already exists in auth.users, promote in public.profiles
insert into public.profiles (id, name, role)
select 
  id, 
  coalesce(raw_user_meta_data->>'name', 'Casey Amos'),
  'admin'
from auth.users 
where lower(email) = 'caseyamos283@gmail.com'
on conflict (id) do update 
set 
  role = 'admin',
  updated_at = now();

-- 2. Update Supabase auth metadata to reflect admin role
update auth.users
set 
  raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role": "admin"}'::jsonb,
  raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || '{"role": "admin"}'::jsonb
where lower(email) = 'caseyamos283@gmail.com';

-- 3. Update auto-profile trigger so future signups of this email are automatically granted admin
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
    case 
      when lower(new.email) = 'caseyamos283@gmail.com' then 'admin'
      else 'player'
    end
  )
  on conflict (id) do update
  set 
    role = case 
      when lower(new.email) = 'caseyamos283@gmail.com' then 'admin' 
      else profiles.role 
    end,
    updated_at = now();
  return new;
end;
$$;

-- 4. Verification Check
select 
  u.id,
  u.email,
  p.name,
  p.role,
  u.created_at
from auth.users u
left join public.profiles p on p.id = u.id
where lower(u.email) = 'caseyamos283@gmail.com';
