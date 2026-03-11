# Prompt 4 - Fila Minima de Revisao Operacional

## Objetivo
Implementar uma fila minima de revisao humana, append-only por padrao, sem UI nova, sem ACL nova e sem workflow complexo.

## Implementacao
- Estrutura principal: `serve.review_queue`.
- View de leitura aberta: `serve.review_queue_open_v1`.
- Enfileiramento idempotente: `serve.enqueue_review_item_v1(...)`.
- Resolucao manual auditavel: `serve.resolve_review_item_v1(review_id, actor, note)`.
- Wrappers publicos para RPC:
  - `public.enqueue_review_item_v1(...)`
  - `public.resolve_review_item_v1(...)`

## Regras de entrada integradas
1. Baixa confianca de classificacao (`low_confidence_classification`).
2. Fallback elegivel nao configurado (`fallback_not_configured`).
3. Outcome sem linkage (`outcome_without_linkage`).
4. Sinal closing sem outcome aplicado (`closing_without_outcome`).
5. Inconsistencia state/features (`state_feature_inconsistency`).

## Integracao minima no pipeline
- Trigger em `norm.processed_conversation_events` para baixa confianca/fallback elegivel.
- Trigger em `norm.processed_sale_outcomes` para `processed_without_linkage`.
- Trigger em `norm.conversation_state` para inconsistencias objetivas e closing sem outcome.

## Idempotencia da fila
- Deduplicacao de item aberto por `(tenant_id, dedupe_key)`.
- Repeticoes incrementam `hit_count` e atualizam `last_seen_at`.

## Validacao funcional
- RPC: `public.run_prompt4_smoke_v1(p_run_id)`.
- Script: `scripts/prompt4_smoke.js`.
- Evidencia: `docs/data_moat_v6_prompt4_smoke_result.json`.

### Resultado do smoke
- Status: **PASS**.
- Itens criados:
  - `low_confidence_classification`
  - `fallback_not_configured`
  - `outcome_without_linkage`
- Leitura de fila aberta funcionando (`serve.review_queue_open_v1`).
- Resolucao manual funcionando.
- Auditoria de resolucao registrada (`review_item_resolved`).

## Riscos remanescentes
- A trigger de inconsistencia pode gerar ruido operacional em cenarios de atualizacao frequente (dedupe protege duplicacao aberta, mas ainda pode elevar `hit_count`).
- Ajuste fino de prioridade por reason_code pode ser feito no Prompt 5, sem alterar contrato.
