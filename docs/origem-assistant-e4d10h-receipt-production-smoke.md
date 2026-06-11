# E4D-10H — Receipt Production Smoke: Fechamento da Frente

**Data:** 2026-06-11
**Decisão final:** `E4D10H_RECEIPT_PRODUCTION_SMOKE_APPROVED`

---

## Resumo Executivo

A frente E4D-10H abriu com um bloqueio de `401 Unauthorized` em `GET /api/dashboard` com Bearer token válido do Supabase Auth. O bloqueio impedia qualquer validação autenticada em produção, incluindo o smoke final de `/api/receipt`.

A causa raiz foi identificada, o ambiente de produção foi confirmado como correto, o auth gate foi aprovado, o smoke de receipt passou com 9/9 checks, e todos os artefatos temporários foram removidos.

A frente está encerrada.

---

## Escopo

Esta frente cobriu exclusivamente:

- Diagnóstico e resolução do `401 Unauthorized` em `GET /api/dashboard` com Bearer token válido
- Validação do auth gate em produção
- Execução do smoke final de `/api/receipt` em produção
- Remoção de artefatos temporários criados durante o diagnóstico

**Fora de escopo:** tracking spine, billing, tenant resolution, preview/paywall gates, migrations, RLS, contratos existentes.

---

## Causa Raiz do 401

```
https://origemads.com.br → 308 Permanent Redirect → https://www.origemads.com.br
```

Clientes HTTP conformes com RFC 9110 (PowerShell `Invoke-WebRequest`, `fetch`, `curl` sem flags) removem o header `Authorization` ao seguir redirects cross-host. O Bearer token nunca chegava ao route handler. `requireTenantContext` retornava `401` porque `getBearerToken(request)` recebia `null`.

**O problema NÃO era:**
- `SUPABASE_SERVICE_ROLE_KEY` (presente, formato JWT `eyJ`, correto)
- `NEXT_PUBLIC_SUPABASE_URL` (aponta para `kyctmzaidgfcyxszgilp.supabase.co`, correto)
- `requireTenantContext` (lógica correta)
- Supabase Auth (token válido, `admin_get_user_ok=True`)
- Tenant resolution (`require_tenant_context_ok=True`, `tenant_id_matches_expected=True`)

**O problema era exclusivamente:** uso de `https://origemads.com.br` (sem `www.`) em vez do domínio canônico `https://www.origemads.com.br`.

### Método de diagnóstico

Uma rota temporária protegida por segredo foi criada em `app/api/internal/auth-runtime-diagnostic/route.ts` para inspecionar o runtime de produção sem expor valores de ambiente. A rota reportou `request_has_authorization=False` ao ser chamada via `origemads.com.br`, confirmando que o header era stripped antes de chegar ao handler. A mesma chamada via `www.origemads.com.br` reportou `request_has_authorization=True`, isolando o redirect como causa raiz.

---

## Evidência do Auth Gate

```
localAuthOk=True
tokenPresent=True
userIdMatches=True (auth_user_id=4195be7e-01af-4c95-8d44-39df6bf45a0e)

GET https://www.origemads.com.br/api/dashboard
  Authorization: Bearer <token válido>
  → 200 OK
  dashboardAuthAccepted=True
```

Diagnóstico de runtime (via rota temporária, chamada via `www.`):

```
env_service_role_present=true
env_service_role_starts_eyJ=true
env_service_role_length_bucket=100-249
env_next_public_supabase_url_host=kyctmzaidgfcyxszgilp.supabase.co
url_host_matches_expected=true
admin_client_constructed=true
admin_get_user_ok=true
require_tenant_context_ok=true
tenant_id_matches_expected=true
```

---

## Evidência do Cleanup

### Edge Function temporária removida

```
supabase functions delete set-user-password --project-ref kyctmzaidgfcyxszgilp
→ Deleted Function set-user-password from project kyctmzaidgfcyxszgilp.

Test-Path ".\supabase\functions\set-user-password"
→ False
```

### supabase/config.toml restaurado

```
Select-String -Path ".\supabase\config.toml" -Pattern "set-user-password" -Quiet
→ False
```

### Rota diagnóstica removida em produção

```
GET https://www.origemads.com.br/api/internal/auth-runtime-diagnostic
→ 404
```

### Working tree limpo

```
git status --short
→ (sem saída)
```

---

## Evidência do R0

Verificação de resíduos executada antes do smoke de receipt:

```json
[
  {
    "decision_jobs_exists": false,
    "tracking_events_count": 0,
    "orders_count": 0
  }
]
```

`decision_jobs_exists=false` é esperado neste ambiente e não faz parte do bloqueio desta frente.

---

## Evidência do Smoke de Receipt

```
RECEIPT_MINIMAL_SMOKE_SUMMARY PASS=9 FAIL=0 SKIPPED_ENV=0 NOT_EXECUTED=0 BLOCKERS=0 WARNINGS=0
```

```
app_origin: https://www.origemads.com.br
actor_email: smoke.receipt.<epoch>-<rand>@origemads.local
bearer_obtained: true
```

| Check | Status | Evidência |
|---|---|---|
| `receipt_unauth_rejected` | PASS | 401 sem Bearer |
| `receipt_valid_trk_creates_canonical_order` | PASS | `trk:UUID` → `tracking_event` + `order` com UUID puro; `trk:` prefix não persiste no banco |
| `receipt_valid_short_ref_creates_canonical_order` | PASS | `OA-XXXXX` resolvido para UUID; `tracking_id` e `order.tracking_id` são UUID puro |
| `receipt_valid_uuid_creates_canonical_order` | PASS | UUID direto → `tracking_event` + `order` |
| `receipt_duplicate_external_order_id_idempotent` | PASS | `duplicate=true`, `events_before==events_after` |
| `receipt_invalid_tracking_id_rejected` | PASS | UUID inexistente → 404 |
| `receipt_missing_revenue_rejected` | PASS | Sem `revenue` → 400 |
| `receipt_zero_revenue_rejected` | PASS | `revenue=0` → 400 |
| `receipt_without_external_order_id_generates_unique` | PASS | Chaves únicas por chamada, sem colisão |

---

## Regra Operacional — Domínio `www`

**Regra permanente:**

> Todos os smokes autenticados e chamadas de API em produção devem usar `https://www.origemads.com.br`.
>
> `https://origemads.com.br` (sem `www.`) emite `308 Permanent Redirect` e não deve ser usado em chamadas que incluem o header `Authorization`.

Esta regra aplica-se a:
- Scripts de smoke (`APP_ORIGIN=https://www.origemads.com.br`)
- Chamadas manuais com Bearer token
- Agentes e automações que interagem com a API de produção

---

## Itens Explicitamente Preservados

Os seguintes componentes não foram alterados durante esta frente:

- `lib/api-auth.ts` — `requireTenantContext`, `getBearerToken`, `resolveTenantIdForUser`
- `lib/supabase-admin.ts` — `getSupabaseAdminClient`
- `app/api/dashboard/route.ts`
- `app/api/receipt/route.ts`
- Tracking spine (`app/r/[slug]/`, `lib/radar-serving.ts`, `app/api/radar/`)
- Billing (`lib/billingConfig.ts`, `lib/billing/`)
- Tenant resolution
- Preview/paywall/dashboard gates
- Migrations
- RLS
- Contratos de API existentes

---

## Artefatos Temporários — Estado Final

| Artefato | Criado em | Removido em | Estado |
|---|---|---|---|
| `app/api/internal/auth-runtime-diagnostic/route.ts` | Esta sessão | Esta sessão | Removido; `404` confirmado |
| `supabase/functions/set-user-password/` (local) | Sessão anterior | Esta sessão | Removido |
| Edge Function `set-user-password` (Supabase) | Sessão anterior | Esta sessão | Deletada do projeto `kyctmzaidgfcyxszgilp` |
| `AUTH_RUNTIME_DIAGNOSTIC_SECRET` (Vercel env) | Esta sessão | Esta sessão | Removida do projeto Vercel |
| `.vercel/.diag_secret_tmp` | Esta sessão | Esta sessão | Removido |

---

## Decisão Final

```
E4D10H_RECEIPT_PRODUCTION_SMOKE_APPROVED
```

---

## Próximo Passo Recomendado

Voltar ao fluxo normal de desenvolvimento com Codex, usando `https://www.origemads.com.br` em smokes autenticados de produção.
