begin;

alter table public.ad_metrics_daily add column if not exists spend_source text null;
alter table public.ad_metrics_daily add column if not exists spend_origin text null;
alter table public.ad_metrics_daily add column if not exists source_tracking_link_id uuid null;
alter table public.ad_metrics_daily add column if not exists investment_mode text null;
alter table public.ad_metrics_daily add column if not exists manual_investment_value numeric(14,2) null;
alter table public.ad_metrics_daily add column if not exists spend_source_updated_at timestamptz null;

commit;