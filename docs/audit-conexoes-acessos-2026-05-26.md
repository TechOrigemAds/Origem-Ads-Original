# Auditoria de Conexões e Acessos — Origem Ads
**Fase OpFlow: Discovery / Mapeamento Estrito**
**Data: 2026-05-26**
**Estado final: APROVADO COM RESSALVAS**

> Tarefa somente leitura. Nenhum arquivo de produto foi alterado.
> `git diff --exit-code` → EXIT_CODE:0 ✓

---

## Confirmação de integridade

```
git status --short:   ?? docs/origem-ads-current-checkpoint-2026-05-26.md  (sessão anterior)
git diff --stat:      (vazio)
git diff --exit-code: EXIT_CODE:0
```

---

## Mapa geral das conexões encontradas

| # | Família | Conexão / Superfície | Tipo |
|---|---|---|---|
| 1 | Auth/Gates | Supabase Auth + OAuth Callback | Público (Supabase-gerenciado) |
| 2 | Billing | Stripe Checkout Session | Autenticado (sessão cookie) |
| 3 | Billing | Stripe Webhook | Protegido por HMAC (`STRIPE_WEBHOOK_SECRET`) |
| 4 | Tracking | `/api/track/[adId]` — Click Tracker | **Público, sem autenticação** |
| 5 | Tracking | `/api/pixel` — Pixel Events | **Público, sem autenticação** |
| 6 | Sale | `/api/sale` — Sale interno | Autenticado (Bearer JWT) |
| 7 | Sale | `/api/webhooks/sale` — Webhook Universal | Protegido por token/HMAC |
| 8 | Sale | `/api/webhooks/sale/validate` — Validate | Protegido por source token |
| 9 | Attribution | `/api/attribution/run` | Protegido por `ATTRIBUTION_RUN_SECRET` ou basic-auth |
| 10 | Cron | `/api/cron/attribution` | Protegido por CRON_SECRET |
| 11 | Radar | `/api/radar` | Autenticado (Bearer JWT) |
| 12 | Connect | Meta OAuth (`/api/connect/meta/*`) | Autenticado (sessão cookie) |
| 13 | Connect | Google OAuth (`/api/connect/google/*`) | Autenticado (sessão cookie) |
| 14 | Connect | `/api/ads/meta/connect`, `/api/ads/google/connect` | Redirect para #12/#13 |
| 15 | Sales Sources | `/api/sales-sources/*` | Autenticado (Bearer JWT) |
| 16 | Internal | `/api/internal/*` (10+ rotas) | Protegido por `DECISION_EVAL_SECRET` |
| 17 | Control Room | `/api/control-room/*` (3 rotas) | Protegido por cookie HMAC |
| 18 | Edge Fn | `supabase/functions/attribution` | Protegido por Bearer (service-role) |
| 19 | Edge Fn | `supabase/functions/cron-attribution` | Protegido por Bearer interno |
| 20 | Edge Fn | `supabase/functions/refresh-v6` | Service role — sem auth de caller explícita |
| 21 | Integrações | Hotmart, Nuvemshop, Loja Integrada, Shopify | Parsers dentro do webhook universal |
| 22 | Automações | n8n / Make / Zapier / Pluga | Via webhook universal (sem endpoint dedicado) |
| 23 | Rate Limit | Supabase RPC `check_rate_limit` | Interno (não Upstash Redis) |

---

## Tabela detalhada por família

### FAMÍLIA 1 — Billing / Auth / Gates

#### Supabase Auth + OAuth Callback

| Campo | Valor |
|---|---|
| **Rota** | `app/auth/callback/route.ts` |
| **Tipo** | Público — chamado pelo Supabase após login/OAuth |
| **Método HTTP** | GET |
| **Auth** | Troca de código via `createClient()` SSR |
| **Secret/env** | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| **Usa sessão** | Sim — cria sessão cookie |
| **Usa service role** | Não |
| **Tabelas lidas** | `users_profile`, `preview_state`, `subscriptions` (via gate) |
| **Tabelas escritas** | `preview_state` |
| **Pode criar orders** | Não |
| **Pode criar attribution** | Não |
| **Pode afetar billing** | Não |
| **Aceita tenant_id do cliente** | Não |
| **Resolve tenant_id** | `users_profile.tenant_id` → `tenants.owner_id` → `tenant_members.tenant_id` |
| **Risco cross-tenant** | Nenhum |
| **Validações existentes** | Gate oficial `evaluateOfficialFlowGateForCurrentTenant` |
| **Lacuna** | Sem smoke automatizado do callback completo |
| **Evidência** | `app/auth/callback/route.ts`, `lib/auth-redirect.ts`, `lib/preview/preview-eligibility.ts` |

#### Stripe Checkout Session

| Campo | Valor |
|---|---|
| **Rota** | `app/api/billing/checkout-session/route.ts` |
| **Tipo** | Autenticado (sessão cookie) |
| **Método HTTP** | POST |
| **Auth** | `requireTenantContext` → Bearer JWT via admin client |
| **Secret/env** | `STRIPE_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY` |
| **Usa service role** | Sim |
| **Tabelas lidas** | `users_profile`, `tenants`, `tenant_members` |
| **Tabelas escritas** | Nenhuma — cria sessão no Stripe via API |
| **Mostra ao usuário** | URL de checkout Stripe |
| **Pode criar orders** | Não |
| **Pode afetar billing** | Sim — inicia fluxo de checkout |
| **Aceita tenant_id do cliente** | Não — resolvido do JWT |
| **Validações existentes** | BILLING_CHECKOUT_WEBHOOK_SUBSCRIPTION_FLOW: PASS |
| **Lacuna** | Sem smoke isolado do endpoint |
| **Evidência** | `app/api/billing/checkout-session/route.ts`, `lib/billingConfig.ts` |

#### Stripe Webhook

| Campo | Valor |
|---|---|
| **Rota** | `app/api/billing/stripe-webhook/route.ts` |
| **Tipo** | Protegido por HMAC Stripe |
| **Método HTTP** | POST |
| **Auth** | `stripe.webhooks.constructEvent(rawBody, sig, STRIPE_WEBHOOK_SECRET)` — timing-safe |
| **Secret/env** | `STRIPE_WEBHOOK_SECRET` — **ausente do `.env.example`** ⚠️ |
| **Usa service role** | Sim |
| **Tabelas lidas** | `subscriptions` (idempotência) |
| **Tabelas escritas** | `subscriptions`, `stripe_webhook_events` |
| **tenant_id** | Vem de `session.metadata["tenant_id"]` (Stripe) — não do cliente |
| **Pode afetar billing** | Sim — grava subscription, libera tenant |
| **Risco** | Se `STRIPE_WEBHOOK_SECRET` vazar, atacante pode forjar eventos de billing |
| **Validações existentes** | BILLING_CHECKOUT_WEBHOOK_SUBSCRIPTION_FLOW: PASS |
| **Lacuna** | `STRIPE_WEBHOOK_SECRET` ausente do `.env.example` — risco em novos ambientes |
| **Evidência** | `app/api/billing/stripe-webhook/route.ts`, `lib/billing/stripe-webhook-handler.ts` |

#### Preview Availability Gate

| Campo | Valor |
|---|---|
| **Rota** | `app/api/preview-availability/route.ts` |
| **Tipo** | Autenticado (Bearer JWT) |
| **Auth** | `requireTenantContext` |
| **Usa service role** | Sim |
| **Tabelas lidas** | `users_profile`, `tenants`, `tenant_members`, `subscriptions`, `preview_state`, `tracking_links`, `click_events` |
| **Tabelas escritas** | `preview_state` (via gate) |
| **Aceita tenant_id do cliente** | Não |
| **Validações existentes** | `smoke:preview-flow`, `audit:preview-flow` |
| **Evidência** | `app/api/preview-availability/route.ts`, `lib/preview/preview-eligibility.ts` |

---

### FAMÍLIA 2 — Tracking / Orders / Attribution / Radar

#### Track Click (`/api/track/[adId]`)

| Campo | Valor |
|---|---|
| **Rota** | `app/api/track/[adId]/route.ts` |
| **Tipo** | **Público — sem autenticação** |
| **Método HTTP** | GET |
| **Auth** | Nenhuma |
| **Usa service role** | Sim (para escrever) |
| **Tenant resolution** | Lookup em `ads` por `ad_id` (path param) → `ad.tenant_id` — não vem do cliente |
| **Tabelas lidas** | `ads`, `tracking_links` |
| **Tabelas escritas** | `tracking_links` (auto-cria se não existe), `tracking_sessions`, `click_events` |
| **Pode criar orders** | Não |
| **Pode afetar tracking spine** | Sim — ponto de entrada canônico |
| **Aceita tenant_id do cliente** | Não |
| **Rate limiting** | Via `check_rate_limit` RPC (em `registerClickEvent`) |
| **Risco** | Auto-cria `tracking_links` com `ad_id` público. `tenant_id` sempre do `ad`, não arbitrário. |
| **Validações existentes** | Tracking spine smoke completo |
| **Lacuna** | Rate limit no handler do `track` indireto (em `registerClickEvent`) |
| **Evidência** | `app/api/track/[adId]/route.ts`, `lib/registerClickEvent.ts` |

#### Pixel Events (`/api/pixel`) — ACHADO CRÍTICO

| Campo | Valor |
|---|---|
| **Rota** | `app/api/pixel/route.ts` |
| **Tipo** | **Público — sem autenticação** |
| **Método HTTP** | POST |
| **Auth** | Nenhuma |
| **Usa service role** | Sim |
| **Tenant resolution** | Se `tracking_id` presente: resolve via `tracking_sessions`. Se ausente: **usa `tenant_id` do body diretamente** ⚠️ |
| **Tabelas escritas** | `tracking_events` (tabela LEGADO — congelar) |
| **Rate limiting** | 300/min por IP |
| **Aceita tenant_id do cliente** | **SIM — quando sem `tracking_id`** ⚠️ |
| **Pode criar orders** | Não |
| **Pode afetar attribution** | Não (escreve em LEGADO) |
| **Risco** | Caller anônimo pode injetar `tracking_events` em qualquer tenant_id válido. Impacto baixo por ser tabela LEGADO. Mas viola princípio canônico. |
| **Validações existentes** | Nenhum smoke dedicado |
| **Lacuna** | Desvio do princípio `tenant_id nunca vem do cliente` |
| **Evidência** | `app/api/pixel/route.ts` linhas 101, 121 |

#### Sale Interno (`/api/sale`)

| Campo | Valor |
|---|---|
| **Rota** | `app/api/sale/route.ts` |
| **Tipo** | Autenticado (Bearer JWT) |
| **Método HTTP** | POST |
| **Auth** | `requireTenantContext` |
| **Usa service role** | Sim |
| **Tenant resolution** | Do JWT — `users_profile` → `tenants.owner_id` → `tenant_members` |
| **Tabelas lidas** | `tracking_links`, `tracking_sessions`, `orders` |
| **Tabelas escritas** | `tracking_events`, `orders` |
| **Pode criar orders** | Sim — para o tenant autenticado |
| **Pode criar attribution** | Indiretamente (via `run_attribution_pipeline`) |
| **Aceita tenant_id do cliente** | Não |
| **Risco cross-tenant** | Nenhum |
| **Validações existentes** | Tracking spine smoke cobre orders |
| **Evidência** | `app/api/sale/route.ts`, `lib/orders/writeCanonicalOrder.ts` |

#### Webhook Sale Universal (`/api/webhooks/sale`)

| Campo | Valor |
|---|---|
| **Rota** | `app/api/webhooks/sale/route.ts` |
| **Tipo** | Protegido por token/HMAC — sem sessão de usuário |
| **Método HTTP** | POST |
| **Auth — Legacy/Custom** | Bearer `tenants.webhook_secret` (token no header/URL) |
| **Auth — Shopify** | HMAC `x-shopify-hmac-sha256` + lookup `tenants` por `store_domain` |
| **Auth — Source Token** | `oa_src_<lookup>_<secret>` → HMAC PEPPER em `sales_sources.secret_hash` |
| **Secret/env** | `SALES_SOURCE_SECRET_PEPPER`, `SUPABASE_SERVICE_ROLE_KEY` |
| **Usa service role** | Sim |
| **Tenant resolution** | Shopify: por `store_domain` (header); Legacy: por `webhook_secret`; Source token: por `sales_sources.tenant_id`. Nenhum aceita `tenant_id` do body. |
| **Cross-tenant check** | `if (source.tenant_id !== session.tenant_id) → 403` |
| **Tabelas lidas** | `tenants`, `tracking_sessions`, `sales_sources` |
| **Tabelas escritas** | `tracking_events`, `orders`, `integration_logs` |
| **Pode criar attribution** | Indiretamente (via `enqueueDecisionJob`) |
| **Pode afetar radar** | Sim |
| **Rate limiting** | 120/min por IP |
| **Integrações** | Shopify, Hotmart, Nuvemshop, Loja Integrada, legacy/custom, source token |
| **Risco** | Se `webhook_secret` de tenant for comprometido, atacante pode injetar vendas para aquele tenant |
| **Validações existentes** | `smoke:webhook-sale` PASS=22 FAIL=0 |
| **Lacuna** | Shopify usa `tenants.webhook_secret` como chave HMAC (per-tenant, sem env global) |
| **Evidência** | `app/api/webhooks/sale/route.ts` linhas 180–260, `lib/sales-sources/verifySalesSourceToken.ts` |

#### Webhook Validate (`/api/webhooks/sale/validate`)

| Campo | Valor |
|---|---|
| **Rota** | `app/api/webhooks/sale/validate/route.ts` |
| **Auth** | `verifySalesSourceToken` |
| **Tabelas lidas** | `tracking_sessions` |
| **Tabelas escritas** | `integration_logs` apenas |
| **Pode criar orders** | Não — por design |
| **Pode afetar radar** | Não |
| **Validações existentes** | CONNECT_ADS_VALIDATE_CONNECTION: APROVADO |
| **Evidência** | `app/api/webhooks/sale/validate/route.ts` |

#### Attribution Run (`/api/attribution/run`) — C1 ENCERRADO NA FASE B

| Campo | Valor |
|---|---|
| **Rota** | `app/api/attribution/run/route.ts` |
| **Tipo** | Admin/interno |
| **Método HTTP** | POST |
| **Auth** | Bearer `ATTRIBUTION_RUN_SECRET`; Basic auth preservado |
| **Secret/env** | `ATTRIBUTION_RUN_SECRET`, `ATTRIBUTION_RUN_BASIC_AUTH`; `SUPABASE_SERVICE_ROLE_KEY` preservado apenas para uso interno/admin, não como credencial HTTP desta rota |
| **Aceita tenantId** | Sim — body `tenantId` (qualquer UUID fornecido na chamada) |
| **Tabelas escritas** | `attribution_results` (via pipeline) |
| **Pode afetar radar** | Sim |
| **Risco** | Resolvido na Fase B para o código do repo: `SUPABASE_SERVICE_ROLE_KEY` e `x-service-role-key` não são mais credenciais HTTP de `/api/attribution/run`. Callers externos fora do repo permanecem não comprováveis por grep local. |
| **Validações existentes** | Gate tracking spine cobre output de attribution |
| **Encerramento** | Commit `85ff85f2978198bf17e7c9aa347e44f9b29dc590` (`fix: remove attribution run service role fallback`); validação segura em produção `401 / 401 / 400` |
| **Evidência** | `app/api/attribution/run/route.ts` `authorizeRequest()` linhas 70–100; `POST()` lê `body.tenantId` linhas 105–124 |

#### Cron Attribution (`/api/cron/attribution`)

| Campo | Valor |
|---|---|
| **Rota** | `app/api/cron/attribution/route.ts` |
| **Tipo** | Cron / admin |
| **Método HTTP** | GET + POST |
| **Auth** | `CRON_SECRET` ou `VERCEL_CRON_SECRET` ou `CONTROL_ROOM_SECRET` (qualquer um) |
| **Fallback** | Se nenhum secret e `NODE_ENV !== "production"` → autorizado automaticamente ⚠️ |
| **Tabelas escritas** | `attribution_results` |
| **Aceita tenant_id** | Sim (query param ou body) |
| **Risco** | Em staging/preview sem secrets, qualquer GET/POST autoriza attribution em massa |
| **Evidência** | `app/api/cron/attribution/route.ts` linhas 59–64 |

#### Radar (`/api/radar`)

| Campo | Valor |
|---|---|
| **Rota** | `app/api/radar/route.ts` |
| **Tipo** | Autenticado (Bearer JWT) |
| **Método HTTP** | GET |
| **Auth** | `requireTenantContext` + sanitização explícita de `tenant_id` do request |
| **Usa service role** | Sim |
| **Sanitização** | Remove `tenant_id` de params e headers antes de processar — comprovado |
| **Tabelas lidas** | `ad_profit_radar`, `attribution_results`, `tracking_links` |
| **Tabelas escritas** | Nenhuma — read-only |
| **Aceita tenant_id do cliente** | Não — sanitizado ativamente |
| **Risco** | Nenhum identificado |
| **Evidência** | `app/api/radar/route.ts` função `sanitizeRequestForSessionTenant()` |

---

### FAMÍLIA 3 — Ads Integrations / Connect-Ads

#### Meta OAuth (`/api/connect/meta/*`)

| Campo | Valor |
|---|---|
| **Rotas** | `/api/connect/meta/auth`, `/callback`, `/disconnect`, `/accounts` |
| **Tipo** | Autenticado (sessão cookie) |
| **Auth** | `resolveUserTenantFromSession()` |
| **CSRF** | State cookie com UUID aleatório — validado no callback |
| **Secret/env** | `META_APP_ID`, `META_APP_SECRET`, `META_REDIRECT_URI` |
| **Chamada externa** | Meta Graph API (`/oauth/access_token`, `/me/adaccounts`) |
| **Tabelas escritas** | `ad_accounts` (upsert por `tenant_id, platform`) |
| **Dados armazenados** | `access_token` Meta (longa duração), contas de anúncio |
| **Pode criar orders** | Não |
| **Pode afetar tracking/attribution** | Não |
| **Risco** | `access_token` Meta armazenado em texto claro em `ad_accounts.access_token`. Escopo limitado a inventário Meta. |
| **Validações existentes** | Nenhum smoke automatizado de connect Meta |
| **Lacuna** | Token Meta em texto claro |
| **Evidência** | `app/api/connect/meta/shared.ts` (`upsertMetaAdAccount`), `app/api/connect/meta/callback/route.ts` |

#### Google OAuth (`/api/connect/google/*`)

| Campo | Valor |
|---|---|
| **Rotas** | `/api/connect/google/auth`, `/callback`, `/disconnect`, `/accounts` |
| **Tipo** | Autenticado (sessão cookie) |
| **Secret/env** | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| **Chamada externa** | Google OAuth 2.0. Google Ads API **não implementada** (sem `GOOGLE_DEVELOPER_TOKEN`) |
| **Tabelas escritas** | `ad_accounts` (upsert) |
| **Dados armazenados** | `access_token` + `refresh_token` em texto claro |
| **Risco** | `refresh_token` Google armazenado em texto claro. Sem Developer Token, acesso a Google Ads API não funciona. |
| **Validações existentes** | Nenhum smoke de connect Google |
| **Evidência** | `app/api/connect/google/shared.ts`, `.env.example` (sem `GOOGLE_DEVELOPER_TOKEN`) |

---

### FAMÍLIA 4 — Internal / Control Room / Edge Functions

#### Internal Routes (`/api/internal/*`)

| Campo | Valor |
|---|---|
| **Rotas** | 10+ rotas: `assign-decision-experiments`, `compute-global-decision-stats`, `evaluate-decisions`, `export-ad-conversions`, `generate-features`, `predict-decisions`, `rank-recommendations`, `recompute-confidence`, `reinforce-decisions`, `run-decision-engine`, `update-decision-policy`, `update-recommendation-weights`, `run-tracking-smoke` |
| **Auth** | `x-internal-secret: DECISION_EVAL_SECRET` (comparação direta de string) |
| **Secret/env** | `DECISION_EVAL_SECRET` |
| **Tenant scope** | Recebe `tenant_id` via body/query — sem validação de pertença |
| **Tabelas escritas** | Decision pipeline tables via RPCs |
| **`run-tracking-smoke`** | Executa `execFile` com script local — inputs derivados da URL, não do body |
| **Risco** | `DECISION_EVAL_SECRET` único para 10+ rotas ML. Se vazar, pipeline de decisão pode ser manipulado para qualquer tenant. |
| **Validações existentes** | Nenhum smoke dedicado a `/api/internal/` |
| **Lacuna** | Sem autenticação de tenant nas rotas internas |
| **Evidência** | Todos os `app/api/internal/*.ts` linhas 7–15 |

#### Control Room (`/api/control-room/*`)

| Campo | Valor |
|---|---|
| **Rotas** | `broken-attributions`, `integration-logs`, `smoke-tracking` |
| **Auth** | Cookie `origem_control_room` = `email.HMAC(email, CONTROL_ROOM_SECRET)` — timing-safe |
| **Secret/env** | `CONTROL_ROOM_SECRET`, `CONTROL_ROOM_ADMIN_EMAIL`, `CONTROL_ROOM_ADMIN_PASSWORD` |
| **Usa service role** | Sim |
| **`broken-attributions`** | Lê `orders`, `attribution_results`; pode rerun pipeline; pode acknowledge |
| **`integration-logs`** | Preview/prune de `integration_logs` (até 3650 dias) |
| **`smoke-tracking`** | Roda tracking spine smoke |
| **Cross-tenant** | Acessa qualquer tenant (superfície admin) |
| **Risco** | Admin com poder de rerun attribution e dados cross-tenant. HMAC sólido. Risco se `CONTROL_ROOM_SECRET` vazar. |
| **Lacuna** | Sem audit log de ações do control room (rerun, acknowledge, prune) |
| **Evidência** | `lib/control-room-auth.ts`, `app/api/control-room/*.ts` |

#### Supabase Edge Functions

| Função | Auth | Acesso cross-tenant | Escreve | Risco |
|---|---|---|---|---|
| `attribution/index.ts` | Bearer service role | Sim — qualquer `tenant_id` via body | `attribution_results` | Baixo — requer service role key |
| `cron-attribution/index.ts` | Bearer interno | Sim — itera tenants com `radarenabled=true` | `attribution_results` | Baixo |
| `refresh-v6/index.ts` | Service role sem verificação de caller | **Todos os tenants** (itera `tenants` inteira) | RPCs: `sync_growth_metrics`, `compute_conversation_score`, `compute_expected_revenue`, `compute_conversion_delay` | **CORS `*` aberto** ⚠️ |

#### Sales Sources (`/api/sales-sources/*`)

| Campo | Valor |
|---|---|
| **Rotas** | `GET/POST /api/sales-sources`, `POST /api/sales-sources/[id]/rotate-secret` |
| **Auth** | `requireTenantContext` (Bearer JWT) |
| **Tabelas lidas** | `sales_sources` (filtrado por `tenant_id`) |
| **Tabelas escritas** | `sales_sources` — cria fonte, gera/rotaciona token |
| **Token gerado** | `oa_src_<lookupKey>_<secret>` — HMAC com `SALES_SOURCE_SECRET_PEPPER` |
| **Secret preview** | Retorna primeiros/últimos 4 chars — nunca o token completo |
| **Aceita tenant_id do cliente** | Não |
| **Validações existentes** | `smoke:sales-sources-api` PASS=15 FAIL=0 |
| **Evidência** | `app/api/sales-sources/route.ts`, `lib/sales-sources/verifySalesSourceToken.ts` |

---

## Achados críticos

### C1 — `SUPABASE_SERVICE_ROLE_KEY` usado como token de auth em `/api/attribution/run` — RESOLVIDO/ENCERRADO

- **Arquivo:** `app/api/attribution/run/route.ts` — `authorizeRequest()` linhas 70–100; `POST()` lê `body.tenantId` linhas 105–124
- **Problema original:** Rota aceitava `SUPABASE_SERVICE_ROLE_KEY` como Bearer token HTTP e `x-service-role-key`, confundindo credencial de banco com credencial de API.
- **Fase B:** encerrada pelo commit `85ff85f2978198bf17e7c9aa347e44f9b29dc590` (`fix: remove attribution run service role fallback`).
- **Resultado:** `/api/attribution/run` não aceita mais Bearer `SUPABASE_SERVICE_ROLE_KEY` nem `x-service-role-key`; `ATTRIBUTION_RUN_SECRET` permanece como Bearer dedicado; Basic Auth foi preservado; `tenantId` obrigatório foi preservado; `run_attribution_pipeline` não foi alterado.
- **Validação segura em produção:** sem auth → `401`; Bearer inválido → `401`; Bearer `ATTRIBUTION_RUN_SECRET` sem `tenantId` → `400` (`401 / 401 / 400`). O `400` comprova auth dedicada aceita sem disparar pipeline por ausência de `tenantId`.
- **Ressalva:** callers externos fora do repo não são comprováveis por grep local. C3, I2, I6, RLS e demais lacunas seguem não resolvidos por esta frente.

### C2 — `/api/pixel` aceita `tenant_id` do body sem autenticação

- **Arquivo:** `app/api/pixel/route.ts` linhas 101–121
- **Problema:** Quando `tracking_id` não é fornecido, `tenant_id` do body é aceito diretamente e usado para escrever em `tracking_events`.
- **Mitigação existente:** `tracking_events` é tabela LEGADO (congelar) — não alimenta `attribution_results` nem radar. Rate limit de 300/min por IP.
- **Impacto real:** Baixo (escrita em tabela LEGADO). Mas viola o princípio `tenant_id nunca vem do cliente`.
- **Classificação:** Comprovado no repo.
- **Ação futura (prompt separado):** Remover aceitação de `tenant_id` do body quando sem `tracking_id`. Ou deprecar a rota pixel.

### C3 — `supabase/functions/refresh-v6` com CORS `*` e sem verificação de caller

- **Arquivo:** `supabase/functions/refresh-v6/index.ts` linhas 4–12 e 20–25
- **Problema:** CORS `Access-Control-Allow-Origin: "*"` + sem verificação explícita de quem chama. Itera todos os tenants com service role.
- **Mitigação:** A exigência de JWT/anon key para invocar edge functions é inferida/não comprovada localmente nesta auditoria. CORS `*` não foi provado como diretamente explorável sem token Supabase.
- **Classificação:** Inferido — verificação de invocação Supabase precisa de smoke separado.
- **Ação futura (prompt separado):** Avaliar se CORS `*` é necessário ou se deve ser restrito.

---

## Achados importantes

### I1 — `STRIPE_WEBHOOK_SECRET` ausente do `.env.example`
- `.env.example` tem `STRIPE_SECRET_KEY` mas não tem `STRIPE_WEBHOOK_SECRET`.
- A rota `app/api/billing/stripe-webhook/route.ts` falha com 500 se ausente.
- Risco em novos ambientes: webhook Stripe silenciosamente não funciona.
- **Ação futura:** Adicionar ao `.env.example` em patch documental.

### I2 — Cron authorization fallback em não-produção
- `app/api/cron/attribution/route.ts` linhas 59–64: sem secrets configurados, rota autorizada automaticamente em não-produção.
- Em staging/preview sem `CRON_SECRET`, qualquer GET/POST pode triggerar attribution em massa.

### I3 — `tenants.webhook_secret` usado para duas finalidades distintas
- Serve como: (1) chave HMAC para verificar Shopify; (2) bearer token para legacy/custom webhook.
- Semânticas diferentes na mesma coluna.

### I4 — Access tokens Meta/Google em texto claro em `ad_accounts`
- `ad_accounts.access_token` e `ad_accounts.refresh_token` em texto claro.
- Escopo limitado: apenas inventário Meta/Google, sem acesso ao spine.

### I5 — Rate limiting via Supabase RPC, não Upstash Redis
- `CLAUDE.md` descreve "Rate limiting: Upstash Redis (`lib/rate-limit.ts`, `proxy.ts`)".
- `lib/rate-limit.ts` usa Supabase RPC `check_rate_limit`. Sem referência a Upstash, sem `proxy.ts`.
- **`CLAUDE.md` está desatualizado neste ponto.**

### I6 — `DECISION_EVAL_SECRET` único para 10+ rotas internas sem scope de tenant
- Todas as rotas `/api/internal/*` usam o mesmo secret.
- Nenhuma verifica se o `tenant_id` recebido pertence a um tenant válido/ativo.

---

## Achados informativos

- **n8n/Make/Zapier/Pluga:** integram via webhook universal (`POST /api/webhooks/sale`). Sem endpoint dedicado. Referenciados em `lib/copy/journeyCopy.ts`.
- **Hotmart, Nuvemshop, Loja Integrada:** parsers puros em `lib/integrations/`. Sem chamadas externas. Normalizam payload → `NormalizedSaleEvent`.
- **Google Ads API não implementada:** sem `GOOGLE_DEVELOPER_TOKEN` no `.env.example`. `app/api/connect/google/accounts` armazena token OAuth mas não acessa Google Ads API.
- **Vercel cron não configurado:** `vercel.json` só tem `deploymentEnabled: false`. Cron triggerable manualmente.

---

## Superfícies sem evidência suficiente

| Superfície | Próximo passo se relevante |
|---|---|
| `app/api/analyze/route.ts` | Ler antes de reativar frente de análise |
| `app/api/dashboard/route.ts`, `app/api/dashboard/overview/route.ts` | Auditar se frente de dashboard serving for alterada |
| `app/api/receipt/route.ts` | Smoke `receipt-minimal` cobre parcialmente |
| `app/dashboard/actions.ts` | Pode conter Server Actions com acesso a dados — auditar antes de alterar |
| `workers/` (decision, feature, retrain) | Auditar se workers forem reativados |
| Invocação real da edge function `refresh-v6` | Confirmar quem e quando invoca |
| RLS policies em tabelas canônicas | Smoke/gate separado — `supabase/.temp/audit_public_schema.sql` existe |

---

## Próximos prompts recomendados — separados por frente

> Não abrir nenhuma frente agora. Usar quando relevante.

| Frente | Prompt sugerido |
|---|---|
| Attribution auth Fase B | Encerrada no commit `85ff85f2978198bf17e7c9aa347e44f9b29dc590`; não reabrir sem nova falha real. Callers externos fora do repo seguem como ressalva não comprovável por grep local. |
| Pixel tenant_id | "MODO BIGODE — corrigir `/api/pixel`: remover aceitação de `tenant_id` do body sem `tracking_id`. Se caller não tiver `tracking_id`, retornar 400. Patch mínimo." |
| `.env.example` | "MODO BIGODE — adicionar `STRIPE_WEBHOOK_SECRET` ao `.env.example` com comentário. Apenas documentação." |
| `refresh-v6` CORS | "MODO BIGODE — auditar CORS da edge function `refresh-v6`: avaliar se `Access-Control-Allow-Origin: *` é necessário. Read-only primeiro." |
| `CLAUDE.md` rate limit | "MODO BIGODE — corrigir menção a Upstash Redis no `CLAUDE.md`. Rate limiting usa Supabase RPC `check_rate_limit`. Patch documental." |
| RLS audit | "MODO BIGODE — auditar RLS policies em tabelas canônicas: `orders`, `attribution_results`, `tracking_sessions`, `click_events`. Read-only." |
| `dashboard/actions.ts` | "MODO BIGODE — auditar `app/dashboard/actions.ts`: mapear Server Actions, acesso a dados, autenticação." |

---

## Riscos remanescentes

| Risco | Severidade | Status |
|---|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` como auth token em `/api/attribution/run` | Encerrado | Fase B removeu fallback legado e `x-service-role-key`; validação `401 / 401 / 400`; callers externos fora do repo não comprováveis por grep local |
| `tenant_id` do body aceito em `/api/pixel` sem auth | Baixa (tabela LEGADO) | Comprovado |
| CORS `*` em `refresh-v6` edge function | Baixa se invocação exigir token; não comprovado localmente | Inferido |
| `STRIPE_WEBHOOK_SECRET` ausente do `.env.example` | Média para novos ambientes | Comprovado |
| Cron sem secret em não-produção → autorizado automaticamente | Baixa em prod, média em staging | Comprovado |
| Access tokens Meta/Google em texto claro | Baixa (escopo limitado) | Inferido |
| `DECISION_EVAL_SECRET` sem scope de tenant | Média (superfície interna) | Comprovado |
| `app/dashboard/actions.ts` não auditado | Desconhecida | Sem evidência suficiente |
| RLS policies não auditadas | Desconhecida | Sem evidência suficiente |
| `CLAUDE.md` desatualizado (Upstash Redis) | Informativo | Comprovado |

---

*Auditoria encerrada. Nenhum arquivo de produto foi alterado.*
*Referência cruzada: [[project-checkpoint-2026-05-26]]*
