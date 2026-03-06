-- 20260305100000_ad_metrics_ingestion_hardening.sql
-- Harden ad_metrics_daily ingestion path for real Meta/Google imports.

begin;

alter table public.ad_metrics_daily
  add column if not exists platform text,
  add column if not exists campaign_id text,
  add column if not exists external_ad_id text,
  add column if not exists impressions int not null default 0,
  add column if not exists clicks int not null default 0,
  add column if not exists conversions int not null default 0,
  add column if not exists ingested_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

update public.ad_metrics_daily amd
set platform = case
  when lower(coalesce(a.platform, '')) in ('meta', 'facebook', 'facebook_ads') then 'meta'
  when lower(coalesce(a.platform, '')) in ('google', 'google_ads', 'adwords') then 'google'
  else 'other'
end
from public.ads a
where amd.platform is null
  and a.id = amd.ad_id
  and a.tenant_id = amd.tenant_id;

update public.ad_metrics_daily
set platform = 'other'
where platform is null;

-- Best-effort backfill for source IDs when tracking_code exists in ads.
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'ads'
      and column_name = 'tracking_code'
  ) then
    update public.ad_metrics_daily amd
    set external_ad_id = coalesce(amd.external_ad_id, a.tracking_code::text)
    from public.ads a
    where amd.external_ad_id is null
      and a.id = amd.ad_id
      and a.tenant_id = amd.tenant_id
      and a.tracking_code is not null;
  end if;
end
$$;

alter table public.ad_metrics_daily
  alter column platform set default 'other',
  alter column platform set not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'ad_metrics_daily_platform_check'
      and conrelid = 'public.ad_metrics_daily'::regclass
  ) then
    alter table public.ad_metrics_daily
      add constraint ad_metrics_daily_platform_check
      check (platform in ('meta', 'google', 'other'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'ad_metrics_daily_spend_non_negative'
      and conrelid = 'public.ad_metrics_daily'::regclass
  ) then
    alter table public.ad_metrics_daily
      add constraint ad_metrics_daily_spend_non_negative
      check (spend >= 0);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'ad_metrics_daily_revenue_non_negative'
      and conrelid = 'public.ad_metrics_daily'::regclass
  ) then
    alter table public.ad_metrics_daily
      add constraint ad_metrics_daily_revenue_non_negative
      check (revenue >= 0);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'ad_metrics_daily_impressions_non_negative'
      and conrelid = 'public.ad_metrics_daily'::regclass
  ) then
    alter table public.ad_metrics_daily
      add constraint ad_metrics_daily_impressions_non_negative
      check (impressions >= 0);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'ad_metrics_daily_clicks_non_negative'
      and conrelid = 'public.ad_metrics_daily'::regclass
  ) then
    alter table public.ad_metrics_daily
      add constraint ad_metrics_daily_clicks_non_negative
      check (clicks >= 0);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'ad_metrics_daily_conversions_non_negative'
      and conrelid = 'public.ad_metrics_daily'::regclass
  ) then
    alter table public.ad_metrics_daily
      add constraint ad_metrics_daily_conversions_non_negative
      check (conversions >= 0);
  end if;
end
$$;

-- External ID dedupe for API imports where ad IDs come from provider payloads.
drop index if exists public.idx_ad_metrics_daily_tenant_platform_external_ad_date;

create unique index if not exists idx_ad_metrics_external_unique
  on public.ad_metrics_daily (tenant_id, platform, external_ad_id, date)
  where external_ad_id is not null;

create index if not exists idx_ad_metrics_daily_tenant_date_desc
  on public.ad_metrics_daily (tenant_id, date desc);

create index if not exists idx_ad_metrics_daily_tenant_platform_date_desc
  on public.ad_metrics_daily (tenant_id, platform, date desc);

create index if not exists idx_ad_metrics_campaign
  on public.ad_metrics_daily (tenant_id, campaign_id, date desc);

create or replace function public.trigger_set_timestamp()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists set_updated_at on public.ad_metrics_daily;
create trigger set_updated_at
before update on public.ad_metrics_daily
for each row
execute function public.trigger_set_timestamp();

create or replace function public.update_ad_metrics_daily(
  p_from date default (current_date - interval '30 day')::date,
  p_to date default current_date
)
returns void
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  insert into public.ad_metrics_daily (
    tenant_id,
    ad_id,
    platform,
    date,
    revenue,
    sales_count,
    spend,
    ingested_at,
    updated_at,
    created_at
  )
  with days as (
    select generate_series(p_from, p_to, interval '1 day')::date as date
  ),
  ad_days as (
    select
      a.tenant_id,
      a.id as ad_id,
      case
        when lower(coalesce(a.platform, '')) in ('meta', 'facebook', 'facebook_ads') then 'meta'
        when lower(coalesce(a.platform, '')) in ('google', 'google_ads', 'adwords') then 'google'
        else 'other'
      end as platform,
      d.date,
      coalesce(a.ad_spend, 0)::numeric(14, 2) as spend
    from public.ads a
    cross join days d
  ),
  sales_daily as (
    select
      s.tenant_id,
      s.ad_id,
      s.created_at::date as date,
      sum(coalesce(s.revenue, 0))::numeric(14, 2) as revenue,
      count(*)::int as sales_count
    from public.sales s
    where s.created_at::date between p_from and p_to
    group by s.tenant_id, s.ad_id, s.created_at::date
  )
  select
    ad.tenant_id,
    ad.ad_id,
    ad.platform,
    ad.date,
    coalesce(sd.revenue, 0)::numeric(14, 2) as revenue,
    coalesce(sd.sales_count, 0)::int as sales_count,
    ad.spend,
    now(),
    now(),
    now()
  from ad_days ad
  left join sales_daily sd
    on sd.tenant_id = ad.tenant_id
   and sd.ad_id = ad.ad_id
   and sd.date = ad.date
  on conflict (tenant_id, ad_id, date)
  do update set
    platform = excluded.platform,
    revenue = excluded.revenue,
    sales_count = excluded.sales_count,
    spend = excluded.spend,
    ingested_at = now(),
    updated_at = now();
end;
$$;

revoke all on function public.update_ad_metrics_daily(date, date) from public;
grant execute on function public.update_ad_metrics_daily(date, date) to service_role;

create table if not exists public.sync_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  platform text not null,
  account_id text,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  duration_ms int,
  status text not null default 'running',
  records_imported int not null default 0,
  error_message text,
  metadata jsonb,
  created_at timestamptz not null default now()
);

alter table public.sync_logs
  add column if not exists duration_ms int;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'sync_logs_tenant_fk'
      and conrelid = 'public.sync_logs'::regclass
  ) then
    alter table public.sync_logs
      add constraint sync_logs_tenant_fk
      foreign key (tenant_id)
      references public.tenants (id)
      on delete cascade;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'sync_logs_platform_check'
      and conrelid = 'public.sync_logs'::regclass
  ) then
    alter table public.sync_logs
      add constraint sync_logs_platform_check
      check (platform in ('meta', 'google', 'other'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'sync_logs_status_check'
      and conrelid = 'public.sync_logs'::regclass
  ) then
    alter table public.sync_logs
      add constraint sync_logs_status_check
      check (status in ('running', 'success', 'partial', 'error'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'sync_logs_records_imported_non_negative'
      and conrelid = 'public.sync_logs'::regclass
  ) then
    alter table public.sync_logs
      add constraint sync_logs_records_imported_non_negative
      check (records_imported >= 0);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'sync_logs_duration_ms_non_negative'
      and conrelid = 'public.sync_logs'::regclass
  ) then
    alter table public.sync_logs
      add constraint sync_logs_duration_ms_non_negative
      check (duration_ms is null or duration_ms >= 0);
  end if;
end
$$;

create index if not exists idx_sync_logs_tenant_started_at
  on public.sync_logs (tenant_id, started_at desc);

create index if not exists idx_sync_logs_platform_started_at
  on public.sync_logs (platform, started_at desc);

create index if not exists idx_sync_logs_status_started_at
  on public.sync_logs (status, started_at desc);

alter table public.sync_logs enable row level security;
alter table public.sync_logs force row level security;

drop policy if exists sync_logs_select_tenant_members on public.sync_logs;
create policy sync_logs_select_tenant_members
on public.sync_logs
for select
to authenticated
using (
  tenant_id is not null
  and public.is_tenant_member(tenant_id)
);

drop policy if exists sync_logs_service_role_all on public.sync_logs;
create policy sync_logs_service_role_all
on public.sync_logs
for all
to service_role
using (true)
with check (true);

revoke all on table public.sync_logs from public;
revoke all on table public.sync_logs from anon;
revoke all on table public.sync_logs from authenticated;
grant select on table public.sync_logs to authenticated;
grant select, insert, update, delete on table public.sync_logs to service_role;

create table if not exists public.sync_locks (
  tenant_id uuid not null,
  platform text not null,
  locked_at timestamptz not null default now(),
  primary key (tenant_id, platform)
);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'sync_locks_tenant_fk'
      and conrelid = 'public.sync_locks'::regclass
  ) then
    alter table public.sync_locks
      add constraint sync_locks_tenant_fk
      foreign key (tenant_id)
      references public.tenants (id)
      on delete cascade;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'sync_locks_platform_check'
      and conrelid = 'public.sync_locks'::regclass
  ) then
    alter table public.sync_locks
      add constraint sync_locks_platform_check
      check (platform in ('meta', 'google', 'other'));
  end if;
end
$$;

create index if not exists idx_sync_locks_locked_at
  on public.sync_locks (locked_at desc);

alter table public.sync_locks enable row level security;
alter table public.sync_locks force row level security;

drop policy if exists sync_locks_service_role_all on public.sync_locks;
create policy sync_locks_service_role_all
on public.sync_locks
for all
to service_role
using (true)
with check (true);

revoke all on table public.sync_locks from public;
revoke all on table public.sync_locks from anon;
revoke all on table public.sync_locks from authenticated;
grant select, insert, update, delete on table public.sync_locks to service_role;

do $$
begin
  if to_regclass('public.events') is not null
     and exists (
       select 1
       from information_schema.columns
       where table_schema = 'public'
         and table_name = 'events'
         and column_name = 'user_id'
     )
     and exists (
       select 1
       from information_schema.columns
       where table_schema = 'public'
         and table_name = 'events'
         and column_name = 'created_at'
     )
  then
    create index if not exists idx_events_user_created
      on public.events (user_id, created_at desc);
  end if;
end
$$;

alter table public.ad_accounts
  add column if not exists refresh_token text,
  add column if not exists token_expires_at timestamptz;

update public.ad_accounts
set status = case
  when status is null or btrim(status) = '' then 'connected'
  when lower(status) in ('connected', 'pending', 'syncing', 'expired', 'error') then lower(status)
  else 'error'
end
where status is null
   or btrim(status) = ''
   or lower(status) not in ('connected', 'pending', 'syncing', 'expired', 'error');

do $$
begin
  if exists (
    select 1
    from pg_constraint
    where conname = 'ad_accounts_status_check'
      and conrelid = 'public.ad_accounts'::regclass
  ) then
    alter table public.ad_accounts
      drop constraint ad_accounts_status_check;
  end if;

  alter table public.ad_accounts
    add constraint ad_accounts_status_check
    check (status in ('connected', 'pending', 'syncing', 'expired', 'error'));
exception
  when duplicate_object then
    null;
end
$$;

create index if not exists idx_ad_accounts_tenant_status
  on public.ad_accounts (tenant_id, status);

create index if not exists idx_ad_accounts_token_expires_at
  on public.ad_accounts (token_expires_at)
  where token_expires_at is not null;

commit;
