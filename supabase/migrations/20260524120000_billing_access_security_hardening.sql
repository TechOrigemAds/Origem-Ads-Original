begin;

do $$
begin
  if to_regprocedure('public.get_tenant_id()') is null then
    raise exception 'SECURITY HARDENING BLOCKED: public.get_tenant_id() is required and was not found';
  end if;
end
$$;

do $$
begin
  if to_regclass('public.subscriptions') is not null then
    execute 'revoke all privileges on table public.subscriptions from public';
    execute 'revoke all privileges on table public.subscriptions from anon';
    execute 'revoke insert, update, delete, truncate, references, trigger on table public.subscriptions from authenticated';
    execute 'grant select on table public.subscriptions to authenticated';
    execute 'grant all privileges on table public.subscriptions to service_role';

    execute 'alter table public.subscriptions enable row level security';
    execute 'alter table public.subscriptions force row level security';

    execute 'drop policy if exists "Tenant subscriptions" on public.subscriptions';
    execute 'drop policy if exists subscriptions_select_tenant on public.subscriptions';
    execute $sql$
      create policy subscriptions_select_tenant
      on public.subscriptions
      for select
      to authenticated
      using (tenant_id = public.get_tenant_id())
    $sql$;
  end if;
end
$$;

do $$
begin
  if to_regclass('public.tenant_capabilities') is not null then
    execute 'revoke all privileges on table public.tenant_capabilities from public';
    execute 'revoke all privileges on table public.tenant_capabilities from anon';
    execute 'revoke insert, update, delete, truncate, references, trigger on table public.tenant_capabilities from authenticated';
    execute 'grant select on table public.tenant_capabilities to authenticated';
    execute 'grant all privileges on table public.tenant_capabilities to service_role';

    execute 'alter table public.tenant_capabilities enable row level security';
    execute 'alter table public.tenant_capabilities force row level security';

    execute 'drop policy if exists tenant_capabilities_select_tenant on public.tenant_capabilities';
    execute $sql$
      create policy tenant_capabilities_select_tenant
      on public.tenant_capabilities
      for select
      to authenticated
      using (tenant_id = public.get_tenant_id())
    $sql$;
  end if;
end
$$;

do $$
begin
  if to_regclass('public.stripe_webhook_events') is not null then
    execute 'revoke all privileges on table public.stripe_webhook_events from public';
    execute 'revoke all privileges on table public.stripe_webhook_events from anon';
    execute 'revoke all privileges on table public.stripe_webhook_events from authenticated';
    execute 'grant all privileges on table public.stripe_webhook_events to service_role';

    execute 'alter table public.stripe_webhook_events enable row level security';
    execute 'alter table public.stripe_webhook_events force row level security';

    execute 'drop policy if exists "Service role manages stripe webhook events" on public.stripe_webhook_events';
    execute 'drop policy if exists stripe_webhook_events_service_role_all on public.stripe_webhook_events';
    execute $sql$
      create policy stripe_webhook_events_service_role_all
      on public.stripe_webhook_events
      for all
      to service_role
      using (true)
      with check (true)
    $sql$;
  end if;
end
$$;

do $$
begin
  if to_regclass('public.stripe_events') is not null then
    execute 'revoke all privileges on table public.stripe_events from public';
    execute 'revoke all privileges on table public.stripe_events from anon';
    execute 'revoke all privileges on table public.stripe_events from authenticated';
    execute 'grant all privileges on table public.stripe_events to service_role';

    execute 'alter table public.stripe_events enable row level security';
    execute 'alter table public.stripe_events force row level security';
  end if;
end
$$;

do $$
begin
  if to_regclass('public.stripe_events_processed') is not null then
    execute 'revoke all privileges on table public.stripe_events_processed from public';
    execute 'revoke all privileges on table public.stripe_events_processed from anon';
    execute 'revoke all privileges on table public.stripe_events_processed from authenticated';
    execute 'grant all privileges on table public.stripe_events_processed to service_role';

    execute 'alter table public.stripe_events_processed enable row level security';
    execute 'alter table public.stripe_events_processed force row level security';
  end if;
end
$$;

commit;
