# Data Moat v6 Core Hardening v3 - Prompt 1 Audit

## Scope
Audit only. No broad functional change, no parallel architecture, no cosmetic refactor.

## A) Already exists and is good
- Event spine v6 with deterministic event id and dedupe registry in raw layer is present and active.
  - Evidence: `dashboard/supabase/migrations/20260311133000_data_moat_v6_schemas.sql`, `dashboard/supabase/migrations/20260311134000_data_moat_v6_raw.sql`.
- Append-only guards and daily partition helpers exist for high-volume raw tables.
  - Evidence: `raw.tg_append_only_guard`, `raw.ensure_daily_partitions`.
- Decision runtime foundation exists with queue, worker heartbeat, decision log, action emission, outcomes and counterfactuals.
  - Evidence: `dashboard/supabase/migrations/20260311140000_data_moat_v6_decision_structures.sql`, `dashboard/supabase/migrations/20260311141000_data_moat_v6_decision_runtime.sql`.
- Governance baseline exists: audit schema, admin event logging function, lifecycle policy tables.
  - Evidence: `dashboard/supabase/migrations/20260311142000_data_moat_v6_governance.sql`.
- Feature versioning core exists (`feat.feature_versions` with `is_active`).
  - Evidence: `dashboard/supabase/migrations/20260311135000_data_moat_v6_norm_feat.sql`.

## B) Already exists but incomplete
- Outcome ingestion path exists (`tracking_events -> sales` and direct `POST /api/sale`), but not yet wired as central conversation outcome signal (state/features/audit chain is incomplete).
  - Evidence: `dashboard/supabase/migrations/20260304073000_origem_ads_stability_event_driven_hardening.sql`, `dashboard/app/api/webhooks/sale/route.ts`, `dashboard/app/api/sale/route.ts`.
- QA suite names match required checks, but current tests are mostly status-level probes and do not assert deep invariants for message-level replay/state/features/outcome coupling.
  - Evidence: `origem-qa/tests/api/data_moat.spec.js`, `origem-qa/tests/e2e/decision_e2e.spec.js`.
- `public.conversation_features` exists and can be reused, but current fields are narrow and legacy-oriented.
  - Evidence: `dashboard/supabase/migrations/20260309200500_feature_layer_conversation_features.sql`.

## C) Missing or inconsistent
- Deterministic message normalization + stable normalized hash for conversation text is not found as a first-class pipeline contract.
- Tenant+normalized_hash classification cache (final accepted classification only) is not found.
- Replay guard equivalent to processed conversation events before side effects is not found for message/state/features/outcome chain.
- `norm.conversation_state` is referenced as source-of-truth in spec, but not found in current v6 schema set.
- Taxonomy contract (intent/objection/stage) with strict stage monotonic/terminal rules is not implemented in a visible canonical object.
- `serve.review_queue` (append-only minimal operational queue) is not found.
- Mandatory audit coverage for core events is partial for this moat chain.
  - Explicit risk: missing audit on outcome apply, stage terminal override, replay side-effect suppression, fallback call, review resolution.
- Side-effect duplication risk remains in conversation pipeline because there is no visible message-level dedupe guard equivalent to raw event dedupe for state/features/outcome writes.

## D) Closed recommendations by impact order
1. Prompt 2: Add deterministic message pipeline core (normalize -> hash -> dedupe/cache -> classification precedence -> incremental idempotent state/features updates) by adapting existing structures.
2. Prompt 3: Make financial outcome central and idempotent for conversation chain, with safe replay and propagation to state/features/audit.
3. Prompt 4: Add minimal append-only `serve.review_queue` with explicit reasons and traceability only.
4. Prompt 5: Harden QA to enforce invariants (determinism, replay no duplicate side effects, state/features consistency, outcome propagation, stage monotonic/terminal rules).

## Gap backlog for Prompt 2-5
- Prompt 2 backlog:
  - Define canonical deterministic normalization function and normalized hash contract.
  - Add/extend cache keyed by `(tenant_id, normalized_hash)` storing only accepted final classification.
  - Implement precedence: dedupe -> cache hit -> deterministic SQL -> optional fallback -> review enqueue.
  - Freeze taxonomy to:
    - intent: `price`, `delivery`, `availability`, `purchase`, `discount`, `comparison`, `other`
    - objection: `price_resistance`, `delivery_friction`, `availability_friction`, `trust`, `timing`, `none`
    - stage: `new`, `considering`, `negotiating`, `closing`, `won`, `lost`
  - Enforce stage monotonic default and terminal `won/lost` behavior.
- Prompt 3 backlog:
  - Adapt existing sales flow to attach optional `conversation_id`, `lead_id`, `outcome_source`, `closed_at`, `currency`, `product_name`/`service_name`.
  - Add strict idempotent outcome apply and replay-safe propagation to state/features.
  - Add mandatory audit on outcome apply and replay suppression events.
- Prompt 4 backlog:
  - Create minimal append-only review queue with explicit `reason_code` and payload trace.
  - Add entry rules for low confidence, intent=other eligible fallback, unresolved purchase signal without outcome, and state/features/outcome inconsistency.
  - Add manual resolution marker with audit event.
- Prompt 5 backlog:
  - Strengthen tests beyond HTTP status: assert data invariants and no duplicate side effects.
  - Add deterministic hash/classification replay tests and stage monotonic/terminal tests.

## Likely files to change in next stages
- SQL migrations (new incremental files): `dashboard/supabase/migrations/*.sql`.
- Existing SQL bases likely referenced/extended:
  - `dashboard/supabase/migrations/20260311135000_data_moat_v6_norm_feat.sql`
  - `dashboard/supabase/migrations/20260309200500_feature_layer_conversation_features.sql`
  - `dashboard/supabase/migrations/20260311141000_data_moat_v6_decision_runtime.sql`
  - `dashboard/supabase/migrations/20260311142000_data_moat_v6_governance.sql`
  - `dashboard/supabase/migrations/20260304073000_origem_ads_stability_event_driven_hardening.sql`
- API/runtime integration points:
  - `dashboard/app/api/webhooks/sale/route.ts`
  - `dashboard/app/api/sale/route.ts`
- Workers (only if wiring is required by smallest compatible change):
  - `dashboard/workers/decision-worker.js`
  - `dashboard/workers/feature-worker.js`
- QA:
  - `origem-qa/tests/api/data_moat.spec.js`
  - `origem-qa/tests/e2e/decision_e2e.spec.js`
  - Potential new focused specs in `origem-qa/tests/api/` and/or `origem-qa/tests/e2e/`.

## Files used as audit evidence
- `dashboard/supabase/migrations/20260311133000_data_moat_v6_schemas.sql`
- `dashboard/supabase/migrations/20260311134000_data_moat_v6_raw.sql`
- `dashboard/supabase/migrations/20260311135000_data_moat_v6_norm_feat.sql`
- `dashboard/supabase/migrations/20260311140000_data_moat_v6_decision_structures.sql`
- `dashboard/supabase/migrations/20260311141000_data_moat_v6_decision_runtime.sql`
- `dashboard/supabase/migrations/20260311142000_data_moat_v6_governance.sql`
- `dashboard/supabase/migrations/20260309200500_feature_layer_conversation_features.sql`
- `dashboard/supabase/migrations/20260304073000_origem_ads_stability_event_driven_hardening.sql`
- `dashboard/app/api/webhooks/sale/route.ts`
- `dashboard/app/api/sale/route.ts`
- `origem-qa/tests/api/data_moat.spec.js`
- `origem-qa/tests/e2e/decision_e2e.spec.js`