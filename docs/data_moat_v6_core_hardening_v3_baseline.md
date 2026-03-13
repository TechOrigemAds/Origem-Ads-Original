# Data Moat v6 Core Hardening v3 - Baseline Operacional (Etapa Atual)

## Mandato
Endurecer apenas o nucleo operacional do Data Moat v6 ja existente, sem reconstrucao, sem arquitetura paralela e sem expansao de escopo.

## Escopo Fechado
- sem refatoracao estetica
- sem analytics pesado
- sem UI nova, dashboard novo, ACL nova ou workflow complexo
- sem expansao para fase 2/3/4
- preferir adaptacao sobre recriacao

## Fluxo-alvo
message -> normalization -> hash -> cache/classification -> state -> features -> outcome -> audit

## Defaults e Precedencia Travados
- CLASSIFIER_MIN_CONFIDENCE = 0.65
- abaixo disso: manter SQL deterministico valido, marcar baixa confianca e enfileirar revisao
- intent=other e categoria valida
- fallback e opcional, complementar, fail-safe e sem side effect fora do pipeline principal
- cache key oficial: (tenant_id, normalized_hash)
- precedencia: dedupe -> cache hit -> SQL deterministico -> fallback opcional -> review queue

## Fonte de Verdade por Camada
- processamento: raw/norm/serve existentes no v6
- snapshot operacional: norm.conversation_state
- features derivadas: public.conversation_features
- outcome financeiro: fluxo adaptado de public.sales
- revisao operacional: serve.review_queue

## Criterios de Aceite (nesta etapa de baseline)
- documento de baseline registrado
- componentes v6 relevantes identificados no repositorio
- checkpoint Git da etapa sem mudanca funcional ampla

## Nao-objetivos
- nao implementar ainda migrations amplas do nucleo
- nao alterar comportamento funcional de pipeline
- nao criar estruturas paralelas para state/features/outcome/review

## Componentes v6 encontrados como base
### Migrations (core v6)
- supabase/migrations/20260311133000_data_moat_v6_schemas.sql
- supabase/migrations/20260311134000_data_moat_v6_raw.sql
- supabase/migrations/20260311135000_data_moat_v6_norm_feat.sql
- supabase/migrations/20260311140000_data_moat_v6_decision_structures.sql
- supabase/migrations/20260311141000_data_moat_v6_decision_runtime.sql
- supabase/migrations/20260311142000_data_moat_v6_governance.sql

### Workers/runtime
- workers/decision-worker.js
- workers/feature-worker.js
- workers/retrain-worker.js
- package.json scripts: worker:decision, worker:feature, worker:retrain

### Fluxo financeiro e ingestao existentes
- app/api/webhooks/sale/route.ts
- app/api/sale/route.ts
- app/api/pixel/route.ts
- migrations de normalizacao/dedupe de tracking_events->sales:
  - 20260304051000_origem_ads_tracking_v2_adaptation.sql
  - 20260304073000_origem_ads_stability_event_driven_hardening.sql

### QA existente de Data Moat
- ../origem-qa/tests/api/data_moat.spec.js
- ../origem-qa/qa-config.js

Baseline desta etapa concluido.
