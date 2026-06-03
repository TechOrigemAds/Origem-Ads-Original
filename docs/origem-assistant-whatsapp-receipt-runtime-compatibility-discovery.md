# Discovery - Compatibilidade Runtime /api/receipt + Tenant Teste + Cleanup - Origem Assistant E4D-0

## 1. Estado

E4D-0 e discovery documental.
E4D-0 nao executa smoke.

Explicitamente:

* sem `/api/receipt`;
* sem `/api/sale`;
* sem `/api/webhooks/sale`;
* sem order;
* sem `tracking_events`;
* sem Core v0 runtime;
* sem `conversation_events`;
* sem tracking/radar/billing/paywall/dashboard;
* sem chamada Meta real;
* sem mensagem real.

## 2. Base E4A/E4B/E4C

* WhatsApp sozinho nao confirma venda;
* write futuro exige kill switch server-side off por padrao;
* write futuro exige `external_order_id` estavel;
* write futuro exige cross-tenant guard;
* E4D-0 nao libera write.

## 3. Mapa runtime de `/api/receipt`

* `/api/receipt` obtem tenant via `requireTenantContext(request)`;
* a rota exige bearer token valido e resolve `tenantId` por membership/profile/owner lookup server-side;
* campos aceitos no body: `tracking_id`, `revenue`, `currency`, `external_order_id`, `product_name`, `notes`;
* a rota normaliza `tracking_id` para `shortRef` ou UUID e consulta `tracking_sessions` filtrando por `tenant_id`;
* a rota grava em `tracking_events` com `provider="receipt"` e `event_type="sale"`;
* a rota chama `writeCanonicalOrder`;
* a rota chama `enqueue_decision_job`;
* uma chamada futura bem-sucedida criaria dados reais em `tracking_events`, `orders` e `decision_jobs` via RPC;
* sem `external_order_id`, a rota gera `receipt:{trackingId}:{uuid}` por chamada.

## 4. Compatibilidade WhatsApp mapping x `/api/receipt`

* tenant do WhatsApp mapping vem server-side;
* `/api/receipt` exige contexto autenticado;
* bridge futuro nao pode usar tenant publico;
* bridge futuro nao pode bypassar auth/context sem contrato runtime;
* as opcoes abaixo sao apenas opcoes de desenho futuro, nao decisao implementada.

| Opcao futura | Status | Risco | Observacao |
| ------------ | ------ | ----- | ---------- |
| chamar `/api/receipt` como usuario autenticado de teste | candidato para smoke | medio | exige ambiente seguro, tenant isolado e sessao autenticada controlada |
| extrair helper interno compartilhado do receipt | candidato futuro | medio | exige contrato proprio para separar auth, writes e side effects |
| criar endpoint interno protegido | candidato futuro | alto | exige contrato proprio de auth, tenant e observabilidade |
| usar service role diretamente | bloqueado como atalho | alto | viola o escopo deste discovery sem contrato runtime proprio |
| impersonation | bloqueado | alto | proibido pelo contrato atual |
| bypass de `requireTenantContext` | bloqueado | alto | proibido pelo contrato atual |

## 5. Ambiente e tenant de teste

Para um smoke futuro seguro precisariam existir:

* ambiente local ou preview seguro;
* tenant de teste explicito;
* usuario/autenticacao de teste, porque `/api/receipt` exige auth;
* tracking link/session de teste;
* mapping WhatsApp de teste ou mock explicito;
* chave idempotente estavel;
* kill switch off por padrao e on apenas em escopo controlado futuro.

Estado atual encontrado no repo:

* ha scripts de smoke que criam usuario e tenant temporarios para receipt;
* ha `docs/test-tenants.md`, mas ele e voltado a preview e nao prova tenant pronto para receipt WhatsApp;
* nao encontrei tenant fixture canonico especifico para esta frente;
* nao encontrei mapping WhatsApp de teste pronto e contratado para smoke de `/api/receipt`;
* nao encontrei kill switch implementado para liberar write WhatsApp controlado.

## 6. Dados minimos para futuro smoke

| Dado | Fonte | Obrigatorio? | Como validar antes do smoke |
| ---- | ----- | -----------: | --------------------------- |
| tenant de teste | tenant isolado server-side | sim | provar que nao e tenant real de producao e que esta vinculado ao usuario smoke |
| usuario/sessao autenticada de teste | auth + bearer valido | sim | provar login e `requireTenantContext` resolvendo o tenant esperado |
| `trackingId` ou `shortRef` | `tracking_sessions` | sim | provar sessao recente no tenant de teste |
| `tracking_sessions.tenant_id` | `tracking_sessions` | sim | provar match com tenant do mapping WhatsApp |
| `phone_number_id` | mapping WhatsApp | sim | provar lookup em `whatsapp_phone_number_mappings` |
| `business_account_id` | mapping WhatsApp / payload tecnico | condicional | validar quando o mapping exigir |
| `external_order_id` estavel | regra E4B | sim | provar determinismo e repetibilidade para replay |
| amount | payload do receipt | sim | provar valor positivo e coerente com o caso |
| currency | payload do receipt | nao, mas recomendado | validar default ou valor explicito |
| payload de receipt | contrato de `/api/receipt` | sim | conferir `tracking_id`, `revenue` e campos opcionais |
| kill switch | controle server-side futuro | sim | provar que bloqueia por default e so abre no escopo do smoke |

## 7. Cleanup / rollback

Tabelas e efeitos que um futuro smoke pode afetar:

* `tracking_events`;
* `orders`;
* `decision_jobs` via `enqueue_decision_job`;
* possivelmente leituras/refresh de attribution e radar em smokes mais amplos posteriores.

Identificacao futura dos registros:

* por `external_order_id` estavel;
* por `unique_external_id` em `tracking_events`;
* por `orders.order_id`;
* por `tenant_id` do smoke;
* por `tracking_id` do smoke;
* por prefixo dedicado de smoke no `external_order_id`.

Leitura conservadora:

* delete manual sem contrato e perigoso em tabelas canonicas;
* nao encontrei script de cleanup dedicado e contratado para receipt WhatsApp;
* ha deletes em scripts nao relacionados, mas nao um cleanup seguro e especifico para esta frente;
* cleanup manual isolado pode ser aceitavel apenas depois de contrato proprio, com filtros auditaveis por tenant e `external_order_id`;
* como esse contrato ainda nao existe, cleanup/rollback permanece blocker.

## 8. Provas necessarias em E4D real

Um futuro E4D real precisara provar, no minimo:

* happy path em tenant teste;
* replay com mesma `external_order_id` nao duplica order;
* mismatch tenant bloqueia antes de `/api/receipt`;
* missing kill switch bloqueia;
* missing stable key bloqueia;
* cleanup/rollback documentado;
* nenhuma producao afetada.

## 9. Blockers encontrados

* `E4_BLOCKED_RECEIPT_CONTEXT_COMPATIBILITY_UNCLEAR`
* `E4_BLOCKED_TEST_TENANT_NOT_DEFINED`
* `E4_BLOCKED_TEST_AUTH_SESSION_NOT_DEFINED`
* `E4_BLOCKED_CLEANUP_NOT_DEFINED`
* `E4_BLOCKED_ROLLBACK_NOT_DEFINED`
* `E4_BLOCKED_KILL_SWITCH_NOT_IMPLEMENTED`
* `E4_BLOCKED_REPLAY_SMOKE_NOT_IMPLEMENTED`
* `E4_BLOCKED_CROSS_TENANT_MISMATCH_TEST_NOT_DEFINED`
* `E4_BLOCKED_RECEIPT_SMOKE_CREATES_REAL_ORDER`

## 10. Decisao E4D-0

`E4D0_DISCOVERY_APPROVED_WITH_BLOCKERS`

## 11. Proxima etapa unica

`E4D-0B - discovery adicional de tenant/auth/cleanup`

Essa etapa futura deve mapear, sem executar:

* como obter sessao autenticada de teste compativel com `requireTenantContext`;
* qual tenant de teste sera canonico para esta frente;
* como criar ou provar mapping WhatsApp de teste sem tocar producao;
* como identificar e limpar `tracking_events`, `orders` e efeitos da fila com filtros auditaveis;
* como desenhar match/mismatch de tenant sem atingir producao.
