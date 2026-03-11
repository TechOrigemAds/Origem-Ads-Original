-- public.money_leak_detector_v2.sql
-- Conservative, non-destructive: uses ad_profit_radar_v2 as source, does not alter or replace any existing view.

create or replace view public.money_leak_detector_v2 as
select
  apr.tenant_id,
  apr.external_ad_id,
  apr.campaign_id,
  apr.spend as spend,
  apr.revenue_attributed as revenue_attributed,
  apr.profit_7d as profit,
  apr.roas as roas,
  case
    when apr.spend >= 200 and apr.revenue_attributed = 0 then 'money_leak'
    when apr.roas < 0.8 and apr.spend >= 100 then 'losing_money'
    when apr.roas > 3 and apr.spend >= 100 then 'scale_opportunity'
    else 'keep_watching'
  end as radar_zone,
  case
    when apr.spend >= 200 and apr.revenue_attributed = 0 then 'PAUSE'
    when apr.roas < 0.8 and apr.spend >= 100 then 'ADJUST'
    when apr.roas > 3 and apr.spend >= 100 then 'SCALE'
    else 'OBSERVE'
  end as decision,
  case
    when apr.spend >= 200 and apr.revenue_attributed = 0 then 'Spend relevante sem receita atribuida'
    when apr.roas < 0.8 and apr.spend >= 100 then 'ROAS abaixo do limite'
    when apr.roas > 3 and apr.spend >= 100 then 'ROAS alto com spend suficiente'
    else 'Dados ainda sem sinal forte'
  end as reason
from public.ad_profit_radar_v2 apr;

-- Notas:
-- - Não altera nenhuma tabela ou view existente.
-- - Diagnóstico e zonas são calculados apenas a partir de ad_profit_radar_v2.
-- - Compatível com MVP e pode ser evoluída sem riscos para consumidores atuais.
