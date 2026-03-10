-- 20260310_expected_revenue_v6.sql
-- Auditado: account_settings.average_ticket, adprofitradar.externaladid

begin;

create extension if not exists pgcrypto;

create table if not exists public.revenue_forecasts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  campaign_id text not null,
  observed_revenue numeric(12,2) not null default 0,
  expected_revenue numeric(12,2) not null default 0,
  predicted_revenue numeric(12,2) not null default 0,
  confidence_score numeric(6,4) not null default 0,
  computed_at timestamptz not null default now()
);

create unique index if not exists uq_revenue_forecasts_tenant_campaign
  on public.revenue_forecasts (tenant_id, campaign_id);

alter table public.revenue_forecasts enable row level security;
alter table public.revenue_forecasts force row level security;

drop policy if exists revenue_forecasts_tenant_access on public.revenue_forecasts;
create policy revenue_forecasts_tenant_access
  on public.revenue_forecasts
  for all
  to authenticated
  using (public.is_tenant_member(tenant_id))
  with check (public.is_tenant_member(tenant_id));

drop policy if exists revenue_forecasts_service_role_all on public.revenue_forecasts;
create policy revenue_forecasts_service_role_all
  on public.revenue_forecasts
  for all
  to service_role
  using (true)
  with check (true);

revoke all on table public.revenue_forecasts from public;
revoke all on table public.revenue_forecasts from anon;
revoke all on table public.revenue_forecasts from authenticated;
grant select, insert, update, delete on table public.revenue_forecasts to authenticated;
grant select, insert, update, delete on table public.revenue_forecasts to service_role;

create or replace function public.compute_expected_revenue(p_tenant_id uuid)
returns table(campaign_id text, expected_revenue numeric, confidence numeric)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  with model_stats as (
    select
      coalesce(avg(mp.prediction), 0.05)::numeric as avg_prediction,
      coalesce(avg(mp.confidence), 0.5)::numeric as avg_confidence
    from public.model_predictions mp
    where mp.tenant_id = p_tenant_id
      and mp.model_name in ('conversation_sale_prob', 'radar-conversation-score-v6')
      and mp.entity_type = 'conversation'
  ),
  ticket_stats as (
    select coalesce(avg(asettings.average_ticket), 150)::numeric as average_ticket
    from public.account_settings asettings
    where asettings.tenant_id = p_tenant_id
  )
  select
    coalesce(nullif(ar.externaladid, ''), 'unknown_campaign') as campaign_id,
    round(
      ticket_stats.average_ticket
      * model_stats.avg_prediction
      * greatest(coalesce(ar.conversions_7d, 0)::numeric, 1),
      2
    ) as expected_revenue,
    model_stats.avg_confidence as confidence
  from public.adprofitradar ar
  cross join ticket_stats
  cross join model_stats
  where ar.tenantid = p_tenant_id;
end;
$$;

revoke all on function public.compute_expected_revenue(uuid) from public;
grant execute on function public.compute_expected_revenue(uuid) to authenticated, service_role;

do $$
declare
  v_tenant_id constant uuid := 'cb429752-11d2-49c2-82e9-2659e79d7479'::uuid;
begin
  if exists (
    select 1
    from public.tenants t
    where t.id = v_tenant_id
  ) then
    insert into public.revenue_forecasts (
      tenant_id,
      campaign_id,
      expected_revenue,
      predicted_revenue,
      confidence_score,
      computed_at
    )
    select
      v_tenant_id,
      r.campaign_id,
      r.expected_revenue::numeric(12,2),
      r.expected_revenue::numeric(12,2),
      r.confidence::numeric(6,4),
      now()
    from public.compute_expected_revenue(v_tenant_id) r
    on conflict (tenant_id, campaign_id)
    do update
    set
      expected_revenue = excluded.expected_revenue,
      predicted_revenue = excluded.predicted_revenue,
      confidence_score = excluded.confidence_score,
      computed_at = excluded.computed_at;
  end if;
end
$$;

commit;

-- Manual validation snippets (run outside migration):
-- select * from public.compute_expected_revenue('cb429752-11d2-49c2-82e9-2659e79d7479'::uuid);
-- select count(*) from public.revenue_forecasts where tenant_id = 'cb429752-11d2-49c2-82e9-2659e79d7479'::uuid;
