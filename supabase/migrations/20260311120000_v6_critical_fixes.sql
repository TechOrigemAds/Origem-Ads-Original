-- supabase/migrations/20260311120000_v6_critical_fixes.sql
-- Fixes: fan-out, join distortion, missing indexes

-- 1. Fix revenue_intelligence_v (anti-fanout)
DROP VIEW IF EXISTS public.revenue_intelligence_v;
CREATE VIEW public.revenue_intelligence_v AS
SELECT 
  rf.tenant_id,
  rf.campaign_id,
  rf.observed_revenue,
  rf.expected_revenue,
  rf.predicted_revenue,
  cf.expected_roas,
  cf.delay_median_hours,
  COALESCE(mp.confidence_score, 0.5) AS confidence_score
FROM public.revenue_forecasts rf
LEFT JOIN public.campaign_features cf ON rf.tenant_id = cf.tenant_id AND rf.campaign_id = cf.campaign_id
LEFT JOIN (
  SELECT tenant_id, AVG(prediction) AS confidence_score
  FROM public.model_predictions 
  WHERE model_name = 'conversation_sale_probability'
  GROUP BY tenant_id
) mp ON rf.tenant_id = mp.tenant_id;

-- 2. Fix compute_conversion_delay (distinct order + min click)
CREATE OR REPLACE FUNCTION public.compute_conversion_delay(p_tenant_id uuid)
RETURNS TABLE(delay_p50 int, delay_p75 int, delay_p90 int) AS $$
DECLARE
  v_p50 int; v_p75 int; v_p90 int;
BEGIN
  SELECT 
    PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY delay_hours),
    PERCENTILE_CONT(0.75) WITHIN GROUP (ORDER BY delay_hours),
    PERCENTILE_CONT(0.9) WITHIN GROUP (ORDER BY delay_hours)
  INTO v_p50, v_p75, v_p90
  FROM (
    SELECT EXTRACT(EPOCH FROM (o.created_at - MIN(ce.clicked_at)))/3600 AS delay_hours
    FROM public.orders o
    JOIN public.click_events ce ON o.phone_hash = ce.phone_hash
    WHERE o.tenant_id = p_tenant_id
    GROUP BY o.id, o.created_at  -- DISTINCT order
  ) delays;
  
  RETURN QUERY SELECT COALESCE(v_p50, 168)::int, COALESCE(v_p75, 336)::int, COALESCE(v_p90, 672)::int;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Critical Indexes (performance)
CREATE INDEX IF NOT EXISTS idx_orders_phone_hash ON public.orders (phone_hash, tenant_id);
CREATE INDEX IF NOT EXISTS idx_click_events_phone_hash ON public.click_events (phone_hash, tenant_id);
CREATE INDEX IF NOT EXISTS idx_model_predictions_tenant_model ON public.model_predictions (tenant_id, model_name);

-- Refresh views
NOTIFY refresh_revenue_intelligence;
