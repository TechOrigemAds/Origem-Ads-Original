-- supabase/migrations/20260310_add_expected_roas_to_campaign_features.sql
-- Adds expected_roas column if missing

ALTER TABLE public.campaign_features ADD COLUMN IF NOT EXISTS expected_roas numeric;
