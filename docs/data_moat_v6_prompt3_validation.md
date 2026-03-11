# Prompt 3 - Outcome Financeiro Central (Validacao)

## Objetivo
Tornar outcome financeiro um sinal central, idempotente e replay-safe, sem quebrar contratos antigos.

## Implementacao realizada
- `public.sales` estendida com campos opcionais retrocompativeis:
  - `conversation_id`, `lead_id`, `converted`, `sale_value`, `currency`, `product_name`, `service_name`, `outcome_source`, `closed_at`.
- Trigger de contexto em `public.sales` para preencher defaults/outcome fields a partir de metadata sem quebrar payload legado.
- Funcao principal idempotente:
  - `serve.apply_sale_outcome_v1(sale_id, actor)`
  - wrapper: `public.apply_sale_outcome_v1(sale_id, actor)`.
- Dedupe/replay financeiro:
  - `norm.processed_sale_outcomes` com chave logica por `tenant_id + outcome_key` (`unique_external_id` ou `sale_id`).
- Propagacao para:
  - `norm.conversation_state` (converted, sale_value, stage terminal won/lost)
  - `public.conversation_features` (compacta: converted, sale_value, current_stage, last_message_at)
- Auditoria minima obrigatoria:
  - `sale_outcome_applied`
  - `sale_outcome_replay_suppressed`
  - `sale_outcome_linkage_missing`
- Compatibilidade de conversao sem valor:
  - ajuste de constraint `sales_revenue_check` para `revenue >= 0`.

## Validacao funcional (smoke)
- RPC: `public.run_prompt3_smoke_v1(p_run_id)`
- Script: `scripts/prompt3_smoke.js`
- Evidencia: `docs/data_moat_v6_prompt3_smoke_result.json`

### Casos cobertos
1. Conversao com valor.
2. Conversao sem valor.
3. Replay do mesmo outcome sem duplicacao logica.
4. Propagacao para `state`.
5. Propagacao para `features`.
6. Auditoria minima registrada.

## Resultado
- Status: **PASS**
- Replay financeiro retornou `duplicate` e `replay_count=1`.
- Auditoria registrou `applied_events=2` e `replay_events=1` no run validado.

## Risco remanescente
- Em fluxos sem `conversation_id`/`tracking_id`, o outcome e aplicado em modo `processed_without_linkage` (auditado), sem atualizar state/features por falta de chave de vinculacao.
