-- 20260310114000_campaign_expected_revenue_v6.sql
-- Auditado: campaign_features/adprofitradar/model_predictions

begin;

create extension if not exists pgcrypto;

do $$
begin
  if to_regclass('public.campaign_features') is null then
    raise exception '[campaign_expected_revenue_v6] tabela obrigatoria ausente: public.campaign_features';
  end if;

  if to_regclass('public.adprofitradar') is null then
    raise exception '[campaign_expected_revenue_v6] relacao obrigatoria ausente: public.adprofitradar';
  end if;

  if to_regclass('public.model_predictions') is null then
    raise exception '[campaign_expected_revenue_v6] tabela obrigatoria ausente: public.model_predictions';
  end if;
end
$$;

create or replace function public.compute_campaign_expected_revenue(p_tenant_id uuid)
returns table(campaign_id text, expected_revenue numeric, conversion_rate numeric)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  with model_stats as (
    select
      coalesce(avg(mp.prediction), 0.05)::numeric as avg_prediction
    from public.model_predictions mp
    where mp.tenant_id = p_tenant_id
      and mp.model_name like '%conversation%'
      and mp.entity_type = 'conversation'
  ),
  ticket_stats as (
    select
      coalesce(avg(asettings.average_ticket), 150)::numeric as average_ticket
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
    case
      when coalesce(cf.clicks, 0) > 0 then
        round((coalesce(ar.conversions_7d, 0)::numeric / cf.clicks::numeric), 4)
      else 0::numeric
    end as conversion_rate
  from public.adprofitradar ar
  left join public.campaign_features cf
    on cf.tenant_id = ar.tenantid
   and cf.campaign_id = coalesce(nullif(ar.externaladid, ''), 'unknown_campaign')
  cross join ticket_stats
  cross join model_stats
  where ar.tenantid = p_tenant_id;
end;
$$;

revoke all on function public.compute_campaign_expected_revenue(uuid) from public;
grant execute on function public.compute_campaign_expected_revenue(uuid) to authenticated, service_role;

do $$
declare
  v_tenant_id constant uuid := 'cb429752-11d2-49c2-82e9-2659e79d7479'::uuid;
begin
  if exists (
    select 1
    from public.tenants t
    where t.id = v_tenant_id
  ) then
    insert into public.campaign_features (
      tenant_id,
      campaign_id,
      expected_revenue,
      conversion_rate,
      computed_at
    )
    select
      v_tenant_id,
      c.campaign_id,
      c.expected_revenue::numeric(12,2),
      c.conversion_rate::numeric(6,4),
      now()
    from public.compute_campaign_expected_revenue(v_tenant_id) c
    on conflict (tenant_id, campaign_id)
    do update
    set
      expected_revenue = excluded.expected_revenue,
      conversion_rate = excluded.conversion_rate,
      computed_at = excluded.computed_at;
  end if;
end
$$;

commit;

-- Validacao manual:
-- select * from public.compute_campaign_expected_revenue('cb429752-11d2-49c2-82e9-2659e79d7479'::uuid);
-- select campaign_id, expected_revenue from public.campaign_features where tenant_id = 'cb429752-11d2-49c2-82e9-2659e79d7479'::uuid;
