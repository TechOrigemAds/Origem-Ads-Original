# Prompt 2.1 - Validacao Funcional Minima

## Objetivo
Provar funcionalmente o nucleo `message -> normalization -> hash -> cache/classification -> state -> features` com idempotencia real, antes do Prompt 3.

## Execucao
- Migration aplicada para validacao SQL e correcoes de compatibilidade de tipo.
- RPC de smoke test executado: `public.run_prompt2_smoke_v1(p_run_id)`.
- Evidencia bruta salva em `docs/data_moat_v6_prompt2_1_smoke_result.json`.

## Cenario validado
1. Insercao de `conversation_event` com `message_text` de compra.
2. `public.process_conversation_event_v1(event_id)`.
3. Verificacao de criacao/atualizacao em:
   - `norm.conversation_state`
   - `public.conversation_features`
   - `norm.processed_conversation_events`
   - `norm.message_classification_cache`
4. Replay tecnico do mesmo `event_id`.
5. Verificacao de ausencia de duplicacao de side effects.
6. Caso adicional de monotonicidade de stage com segundo evento menos forte na mesma conversa.

## Resultado
- Status: **PASS**
- Checks aprovados:
  - `state_created = true`
  - `features_created = true`
  - `processed_registered = true`
  - `replay_no_side_effect_dup = true`
  - `replay_count_incremented = true`
  - `cache_usage_stable_on_replay = true`
  - `stage_monotonic = true`

## Bugs encontrados e corrigidos
1. `norm.conversation_state.conversation_id` em tipo `uuid` no ambiente, conflitava com fluxo textual.
   - Correcao: migration `20260311153000_data_moat_v6_conversation_state_id_text_fix.sql`.
2. `public.conversation_features.conversation_id` em tipo `uuid` no ambiente, conflitava com upsert por `conversation_id` textual.
   - Correcao: migration `20260311154000_data_moat_v6_conversation_features_id_text_fix.sql`.

## Riscos remanescentes
- `process_conversation_batch_v1` ainda varre eventos e depende do guard para suprimir repeticao (funcional, mas pode gerar custo extra). Otimizacao incremental pode entrar no Prompt 5.
- Policy de `norm.conversation_state` para `authenticated` permanece ampla por compatibilidade; revisar endurecimento final no Prompt 5 sem quebrar contratos atuais.

## Conclusao de gate
Prompt 2 considerado **apto para liberar Prompt 3** no criterio funcional minimo desta etapa.
