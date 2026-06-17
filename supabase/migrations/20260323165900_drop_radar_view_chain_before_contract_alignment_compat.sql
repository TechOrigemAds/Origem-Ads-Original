-- 20260323165900_drop_radar_view_chain_before_contract_alignment_compat.sql
-- Compat: drop ad_profit_radar and all dependent views in reverse dependency order
-- so that 20260323170000 can CREATE OR REPLACE VIEW with the new column contract.
-- No CASCADE used — each view dropped explicitly in safe order.

begin;

drop view if exists public.ad_insight_feed;
drop view if exists public.adinsightfeed;
drop view if exists public.ad_profit_projection;
drop view if exists public.confidence_scores;
drop view if exists public.delayed_revenue_projection;
drop view if exists public.adprofitradar;
drop view if exists public.ad_profit_radar;

commit;
