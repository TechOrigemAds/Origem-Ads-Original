-- Performance indexes for Origem Ads

-- ads
DO $$
BEGIN
	IF EXISTS (
		SELECT 1
		FROM information_schema.columns
		WHERE table_schema = 'public'
			AND table_name = 'ads'
			AND column_name = 'tenant_id'
	) THEN
		CREATE INDEX IF NOT EXISTS idx_ads_tenant_id
		ON public.ads (tenant_id);
	END IF;
END;
$$;

-- ads tracking
DO $$
BEGIN
	IF EXISTS (
		SELECT 1
		FROM information_schema.columns
		WHERE table_schema = 'public'
			AND table_name = 'ads'
			AND column_name = 'tracking_code'
	) THEN
		CREATE UNIQUE INDEX IF NOT EXISTS idx_ads_tracking_code
		ON public.ads (tracking_code);
	END IF;
END;
$$;

-- clicks
DO $$
BEGIN
	IF EXISTS (
		SELECT 1
		FROM information_schema.columns
		WHERE table_schema = 'public'
			AND table_name = 'clicks'
			AND column_name = 'ad_id'
	) THEN
		CREATE INDEX IF NOT EXISTS idx_clicks_ad_id
		ON public.clicks (ad_id);
	END IF;
END;
$$;

-- sales
DO $$
BEGIN
	IF EXISTS (
		SELECT 1
		FROM information_schema.columns
		WHERE table_schema = 'public'
			AND table_name = 'sales'
			AND column_name = 'ad_id'
	) THEN
		CREATE INDEX IF NOT EXISTS idx_sales_ad_id
		ON public.sales (ad_id);
	END IF;
END;
$$;

-- metrics
DO $$
BEGIN
	IF EXISTS (
		SELECT 1
		FROM information_schema.columns
		WHERE table_schema = 'public'
			AND table_name = 'ad_metrics_daily'
			AND column_name = 'ad_id'
	)
	AND EXISTS (
		SELECT 1
		FROM information_schema.columns
		WHERE table_schema = 'public'
			AND table_name = 'ad_metrics_daily'
			AND column_name = 'date'
	) THEN
		CREATE INDEX IF NOT EXISTS idx_metrics_ad_date
		ON public.ad_metrics_daily (ad_id, date);
	END IF;
END;
$$;

-- decisions
DO $$
BEGIN
	IF EXISTS (
		SELECT 1
		FROM information_schema.columns
		WHERE table_schema = 'public'
			AND table_name = 'ad_decisions'
			AND column_name = 'ad_id'
	) THEN
		CREATE INDEX IF NOT EXISTS idx_decisions_ad_id
		ON public.ad_decisions (ad_id);
	END IF;
END;
$$;

-- tenant_members
DO $$
BEGIN
	IF EXISTS (
		SELECT 1
		FROM information_schema.columns
		WHERE table_schema = 'public'
			AND table_name = 'tenant_members'
			AND column_name = 'user_id'
	) THEN
		CREATE INDEX IF NOT EXISTS idx_tenant_members_user_id
		ON public.tenant_members (user_id);
	END IF;
END;
$$;
