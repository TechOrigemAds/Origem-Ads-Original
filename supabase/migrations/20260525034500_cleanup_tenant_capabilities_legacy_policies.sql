begin;

-- Remove legacy duplicate tenant_capabilities policies that resolve tenant_id from JWT claims.
-- The canonical policy tenant_capabilities_select_tenant uses public.get_tenant_id().
drop policy if exists "tenant isolation" on public.tenant_capabilities;
drop policy if exists tenant_isolation on public.tenant_capabilities;

commit;
