-- 202603050005_create_users_profile_on_signup.sql
-- Create users_profile and automatically bootstrap it after Supabase Auth signup.

create table if not exists public.users_profile (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_users_profile_email
  on public.users_profile (email);

alter table public.users_profile enable row level security;
alter table public.users_profile force row level security;

drop policy if exists users_profile_select_self on public.users_profile;
create policy users_profile_select_self
on public.users_profile
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists users_profile_insert_self on public.users_profile;
create policy users_profile_insert_self
on public.users_profile
for insert
to authenticated
with check (auth.uid() = user_id);

drop policy if exists users_profile_update_self on public.users_profile;
create policy users_profile_update_self
on public.users_profile
for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists users_profile_service_role_all on public.users_profile;
create policy users_profile_service_role_all
on public.users_profile
for all
to service_role
using (true)
with check (true);

revoke all on table public.users_profile from public;
revoke all on table public.users_profile from anon;
revoke all on table public.users_profile from authenticated;
grant select, insert, update on table public.users_profile to authenticated;
grant select, insert, update, delete on table public.users_profile to service_role;

create or replace function public.handle_auth_user_created()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_full_name text;
begin
  v_full_name := coalesce(
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name'
  );

  insert into public.users_profile (
    user_id,
    email,
    full_name,
    avatar_url
  )
  values (
    new.id,
    new.email,
    v_full_name,
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (user_id) do update
  set
    email = excluded.email,
    full_name = coalesce(excluded.full_name, public.users_profile.full_name),
    avatar_url = coalesce(excluded.avatar_url, public.users_profile.avatar_url),
    updated_at = timezone('utc', now());

  return new;
end;
$$;

revoke all on function public.handle_auth_user_created() from public;
grant execute on function public.handle_auth_user_created() to service_role;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_auth_user_created();

insert into public.users_profile (
  user_id,
  email,
  full_name,
  avatar_url
)
select
  au.id,
  au.email,
  coalesce(au.raw_user_meta_data ->> 'full_name', au.raw_user_meta_data ->> 'name'),
  au.raw_user_meta_data ->> 'avatar_url'
from auth.users au
on conflict (user_id) do update
set
  email = excluded.email,
  full_name = coalesce(excluded.full_name, public.users_profile.full_name),
  avatar_url = coalesce(excluded.avatar_url, public.users_profile.avatar_url),
  updated_at = timezone('utc', now());
