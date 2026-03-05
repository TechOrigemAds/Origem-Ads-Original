-- 202603050006_harden_users_profile_trigger.sql
-- Harden users_profile bootstrap trigger and ensure profile analytics timestamp.

do $$
begin
  if to_regclass('public.users_profile') is null then
    raise exception 'public.users_profile table not found. Run 202603050005_create_users_profile_on_signup.sql first.';
  end if;
end;
$$;

alter table public.users_profile
  add column if not exists created_at timestamptz;

update public.users_profile
set created_at = timezone('utc', now())
where created_at is null;

alter table public.users_profile
  alter column created_at set default timezone('utc', now());

alter table public.users_profile
  alter column created_at set not null;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users_profile (
    user_id,
    email,
    full_name,
    avatar_url,
    created_at,
    updated_at
  )
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url',
    timezone('utc', now()),
    timezone('utc', now())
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

revoke all on function public.handle_new_user() from public;
grant execute on function public.handle_new_user() to service_role;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user();
