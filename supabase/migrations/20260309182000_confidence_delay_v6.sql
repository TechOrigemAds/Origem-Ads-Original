-- 20260309182000_confidence_delay_v6.sql
-- [CABECALHO MODO BIGODE] Confidence + Delay MVP (Incremental v6)
-- Safe and idempotent rollout using derived views and a materialized view.

begin;

create or replace view public.confidence_scores
with (security_invoker = true)
as
with base as (
  select
    apr.*,
    coalesce(nullif(to_jsonb(apr) ->> 'spend_7d', '')::numeric, 0::numeric) as spend_7d_base,
    coalesce(nullif(to_jsonb(apr) ->> 'clicks_7d', '')::numeric, 0::numeric) as clicks_7d_base,
    coalesce(nullif(to_jsonb(apr) ->> 'revenue_gap', '')::numeric, 0::numeric) as revenue_gap_base,
    coalesce(
      nullif(to_jsonb(apr) ->> 'expected_revenue', '')::numeric,
      greatest(coalesce(nullif(to_jsonb(apr) ->> 'spend_7d', '')::numeric, 0::numeric), 1::numeric)
    ) as expected_revenue_base
  from public.adprofitradar apr
)
select
  b.*,
  least(
    1.0::numeric,
    greatest(
      0.0::numeric,
      (
        (coalesce(b.spend_7d_base, 0)::numeric / 100::numeric) +
        (coalesce(b.clicks_7d_base, 0)::numeric / 20::numeric) +
        (
          1::numeric - (
            abs(coalesce(b.revenue_gap_base, 0)::numeric) /
            nullif(greatest(coalesce(b.expected_revenue_base, 1::numeric), 1::numeric), 0::numeric)
          )
        )
      ) / 3::numeric
    )
  )::numeric(6, 5) as confidence_score
from base b
where
  coalesce(
    nullif(auth.jwt() ->> 'role', ''),
    nullif(current_setting('request.jwt.claim.role', true), '')
  ) = 'service_role'
  or b.tenantid::text = coalesce(
    nullif(auth.jwt() ->> 'tenantid', ''),
    nullif(auth.jwt() ->> 'tenant_id', ''),
    nullif(current_setting('request.jwt.claim.tenantid', true), ''),
    nullif(current_setting('request.jwt.claim.tenant_id', true), '')
  );

-- Build conversion delay distribution using the best available identity join key.
do $$
declare
  has_orders_identity_id boolean;
  has_clicks_identity_id boolean;
  has_orders_phone_hash boolean;
  has_clicks_phone_hash boolean;
  join_predicate text;
begin
  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'orders'
      and column_name = 'identity_id'
  ) into has_orders_identity_id;

  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'click_events'
      and column_name = 'identity_id'
  ) into has_clicks_identity_id;

  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'orders'
      and column_name = 'phone_hash'
  ) into has_orders_phone_hash;

  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'click_events'
      and column_name = 'phone_hash'
  ) into has_clicks_phone_hash;

  if has_orders_identity_id and has_clicks_identity_id then
    join_predicate := 'o.identity_id = c.identity_id and o.identity_id is not null';
  elsif has_orders_phone_hash and has_clicks_phone_hash then
    join_predicate := 'o.phone_hash = c.phone_hash and o.phone_hash is not null';
  else
    join_predicate := null;
  end if;

  if to_regclass('public.conversion_delay_distribution') is null then
    if join_predicate is null then
      execute '
        create materialized view public.conversion_delay_distribution as
        select
          null::uuid as tenantid,
          null::int as delay_bucket,
          0::bigint as conv_count,
          0::numeric(14, 2) as avg_ticket
        where false
      ';
    else
      execute format(
        '
          create materialized view public.conversion_delay_distribution as
          select
            o.tenant_id as tenantid,
            width_bucket(
              greatest(
                0::numeric,
                extract(epoch from (coalesce(o.created_at, now()) - coalesce(c.clicked_at, c.created_at, now()))) / 86400.0
              ),
              0,
              30,
              6
            )::int as delay_bucket,
            count(*)::bigint as conv_count,
            avg(coalesce(o.order_value, o.revenue, 0))::numeric(14, 2) as avg_ticket
          from public.orders o
          join public.click_events c
            on c.tenant_id = o.tenant_id
           and %s
          group by o.tenant_id, delay_bucket
        ',
        join_predicate
      );
    end if;
  end if;
end
$$;

create unique index if not exists idx_conversion_delay_distribution_tenant_bucket
  on public.conversion_delay_distribution (tenantid, delay_bucket);

create or replace function public.refresh_delay_dist()
returns void
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if to_regclass('public.conversion_delay_distribution') is null then
    return;
  end if;

  refresh materialized view public.conversion_delay_distribution;
end;
$$;

create or replace view public.delayed_revenue_projection
with (security_invoker = true)
as
with dist as (
  select
    cdd.tenantid,
    cdd.delay_bucket,
    cdd.conv_count,
    cdd.avg_ticket,
    (sum(cdd.conv_count) over (partition by cdd.tenantid))::numeric as total_conv
  from public.conversion_delay_distribution cdd
)
select
  ade.tenantid,
  ade.externaladid,
  coalesce(
    sum(
      coalesce(nullif(to_jsonb(ade) ->> 'clicks_7d', '')::numeric, 0::numeric) *
      (
        coalesce(dist.conv_count, 0)::numeric /
        nullif(coalesce(dist.total_conv, 0)::numeric, 0::numeric)
      ) *
      coalesce(dist.avg_ticket, 0::numeric)
    ),
    0::numeric
  )::numeric(14, 2) as predicted_revenue_7d
from public.adprofitradar ade
left join dist
  on dist.tenantid = ade.tenantid
where
  coalesce(
    nullif(auth.jwt() ->> 'role', ''),
    nullif(current_setting('request.jwt.claim.role', true), '')
  ) = 'service_role'
  or ade.tenantid::text = coalesce(
    nullif(auth.jwt() ->> 'tenantid', ''),
    nullif(auth.jwt() ->> 'tenant_id', ''),
    nullif(current_setting('request.jwt.claim.tenantid', true), ''),
    nullif(current_setting('request.jwt.claim.tenant_id', true), '')
  )
group by ade.tenantid, ade.externaladid;

revoke all on function public.refresh_delay_dist() from public;
grant execute on function public.refresh_delay_dist() to service_role;

grant select on public.confidence_scores to authenticated, service_role;
grant select on public.conversion_delay_distribution to authenticated, service_role;
grant select on public.delayed_revenue_projection to authenticated, service_role;

commit;
