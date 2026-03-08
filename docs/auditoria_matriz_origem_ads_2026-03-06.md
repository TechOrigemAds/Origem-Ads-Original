# Auditoria Matriz - Origem Ads (2026-03-06)

## Top 3 blockers reais (prioridade imediata)
1. Ordem de migrations de tenant inconsistente
- Evidencia: `supabase/migrations/202603050003_enforce_single_tenant_per_user.sql:26` altera `public.tenant_members` antes da criacao em `supabase/migrations/20260305080000_origem_ads_tenant_bootstrap_membership.sql:32`.
- Impacto: risco de falha em ambiente novo.

2. Ausencia da rota `/api/analyze`
- Evidencia: nao existe arquivo em `app/api/analyze/**` (busca de arquivos sem resultado).
- Impacto: gap funcional no fluxo pedido.

3. Conflito `provider` vs `platform` em `ad_accounts`
- Evidencia:
`supabase/migrations/202603050007_create_ad_accounts.sql:109` indice unico `(tenant_id, provider)`
`supabase/migrations/20260305090000_owner_tenant_model_simplification.sql:386` indice unico `(tenant_id, platform)`
`lib/ads-connect.ts:55` upsert `onConflict: "tenant_id,provider"`
`lib/ads-connect.ts:39` grava `platform: provider`
- Impacto: risco de duplicidade logica e comportamento divergente.

## Observacao de fonte de verdade
- `supabase/schema_public_after.sql` e `supabase/schema_migrations_dump.sql` estao vazios.
- Esta matriz foi montada por evidencias de migrations + rotas/codigo.

## Matriz
| Objeto pedido | Equivalente real | Existe | Nao existe | Inconsistente | Evidencia | Acao necessaria |
|---|---|---|---|---|---|---|
| tabela: `adaccounts` | `public.ad_accounts` | SIM | NAO | SIM | `supabase/migrations/202603050007_create_ad_accounts.sql:4` | Unificar contrato em 1 campo canonico (`platform` ou `provider`) e alinhar indice/upsert. |
| tabela: `admetricsdaily` | `public.ad_metrics_daily` | SIM | NAO | NAO | `supabase/migrations/20260304045146_origem_ads_mvp_core_schema.sql:125` | Manter. |
| tabela: `addecisions` | `public.ad_decisions` | SIM | NAO | NAO | `supabase/migrations/20260304042552_origem_ads_saas_architecture.sql:89` | Manter. |
| tabela: `ad_decisions_cache` | `public.ad_decisions_cache` | SIM | NAO | NAO | `supabase/migrations/20260304045146_origem_ads_mvp_core_schema.sql:160` | Manter (legado compativel). |
| tabela: `synclogs` | `public.sync_logs` | SIM | NAO | NAO | `supabase/migrations/20260305100000_ad_metrics_ingestion_hardening.sql:238` | Manter; avaliar tornar `tenant_id` obrigatorio. |
| tabela: `synclocks` | `public.sync_locks` | SIM | NAO | NAO | `supabase/migrations/20260305100000_ad_metrics_ingestion_hardening.sql:353` | Manter. |
| tabela: `events` | equivalente parcial: `public.tracking_events` | NAO | SIM | SIM | `supabase/migrations/20260304051000_origem_ads_tracking_v2_adaptation.sql:141` e checagem condicional `supabase/migrations/20260305100000_ad_metrics_ingestion_hardening.sql:409` | Definir contrato oficial (`events` vs `tracking_events`) e criar view/alias se necessario. |
| tabela: `accountsettings` | `public.account_settings` | SIM | NAO | NAO | `supabase/migrations/20260305110000_create_account_settings.sql:6` | Manter. |
| tabela: `tenantcapabilities` | nenhum encontrado | NAO | SIM | NAO | busca por `tenant_capabilities` sem ocorrencias | Criar migration incremental se o recurso for requisito. |
| view: `adperformancemv` | `public.ad_performance_mv` | SIM | NAO | NAO | `supabase/migrations/20260306100000_optimize_ads_analytics_engine.sql:14` | Manter. |
| view: `addecisionengine` | `public.ad_decision_engine` | SIM | NAO | NAO | `supabase/migrations/20260306100000_optimize_ads_analytics_engine.sql:115` | Manter. |
| view: `adprofitradar` | `public.ad_profit_radar` | SIM | NAO | NAO | `supabase/migrations/20260306100000_optimize_ads_analytics_engine.sql:169` | Manter. |
| view: `adprofitprojection` | `public.ad_profit_projection` | SIM | NAO | NAO | `supabase/migrations/20260306100000_optimize_ads_analytics_engine.sql:247` | Manter. |
| view: `adinsightfeed` | `public.ad_insight_feed` | SIM | NAO | NAO | `supabase/migrations/20260306100000_optimize_ads_analytics_engine.sql:283` | Manter. |
| rota: `/api/radar` | `app/api/radar/route.ts` | SIM | NAO | NAO | `app/api/radar/route.ts:174` | Manter. |
| rota: `/api/analyze` | nenhum arquivo encontrado | NAO | SIM | NAO | busca por `app/api/analyze/**` sem resultado | Criar rota incremental com reuse de camada existente (sem duplicar logica). |
| rota: `/dashboard/radar` | nenhum arquivo encontrado | NAO | SIM | NAO | busca por `app/dashboard/radar/**` sem resultado | Criar pagina incremental, consumindo `/api/radar`. |
| rota/pagina: `/connect-ads` | `app/connect-ads/page.tsx` | SIM | NAO | NAO | `app/connect-ads/page.tsx:15` | Manter. |
| multi-tenant: `tenants` | `public.tenants` | SIM | NAO | NAO | `supabase/migrations/20260305080000_origem_ads_tenant_bootstrap_membership.sql:8` | Manter. |
| multi-tenant: `usersprofile` | `public.users_profile` | SIM | NAO | NAO | `supabase/migrations/202603050005_create_users_profile_on_signup.sql:4` | Manter. |
| multi-tenant: `tenant_members` | `public.tenant_members` | SIM | NAO | SIM | criacao: `supabase/migrations/20260305080000_origem_ads_tenant_bootstrap_membership.sql:32`; alter anterior: `supabase/migrations/202603050003_enforce_single_tenant_per_user.sql:26` | Corrigir ordem de bootstrap por migration incremental idempotente. |
| multi-tenant: `user_tenants` | `public.user_tenants` | SIM | NAO | NAO | `supabase/migrations/20260304045146_origem_ads_mvp_core_schema.sql:3` | Manter como legado/compat. |
| coluna critica: `tenantid` | `tenant_id` | SIM | NAO | NAO | `supabase/migrations/20260304045146_origem_ads_mvp_core_schema.sql:135` | Manter padrao snake_case. |
| coluna critica: `platform` | `platform` | SIM | NAO | SIM | `supabase/migrations/20260305100000_ad_metrics_ingestion_hardening.sql:7`, `lib/ads-connect.ts:39`, conflito com `provider` | Resolver fonte unica de verdade em `ad_accounts`. |
| coluna critica: `externaladid` | `external_ad_id` | SIM | NAO | NAO | `supabase/migrations/20260305100000_ad_metrics_ingestion_hardening.sql:9` | Manter. |
| coluna critica: `campaignid` | `campaign_id` | SIM | NAO | NAO | `supabase/migrations/20260305100000_ad_metrics_ingestion_hardening.sql:8` | Manter. |
| coluna critica: `spend` | `spend` | SIM | NAO | NAO | `supabase/migrations/20260304045146_origem_ads_mvp_core_schema.sql:140` | Manter. |
| coluna critica: `clicks` | `clicks` | SIM | NAO | NAO | `supabase/migrations/20260305100000_ad_metrics_ingestion_hardening.sql:11` | Manter. |
| coluna critica: `impressions` | `impressions` | SIM | NAO | NAO | `supabase/migrations/20260305100000_ad_metrics_ingestion_hardening.sql:10` | Manter. |
| coluna critica: `conversions` | `conversions` | SIM | NAO | NAO | `supabase/migrations/20260305100000_ad_metrics_ingestion_hardening.sql:12` | Manter. |
| coluna critica: `ingestedat` | `ingested_at` | SIM | NAO | NAO | `supabase/migrations/20260305100000_ad_metrics_ingestion_hardening.sql:13` | Manter. |
| coluna critica: `updatedat` | `updated_at` | SIM | NAO | NAO | `supabase/migrations/20260305100000_ad_metrics_ingestion_hardening.sql:14` | Manter. |
| coluna critica: `averageticket` | `average_ticket` | SIM | NAO | NAO | `supabase/migrations/20260305110000_create_account_settings.sql:11` | Manter. |

## Prioridade sugerida (curta)
1. Corrigir ordem de migrations de tenant (blocker de setup limpo).
2. Entregar `/api/analyze` (blocker funcional).
3. Normalizar `ad_accounts` (`provider` vs `platform`) antes de expandir conectores.
4. Criar `/dashboard/radar` para consumo padrao de `/api/radar`.
5. Decidir contrato `events` vs `tracking_events` e aplicar alias se necessario.
