alter table public.conversation_events
  add column if not exists meta_capi_status text default 'pending',
  add column if not exists meta_capi_event_id text,
  add column if not exists retry_count integer default 0,
  add column if not exists next_retry_at timestamptz;

update public.conversation_events
set retry_count = 0
where retry_count is null;

alter table public.conversation_events
  alter column retry_count set default 0;

alter table public.ad_accounts
  add column if not exists active boolean default true,
  add column if not exists pixel_id text,
  add column if not exists test_event_code text;

update public.ad_accounts
set active = true
where active is null;

alter table public.ad_accounts
  alter column active set default true;
