begin;

-- Keep historical webhook/import rows usable by the new confirmed-sales analytics model.
update public.sales
set status = 'confirmed',
    confirmed_at = coalesce(confirmed_at, created_at)
where status = 'pending'
  and (
    provider is not null
    or external_id is not null
    or unique_external_id is not null
  );

-- Ensure fallback attribution path inserts confirmed sales directly.
create or replace function public.attribute_sale(
  p_tracking_id text,
  p_revenue numeric,
  p_unique_external_id text default null,
  p_metadata jsonb default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session_id uuid;
  v_tenant_id uuid;
  v_ad_id uuid;
begin
  select id, tenant_id, ad_id
  into v_session_id, v_tenant_id, v_ad_id
  from public.tracking_sessions
  where tracking_id = p_tracking_id
    and (expires_at is null or expires_at > now())
  order by created_at desc
  limit 1;

  if v_session_id is not null then
    begin
      insert into public.sales (
        tenant_id,
        ad_id,
        tracking_id,
        value,
        refund_amount,
        revenue,
        status,
        confirmed_at,
        unique_external_id,
        metadata,
        created_at
      )
      values (
        v_tenant_id,
        v_ad_id,
        p_tracking_id,
        p_revenue,
        0,
        p_revenue,
        'confirmed',
        now(),
        p_unique_external_id,
        p_metadata,
        now()
      )
      on conflict (tenant_id, unique_external_id)
      do nothing;
    exception
      when unique_violation then
        null;
    end;
  end if;
end;
$$;

revoke all on function public.attribute_sale(text, numeric, text, jsonb) from public;
grant execute on function public.attribute_sale(text, numeric, text, jsonb) to service_role;

commit;
