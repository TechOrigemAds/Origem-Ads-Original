-- Performance indexes for Origem Ads

-- ads
CREATE INDEX IF NOT EXISTS idx_ads_tenant_id
ON public.ads (tenant_id);

-- ads tracking
CREATE UNIQUE INDEX IF NOT EXISTS idx_ads_tracking_code
ON public.ads (tracking_code);

-- clicks
CREATE INDEX IF NOT EXISTS idx_clicks_ad_id
ON public.clicks (ad_id);

-- sales
CREATE INDEX IF NOT EXISTS idx_sales_ad_id
ON public.sales (ad_id);

-- metrics
CREATE INDEX IF NOT EXISTS idx_metrics_ad_date
ON public.ad_metrics_daily (ad_id, date);

-- decisions
CREATE INDEX IF NOT EXISTS idx_decisions_ad_id
ON public.ad_decisions (ad_id);

-- tenant_members
CREATE INDEX IF NOT EXISTS idx_tenant_members_user_id
ON public.tenant_members (user_id);
