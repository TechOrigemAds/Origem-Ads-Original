# Discovery - Tenant/Auth/Cleanup para Futuro Smoke /api/receipt - Origem Assistant E4D-0B

## 1. Estado

E4D-0B e discovery documental.
E4D-0B nao executa smoke.

Explicitamente:

* sem `/api/receipt`;
* sem `/api/sale`;
* sem `/api/webhooks/sale`;
* sem order;
* sem `tracking_events`;
* sem `decision_jobs`;
* sem Core v0 runtime;
* sem `conversation_events`;
* sem tracking/radar/billing/paywall/dashboard;
* sem chamada Meta real;
* sem mensagem real.

## 2. Base E4D-0

* `/api/receipt` exige `requireTenantContext`;
* chamada bem-sucedida a `/api/receipt` cria `tracking_events`;
* chamada bem-sucedida a `/api/receipt` chama `writeCanonicalOrder`;
* chamada bem-sucedida a `/api/receipt` pode criar order;
* chamada bem-sucedida a `/api/receipt` enfileira decisao;
* E4D-0B nao libera write.

## 3. Mapa de tenant de teste

| Tipo de tenant | Evidencia no repo | Serve para futuro smoke WhatsApp? | Risco | Observacao |
| -------------- | ----------------- | --------------------------------: | ----- | ---------- |
| tenant canonico de teste | nao encontrado | Nao provado | alto | nao existe fixture contratada para esta frente |
| tenant temporario por script | `scripts/run-receipt-minimal-smoke.ts`, `scripts/run-origem-assistant-receipt-e2e-smoke.ts` criam tenant proprio | Candidato | medio | reproduzivel, mas cria dados reais e ainda nao e contrato da frente |
| tenant preview | `docs/test-tenants.md` | Nao provado | medio | documento e da frente de preview e nao prova seguranca para receipt WhatsApp |
| tenant local | inferido pelos smokes locais e pelo uso de `.env.local` | Candidato | medio | depende do ambiente local e nao define isolamento por si so |
| tenant real/producao | runtime real | Nao | critico | proibido para smoke desta frente |

Leitura conservadora:

* nao encontrei tenant canonico de teste ja reservado para WhatsApp -> `/api/receipt`;
* existe padrao reproduzivel de tenant temporario criado por script;
* isso ainda nao substitui um contrato de tenant de teste seguro para a frente.

## 4. Mapa de auth/sessao

| Fonte de auth | Evidencia | Pode chamar `/api/receipt` em smoke futuro? | Risco |
| ------------- | --------- | ------------------------------------------: | ----- |
| bearer de usuario autenticado de teste | `lib/api-auth.ts` + `scripts/run-receipt-minimal-smoke.ts` + `scripts/run-origem-assistant-receipt-e2e-smoke.ts` | Sim, como candidato | medio |
| sessao criada por `signInWithPassword` apos `auth.admin.createUser` | smokes de receipt | Sim, como candidato | medio |
| preview fixture sem vinculo automatico em auth | `docs/test-tenants.md` | Nao provado | medio |
| service role direto | repo usa para admin/setup, nao para `/api/receipt` publico | Nao | critico |
| bypass de `requireTenantContext` | nao encontrado | Nao | critico |

Leitura conservadora:

* `/api/receipt` continua exigindo `Authorization: Bearer ...` e `requireTenantContext(request)`;
* existe caminho reproduzivel de auth de teste, mas ele ainda depende de criar usuario real de smoke e sessao real;
* nao encontrei auth de teste canonica ja contratada para esta frente.

## 5. Mapa de tracking session/link de teste

* `app/r/[slug]/route.ts` cria `tracking_sessions` e tenta `click_events` a partir de `tracking_links`;
* `scripts/run-receipt-minimal-smoke.ts` cria `tracking_link` de teste e depois chama `/r/[slug]` para obter `tracking_id` real;
* `scripts/run-origem-assistant-receipt-e2e-smoke.ts` cria `tracking_link` WhatsApp, chama `/r/[slug]`, extrai `shortRef` do redirect `wa.me` e localiza `tracking_sessions`;
* `trackingId` de teste e `shortRef` de teste sao, portanto, reproduziveis no repo;
* esse caminho ja cria dados reais em `tracking_links`, `tracking_sessions` e possivelmente `click_events`.

Blocker associado:

* ainda nao existe fixture contratada de `tracking_session`/`tracking_link` de teste pronta para esta frente.

## 6. Mapa de mapping WhatsApp de teste

* `lib/origem-assistant/resolveWhatsappTenant.ts` prova o lookup real server-side em `whatsapp_phone_number_mappings` + `sales_sources`;
* `app/api/webhooks/whatsapp/route.ts` usa esse resolver, mas o fluxo atual e `no_writes_no_receipt_no_core`;
* nao encontrei mapping real de teste ja contratado em docs ou scripts para smoke de receipt WhatsApp;
* encontrei mocks e payloads sinteticos em testes secos/orientados a discovery, nao prova de mapping real pronto para smoke com write;
* portanto, para smoke futuro:
  * mapping real em banco seria necessario para um caminho end-to-end real;
  * mock explicito pode ser aceitavel apenas em teste local sem write.

## 7. Mapa de cleanup/rollback

| Artefato criado | Onde fica | Como identificar | Cleanup seguro existe? | Observacao |
| --------------- | --------- | ---------------- | ---------------------: | ---------- |
| `tracking_events` | `public.tracking_events` | `unique_external_id`, `tenant_id`, `tracking_id`, prefixo de smoke | Nao provado | `/api/receipt` grava direto |
| `orders` | `public.orders` | `order_id`, `tenant_id`, `tracking_id`, prefixo de smoke | Nao provado | `writeCanonicalOrder` grava direto |
| `decision_jobs` | fila/RPC de decisao | `tenant_id`, janela temporal, correlacao com smoke | Nao provado | `enqueue_decision_job` cria efeito adicional |
| `tracking_sessions` | `public.tracking_sessions` | `tenant_id`, `tracking_id`, `short_ref` | Nao provado | podem ser criadas antes do POST em `/api/receipt` |
| `tracking_links` | `public.tracking_links` | `tenant_id`, `slug`, prefixo de smoke | Nao provado | criadas pelos smokes existentes |
| `whatsapp_phone_number_mappings` | `public.whatsapp_phone_number_mappings` | `phone_number_id`, `business_account_id`, `tenant_id` | Nao provado | so relevante se smoke futuro precisar mapping real |

Leitura conservadora:

* nao encontrei cleanup script dedicado para esta frente;
* nao encontrei rollback script dedicado para esta frente;
* cleanup manual so seria aceitavel em etapa futura com filtros auditaveis, no minimo por `external_order_id`/`unique_external_id`, `tenant_id`, `tracking_id` e prefixo de smoke;
* delete em tabelas canonicas sem contrato proprio continua perigoso.

## 8. Requisitos minimos antes de E4D real

* tenant de teste definido;
* usuario/sessao de teste definido;
* tracking session/link de teste definido;
* mapping WhatsApp de teste ou mock explicitamente permitido;
* `external_order_id` estavel com prefixo de smoke;
* kill switch implementado e off por padrao;
* cleanup/rollback contratado;
* prova de replay;
* prova de mismatch;
* ambiente nao producao;
* prompt proprio de execucao aprovado.

## 9. Blockers encontrados

* `E4_BLOCKED_TEST_TENANT_NOT_DEFINED`
* `E4_BLOCKED_TEST_AUTH_SESSION_NOT_DEFINED`
* `E4_BLOCKED_TEST_TRACKING_SESSION_NOT_DEFINED`
* `E4_BLOCKED_WHATSAPP_TEST_MAPPING_NOT_DEFINED`
* `E4_BLOCKED_CLEANUP_NOT_DEFINED`
* `E4_BLOCKED_ROLLBACK_NOT_DEFINED`
* `E4_BLOCKED_KILL_SWITCH_NOT_IMPLEMENTED`
* `E4_BLOCKED_REPLAY_SMOKE_NOT_IMPLEMENTED`
* `E4_BLOCKED_CROSS_TENANT_MISMATCH_TEST_NOT_DEFINED`
* `E4_BLOCKED_RECEIPT_SMOKE_CREATES_REAL_ORDER`

## 10. Decisao E4D-0B

`E4D0B_DISCOVERY_APPROVED_WITH_BLOCKERS`

## 11. Proxima etapa unica

`E4D-0C - contrato de cleanup/rollback`

Justificativa conservadora:

* tenant/auth/tracking ja tem um caminho provavel e reproduzivel nos smokes existentes;
* o blocker menos resolvido no repo continua sendo cleanup/rollback auditavel para dados canonicos criados por um futuro smoke.
