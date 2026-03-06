-- 20260306123000_update_ad_insight_feed_scale_opportunity.sql
-- Consolidate scale insight typing without changing ad_decision_engine contract.

begin;

create or replace view public.ad_insight_feed as
with base as (
  select
    de.tenant_id,
    de.ad_id,
    de.ad_name,
    de.platform,
    de.period_start,
    de.period_end,
    de.decision,
    de.confidence,
    de.confidence_score,
    de.roi,
    de.roi_30d,
    de.revenue_7d,
    de.revenue_30d,
    de.spend_7d,
    de.spend_30d,
    de.conversions_7d,
    de.conversions_30d,
    de.average_ticket,
    de.profit_7d,
    de.gross_profit_30d,
    de.test_strength,
    de.reason,
    de.rationale
  from public.ad_decision_engine de
),
anomaly_insights as (
  select
    b.tenant_id,
    b.ad_id,
    b.ad_name,
    b.platform,
    b.period_start,
    b.period_end,
    b.decision,
    b.confidence,
    b.confidence_score,
    b.roi,
    b.roi_30d,
    b.revenue_7d,
    b.revenue_30d,
    b.spend_7d,
    b.spend_30d,
    b.conversions_7d,
    b.conversions_30d,
    b.average_ticket,
    b.profit_7d,
    b.gross_profit_30d,
    b.test_strength,
    'money_leak'::text as insight_type,
    'Este anuncio esta operando com ROI negativo e pode estar queimando dinheiro.'::text as recommendation,
    b.rationale,
    now() as generated_at
  from base b
  where b.roi < 1
    and b.spend_7d > b.average_ticket

  union all

  select
    b.tenant_id,
    b.ad_id,
    b.ad_name,
    b.platform,
    b.period_start,
    b.period_end,
    b.decision,
    b.confidence,
    b.confidence_score,
    b.roi,
    b.roi_30d,
    b.revenue_7d,
    b.revenue_30d,
    b.spend_7d,
    b.spend_30d,
    b.conversions_7d,
    b.conversions_30d,
    b.average_ticket,
    b.profit_7d,
    b.gross_profit_30d,
    b.test_strength,
    'spend_without_conversion'::text as insight_type,
    'Este anuncio ja gastou mais que o ticket medio sem gerar vendas.'::text as recommendation,
    b.rationale,
    now() as generated_at
  from base b
  where b.spend_7d > b.average_ticket
    and b.conversions_7d = 0

  union all

  select
    b.tenant_id,
    b.ad_id,
    b.ad_name,
    b.platform,
    b.period_start,
    b.period_end,
    b.decision,
    b.confidence,
    b.confidence_score,
    b.roi,
    b.roi_30d,
    b.revenue_7d,
    b.revenue_30d,
    b.spend_7d,
    b.spend_30d,
    b.conversions_7d,
    b.conversions_30d,
    b.average_ticket,
    b.profit_7d,
    b.gross_profit_30d,
    b.test_strength,
    'performance_drop'::text as insight_type,
    'O desempenho deste anuncio caiu significativamente na ultima semana.'::text as recommendation,
    b.rationale,
    now() as generated_at
  from base b
  where b.roi_30d > 0
    and b.roi < (b.roi_30d * 0.6)
),
scale_insights as (
  select
    b.tenant_id,
    b.ad_id,
    b.ad_name,
    b.platform,
    b.period_start,
    b.period_end,
    b.decision,
    b.confidence,
    b.confidence_score,
    b.roi,
    b.roi_30d,
    b.revenue_7d,
    b.revenue_30d,
    b.spend_7d,
    b.spend_30d,
    b.conversions_7d,
    b.conversions_30d,
    b.average_ticket,
    b.profit_7d,
    b.gross_profit_30d,
    b.test_strength,
    'scale_opportunity'::text as insight_type,
    'Escalar investimento mantendo monitoramento de ROI e lucro.'::text as recommendation,
    b.rationale,
    now() as generated_at
  from base b
  where b.decision = 'scale'
),
decision_insights as (
  select
    b.tenant_id,
    b.ad_id,
    b.ad_name,
    b.platform,
    b.period_start,
    b.period_end,
    b.decision,
    b.confidence,
    b.confidence_score,
    b.roi,
    b.roi_30d,
    b.revenue_7d,
    b.revenue_30d,
    b.spend_7d,
    b.spend_30d,
    b.conversions_7d,
    b.conversions_30d,
    b.average_ticket,
    b.profit_7d,
    b.gross_profit_30d,
    b.test_strength,
    case
      when b.decision = 'adjust' then 'optimization'
      when b.decision = 'pause' then 'risk'
      when b.decision = 'observe' then 'observe'
      else 'opportunity'
    end as insight_type,
    case
      when b.decision = 'adjust' then 'Ajustar criativo, oferta ou segmentacao antes de aumentar verba.'
      when b.decision = 'pause' then 'Pausar e realocar investimento para proteger margem.'
      when b.decision = 'observe' then 'Observar por mais dados antes de tomar uma acao definitiva.'
      else 'Oportunidade identificada; validar sinais antes de escalar.'
    end as recommendation,
    b.rationale,
    now() as generated_at
  from base b
  where b.decision <> 'scale'
)
select * from anomaly_insights
union all
select * from scale_insights
union all
select * from decision_insights;

commit;
