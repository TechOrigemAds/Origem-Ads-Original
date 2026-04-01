alter table if exists public.attribution_results
  add column if not exists tracking_id text null;

create index if not exists idx_attribution_results_tenant_tracking_id
  on public.attribution_results (tenant_id, tracking_id);

create or replace function public.deterministic_attribution(
  p_tenant_id uuid default null,
  p_limit integer default 1000
)
returns table (
  inserted integer,
  skipped integer
)
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_candidates integer := 0;
  v_inserted integer := 0;
begin
  with candidate_rows as (
    select r.*
    from public.resolve_identity_edges(p_tenant_id, p_limit) r
    where r.order_id is not null
  ),
  inserted_rows as (
    insert into public.attribution_results (
      tenant_id,
      order_id,
      engine_type,
      external_ad_id,
      credit,
      confidence_score,
      attributed_revenue,
      tracking_id,
      metadata
    )
    select
      c.tenant_id,
      c.order_id,
      'deterministic',
      c.external_ad_id,
      1.0::numeric,
      1.0::numeric,
      (
        coalesce(
          nullif(to_jsonb(o) ->> 'revenue', '')::numeric,
          nullif(to_jsonb(o) ->> 'order_value', '')::numeric,
          0::numeric
        ) * 1.0::numeric
      )::numeric(14, 2),
      coalesce(
        nullif(btrim(o.tracking_id), ''),
        case
          when o.external_order_id like 'trk:%'
            then nullif(substring(o.external_order_id from 5), '')
          else null
        end
      ) as tracking_id,
      jsonb_build_object(
        'pipeline', 'auto-attribution',
        'revenue_source', 'orders',
        'click_event_id', c.click_event_id,
        'conversation_event_id', c.conversation_event_id,
        'confidence', 1.0,
        'tracking_id_source',
          case
            when nullif(btrim(o.tracking_id), '') is not null then 'orders.tracking_id'
            when o.external_order_id like 'trk:%' then 'orders.external_order_id'
            else null
          end
      )
    from candidate_rows c
    join public.orders o
      on o.id = c.order_id
     and o.tenant_id = c.tenant_id
    on conflict (tenant_id, order_id, engine_type)
    do nothing
    returning 1
  )
  select
    (select count(*) from candidate_rows),
    (select count(*) from inserted_rows)
  into v_candidates, v_inserted;

  inserted := v_inserted;
  skipped := greatest(v_candidates - v_inserted, 0);

  return next;
end;
$$;

revoke all on function public.deterministic_attribution(uuid, integer) from public;
grant execute on function public.deterministic_attribution(uuid, integer) to service_role;
