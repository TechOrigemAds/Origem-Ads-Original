begin;

alter table public.pipeline_runs
  add column if not exists skipped int,
  add column if not exists tracking_reconcile_updated int,
  add column if not exists reconcile_updated int,
  add column if not exists revenue_residual_zero_count int,
  add column if not exists refreshed boolean,
  add column if not exists refresh_error text;

alter table public.pipeline_runs
  alter column skipped set default 0,
  alter column tracking_reconcile_updated set default 0,
  alter column reconcile_updated set default 0,
  alter column revenue_residual_zero_count set default 0,
  alter column refreshed set default false;

update public.pipeline_runs
set
  skipped = coalesce(skipped, 0),
  tracking_reconcile_updated = coalesce(tracking_reconcile_updated, 0),
  reconcile_updated = coalesce(reconcile_updated, 0),
  revenue_residual_zero_count = coalesce(revenue_residual_zero_count, 0),
  refreshed = coalesce(refreshed, false)
where skipped is null
   or tracking_reconcile_updated is null
   or reconcile_updated is null
   or revenue_residual_zero_count is null
   or refreshed is null;

commit;
