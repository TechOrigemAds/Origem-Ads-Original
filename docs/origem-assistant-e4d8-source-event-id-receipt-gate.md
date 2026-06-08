# Registro - E4D-8G Gate Final - source_event_id no /api/receipt

## 1. Estado

E4D-8G e gate documental e registro tecnico. Esta etapa nao implementa runtime, nao altera migrations e nao executa validacao com side effect.

Este registro foi produzido:

- sem smoke real;
- sem endpoint real;
- sem `/api/receipt`;
- sem `/api/sale`;
- sem `/api/webhooks/sale`;
- sem SQL;
- sem Supabase remoto;
- sem `db push`;
- sem `migration repair`;
- sem migration nova;
- sem alteracao de runtime nesta etapa;
- sem criar `orders`;
- sem criar `tracking_events`;
- sem acionar worker;
- sem alterar `.env.local`.

## 2. Base Aplicada

As quatro migrations antes pendentes foram aplicadas em producao/provavel producao `Origem Ads MVP` (`kyct...gilp`), conforme evidencia operacional registrada fora deste documento:

- `20260524120000_billing_access_security_hardening.sql`;
- `20260525034500_cleanup_tenant_capabilities_legacy_policies.sql`;
- `20260602155606_create_whatsapp_phone_number_mappings.sql`;
- `20260605182004_decision_jobs_source_event_id.sql`.

Post-checks manuais informados para a base aplicada:

- `supabase migration list` mostra as quatro migrations com `Remote` preenchido;
- `public.whatsapp_phone_number_mappings` existe;
- `internal.decision_jobs.source_event_id` existe;
- `source_event_id` e `text` e nullable;
- `idx_decision_jobs_tenant_source_event_id` existe;
- `idx_decision_jobs_active_tenant_source_event` existe;
- `public.enqueue_decision_job` existe com argumentos `p_tenant_id uuid, p_source_event_id text DEFAULT NULL::text`;
- policies principais confirmadas: `subscriptions_select_tenant`, `tenant_capabilities_select_tenant` e `whatsapp_phone_number_mappings_service_role_all`.

Ressalvas do apply:

- backup foi logico/manual;
- `schema.sql` e `data.sql` foram gerados fora do repo;
- `roles.sql` falhou/ficou zerado;
- nao havia backup gerenciado Supabase no Free Plan;
- restauracao, se necessaria, permanece manual e exige contrato proprio.

## 3. Base Runtime

Codigo runtime ja alterado e pushado no commit:

`b2bf984 feat(origem-assistant): correlate receipt decision jobs`

Arquivo alterado naquele commit:

- `app/api/receipt/route.ts`

Contrato runtime registrado:

- `/api/receipt` calcula `uniqueExternalId` como antes;
- quando `externalOrderIdRaw` existe, `decisionJobSourceEventId` recebe `uniqueExternalId`;
- quando `externalOrderIdRaw` nao existe, `decisionJobSourceEventId` fica `null`;
- `enqueue_decision_job` recebe `p_tenant_id` e `p_source_event_id`;
- o fallback legado `receipt:{trackingId}:{uuid}` nao vira `source_event_id`.

Trecho contratual do comportamento:

```ts
const decisionJobSourceEventId = externalOrderIdRaw ? uniqueExternalId : null;

await supabase.rpc("enqueue_decision_job", {
  p_tenant_id: tenantId,
  p_source_event_id: decisionJobSourceEventId,
});
```

Origem de `p_source_event_id`:

- `uniqueExternalId`, somente quando ele deriva de `external_order_id` informado;
- nunca o fallback com UUID;
- nunca timestamp de processamento;
- nunca `short_ref` isolado;
- nunca `messages[].from`;
- nunca tenant publico.

## 4. Garantias

Este gate registra as seguintes garantias do contrato E4D-8:

- sem UUID novo como `source_event_id`;
- sem timestamp como `source_event_id`;
- sem `short_ref` sozinho como `source_event_id`;
- sem `messages[].from` como autoridade de correlacao;
- sem `tenant_id` vindo do cliente;
- sem alteracao de `writeCanonicalOrder`;
- sem alteracao de tracking spine;
- sem alteracao de tenant resolution;
- sem alteracao de billing/paywall;
- sem alteracao de dashboard/radar;
- sem alteracao de worker/downstream;
- sem alteracao do payload publico de resposta de `/api/receipt`.

`source_event_id` e chave de auditoria/checker/cleanup da fila de decision jobs. Ele nao e fonte canonica de revenue, attribution ou radar.

## 5. Limitacoes

Continuam verdadeiras as seguintes limitacoes:

- ainda sem smoke real;
- ainda sem chamada real a `/api/receipt` nesta frente;
- ainda sem prova runtime real de uma chamada de receipt gravando `decision_jobs.source_event_id`;
- `source_event_id` so existe quando ha `external_order_id`;
- o fallback legado `receipt:{trackingId}:{uuid}` nao e correlacionavel por `source_event_id`;
- backup do apply foi logico/manual, nao gerenciado Supabase;
- `roles.sql` nao foi gerado com sucesso;
- worker/downstream continua fora do escopo desta etapa;
- cleanup operacional continua bloqueado ate contrato/checker executavel proprio.

## 6. Decisao

`E4D8G_SOURCE_EVENT_ID_RECEIPT_GATE_APPROVED_NO_SMOKE`

Racional: o schema/RPC de `decision_jobs.source_event_id` foi aplicado, a rota `/api/receipt` foi integrada para passar `p_source_event_id` apenas quando existe `external_order_id` deterministico, e este gate nao executou endpoint, SQL, smoke real ou novo write.

## 7. Proxima Etapa Unica

`E4D-9 - preflight do primeiro smoke controlado /api/receipt, ainda sem executar`

E4D-9 deve permanecer preflight antes de qualquer chamada real. Ainda deve definir:

- fixture final;
- pre-checks de `orders`, `tracking_events` e `decision_jobs`;
- post-checks;
- politica de worker/downstream;
- criterio de rollback/remediation;
- confirmacao de ambiente;
- confirmacao de cleanup/checker executavel;
- prova de que nenhum smoke real sera iniciado sem autorizacao propria.
