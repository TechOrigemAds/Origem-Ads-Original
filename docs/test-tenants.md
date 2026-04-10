# Test Tenants Piloto (Smoke Preview)

Este documento acompanha `supabase/scripts/seed_smoke_preview_tenants_pilot.sql`.

## Modelos (6 tenants exatos)

| Modelo | tenant_name | tenant_id (fixo) | Expectativa de modo |
|---|---|---|---|
| NONE | `smoke_preview_none_01` | `f9f2a3d8-8c27-4d7e-9e52-8d250c750101` | `previewMode = none` |
| PARTIAL_CONV | `smoke_preview_partial_conv_01` | `f9f2a3d8-8c27-4d7e-9e52-8d250c750102` | `previewMode = partial` |
| PARTIAL_SALES | `smoke_preview_partial_sales_01` | `f9f2a3d8-8c27-4d7e-9e52-8d250c750103` | `previewMode = partial` |
| NOCOMP | `smoke_preview_nocomp_01` | `f9f2a3d8-8c27-4d7e-9e52-8d250c750104` | `previewMode = partial`, `comparisonReady = false`, `meaningfulComparisonReady = false` |
| FULL | `smoke_preview_full_01` | `f9f2a3d8-8c27-4d7e-9e52-8d250c750105` | `previewMode = full`, `comparisonReady = true`, `meaningfulComparisonReady = true` |
| ACTSUB_FULL | `smoke_preview_actsub_full_01` | `f9f2a3d8-8c27-4d7e-9e52-8d250c750106` | gate oficial cai para `previewMode = none` por assinatura ativa (mas dataset nasce com 2 itens comparaveis) |

## Envs sugeridas para smoke atual

- `SMOKE_TENANT_NO_COMPARISON=f9f2a3d8-8c27-4d7e-9e52-8d250c750104`
- `SMOKE_TENANT_COMPARISON_READY=f9f2a3d8-8c27-4d7e-9e52-8d250c750105`
- `SMOKE_TENANT_ACTIVE_SUBSCRIPTION=f9f2a3d8-8c27-4d7e-9e52-8d250c750106`

## Execucao (manual)

1. Rodar o SQL piloto:
   - `supabase/scripts/seed_smoke_preview_tenants_pilot.sql`
2. Rodar refresh manual (necessario para materialized views):
   - `refresh materialized view public.ad_performance_mv;`
   - `refresh materialized view public.roas_7d;`
   - `refresh materialized view public.roas_30d;`
3. Rodar as queries de verificacao no fim do proprio SQL.

## Membership minima para uso autenticado

Para abrir telas autenticadas com usuario real (nao service role), o tenant precisa estar resolvivel por:

- `users_profile.tenant_id`, ou
- `tenant_members (tenant_id, user_id)` com `user_id` valido em `auth.users`, ou
- fallback legado `user_tenants`.

Este seed **nao** faz bind automatico em `auth.users` para evitar acoplamento com ambiente.
Faça esse bind manualmente no ambiente alvo quando precisar de QA via browser autenticado.

## Observacao de contrato comparavel

A comparacao util usa `adId` vindo do overview. No caminho atual, isso nasce de `external_ad_id` em:

- `ad_profit_radar`
- `ad_insight_feed`

Por isso FULL/ACTSUB_FULL e NOCOMP foram montados com controle explicito de `external_ad_id` distinto (ou unico no NOCOMP).
