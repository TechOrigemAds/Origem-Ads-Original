alter table public.tracking_sessions
  add column if not exists short_ref text;

create unique index if not exists idx_tracking_sessions_tenant_short_ref_unique
  on public.tracking_sessions (tenant_id, short_ref)
  where short_ref is not null;
