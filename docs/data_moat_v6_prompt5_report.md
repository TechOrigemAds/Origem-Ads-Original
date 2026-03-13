# Prompt 5 - Hardening Final + QA Critico (A-G)

## A. Resumo do endurecimento/correcoes
- Reduzida revarredura no batch conversacional:
  - `serve.process_conversation_batch_v1` agora prioriza eventos ainda nao presentes em `norm.processed_conversation_events`.
- Reduzido ruido de `state_feature_inconsistency`:
  - trigger so enfileira inconsistencia quando `conversation_features.last_message_at` ja alcancou o mesmo ponto temporal do `conversation_state`.
- Revisado trigger de outcome para evitar acionamentos desnecessarios:
  - `public.tg_apply_sale_outcome_v1` ignora updates sem alteracao logica e ignora `pending` sem sinal de conversao.
- Mantida compatibilidade de contrato com foco em baixo risco.
- Corrigidas mensagens operacionais com encoding quebrado em handlers alterados (`/api/sale`, `/api/webhooks/sale`).

## B. Arquivos alterados
- `supabase/migrations/20260311190000_data_moat_v6_prompt5_hardening.sql`
- `scripts/prompt5_final_check.js`
- `docs/data_moat_v6_prompt5_final_result.json`
- `app/api/sale/route.ts`
- `app/api/webhooks/sale/route.ts`

## C. Testes/smokes adicionados ou ajustados
- Novo check consolidado: `scripts/prompt5_final_check.js`
  - valida determinismo de normalizacao/hash
  - roda probe do batch conversacional
  - executa smoke Prompt 2 (idempotencia message->state/features)
  - executa smoke Prompt 3 (outcome com/sem valor + replay)
  - valida fila minima via `enqueue_review_item_v1` + `resolve_review_item_v1`
- Evidencia: `docs/data_moat_v6_prompt5_final_result.json`.

## D. Riscos remanescentes reais
- `state_feature_inconsistency` ainda pode gerar alguns itens em cenarios limite de sincronizacao concorrente, embora menos ruidoso.
- `norm.conversation_state` ainda permite `FOR ALL` para `authenticated` (legado de compatibilidade); endurecimento adicional exigiria avaliacao de impacto em clientes.
- Scripts de smoke permanecem no repo para validacao operacional; se desejado, podem ser movidos para pasta de tooling interno no ciclo seguinte.

## E. Fora de escopo de proposito
- Sem UI nova/dashboard/ACL/workflow complexo para review queue.
- Sem novos subsistemas de analytics.
- Sem expansao para fases 2/3/4.
- Sem refatoracao arquitetural ampla.

## F. Comandos usados para validacao local
1. `npx supabase db push --include-all`
2. `npx eslint app/api/sale/route.ts app/api/webhooks/sale/route.ts`
3. `node --check scripts/prompt5_final_check.js`
4. `node scripts/prompt5_final_check.js`
5. `node --check scripts/prompt3_smoke.js`
6. `node --check scripts/prompt4_smoke.js`

## G. Checkpoint Git da etapa
- Commit desta etapa: **(preenchido apos commit)**
- Escopo: hardening final do nucleo + QA consolidado.
