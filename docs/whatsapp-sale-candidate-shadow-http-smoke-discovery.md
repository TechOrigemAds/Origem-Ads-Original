# WhatsApp Sale Candidate Shadow HTTP Smoke Discovery

## Status e fase

Status: W2B-2L Discovery / Plano de Smoke HTTP.

Classificacao: SENSIVEL.

Esta fase e somente documental. Nao cria smoke executavel, fixture, helper, endpoint, log, storage, migration, nem altera webhook, testes ou `package.json`.

## Escopo

CONFIRMADO POR CODIGO: foram lidos o webhook WhatsApp, helpers de tenant/persistencia/gate/receipt/candidate, smokes existentes, `package.json` e docs W2B-2J/W2B-2F.

CONFIRMADO POR CODIGO: leitura adicional foi feita em `scripts/test-whatsapp-webhook-post-dry-run.ts`, `scripts/test-whatsapp-webhook-post-signature-dry-run.ts` e `scripts/test-whatsapp-receipt-write-gate.ts`, porque a busca em `package.json scripts` revelou padroes existentes de `NextRequest`/route handler para `/api/webhooks/whatsapp`, embora esses scripts nao sejam aliases atuais de `package.json`.

## Fontes lidas

| Fonte | Funcoes/simbolos | Motivo |
|---|---|---|
| `app/api/webhooks/whatsapp/route.ts` | `GET`, `POST`, `isValidSignature`, `hasTenantKey`, `isValidStructure`, `resolveWhatsappTenant`, final `NextResponse` | Mapear contrato HTTP, HMAC, env, response e side effects |
| `lib/origem-assistant/resolveWhatsappTenant.ts` | `resolveWhatsappTenant` | Mapear dependencia de tenant mapping em Supabase |
| `lib/origem-assistant/persistWhatsappInboundEvent.ts` | `persistWhatsappInboundEvent`, `WHATSAPP_INBOUND_WRITE_ENABLED` | Mapear persistencia inbound e flag |
| `lib/origem-assistant/whatsappReceiptWriteGate.ts` | `evaluateWhatsappReceiptWriteGate`, `ORIGEM_ASSISTANT_WHATSAPP_RECEIPT_WRITES_ENABLED` | Mapear gate de receipt |
| `lib/origem-assistant/buildWhatsappReceiptCandidate.ts` | `buildWhatsappReceiptCandidate` | Mapear candidate de receipt antes do gate |
| `lib/origem-assistant/buildWhatsappReceiptPayload.ts` | `buildWhatsappReceiptPayload` | Mapear receipt payload dentro do gate |
| `lib/origem-assistant/buildWhatsappSaleCandidateDryRunInput.ts` | `buildWhatsappSaleCandidateDryRunInput` | Mapear input do shadow |
| `lib/origem-assistant/buildWhatsappSaleCandidateDryRun.ts` | `buildWhatsappSaleCandidateDryRun` | Mapear contrato no-write |
| `lib/origem-assistant/buildWhatsappSaleCandidateDecision.ts` | `buildWhatsappSaleCandidateDecision` | Confirmar helper interno do dry-run, nao importado pela rota |
| `lib/origem-assistant/parseMerchantReply.ts` | `parseMerchantReply` | Mapear parser pre-gate |
| `scripts/test-whatsapp-sale-candidate-dry-run.ts` | checks de shadow | Confirmar smokes atuais |
| `scripts/test-whatsapp-sale-candidate-decision.ts` | boundary guard | Confirmar no-write helper |
| `package.json` | scripts `smoke:whatsapp-*` | Confirmar aliases atuais |
| `scripts/test-whatsapp-webhook-post-dry-run.ts` | `NextRequest`, `GET`, `POST` | Padrao existente de route handler, leitura adicional |
| `scripts/test-whatsapp-webhook-post-signature-dry-run.ts` | HMAC local, `POST` | Padrao de request assinado, leitura adicional |
| `scripts/test-whatsapp-receipt-write-gate.ts` | `NextRequest`, fetch mock, gate env | Padrao de mock de Supabase/route, leitura adicional |

## Estado atual apos W2B-2K

CONFIRMADO POR CODIGO: a rota WhatsApp calcula shadow em memoria antes de `evaluateWhatsappReceiptWriteGate()` e antes de `if (receiptWriteGate.enabled)`.

CONFIRMADO POR CODIGO: `shadowDryRunResult` e descartado com `void`.

CONFIRMADO POR CODIGO: `persistResult: { isDuplicate: true }` so entra no shadow quando `inboundMessages.length === 1 && persistResult.status === "duplicate"`.

CONFIRMADO POR CODIGO: a rota nao expoe `dry_run`, `saleCandidate`, `parserSignal`, `acceptedForWrite`, flags `touched*`, flags `canWrite*`, `canEnterRadar`, `canAutoReceipt`, `isDuplicate` ou `persistResult` na response.

## Contrato atual do webhook HTTP

CONFIRMADO POR CODIGO: `GET(request: NextRequest)` valida `WHATSAPP_VERIFY_TOKEN`, `hub.mode`, `hub.challenge` e `hub.verify_token`.

Responses GET:

- sem `WHATSAPP_VERIFY_TOKEN`: `503 { error: "whatsapp_verify_token_not_configured" }`;
- `hub.mode` diferente de `subscribe`: `400 { error: "invalid_webhook_mode" }`;
- sem challenge: `400 { error: "missing_challenge" }`;
- token invalido: `403 { error: "invalid_verify_token" }`;
- valido: `200` com body texto do challenge e `content-type: text/plain; charset=utf-8`.

CONFIRMADO POR CODIGO: `POST(request?: NextRequest)` retorna `405 { error: "whatsapp_inbound_not_implemented" }` quando chamado sem request.

CONFIRMADO POR CODIGO: antes de processamento de mensagem, `POST` valida secret configurado, content-type, tamanho, assinatura, JSON, tenant spoof, estrutura do payload, phone number e env Supabase.

Ordem atual de validacoes POST:

1. `WHATSAPP_APP_SECRET` configurado;
2. `content-type` contem `application/json`;
3. body <= `512 * 1024` bytes;
4. header `x-hub-signature-256` presente;
5. assinatura HMAC valida;
6. JSON parseavel;
7. payload sem chaves `tenant_id`, `tenantid`, `x-tenant-id`;
8. estrutura WhatsApp valida;
9. `metadata.phone_number_id` presente;
10. `NEXT_PUBLIC_SUPABASE_URL` ou `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` presentes;
11. `resolveWhatsappTenant(...)`.

## Dependencias de request/HMAC/env

CONFIRMADO POR CODIGO: header de assinatura e `x-hub-signature-256`.

CONFIRMADO POR CODIGO: algoritmo e `sha256=` + `createHmac("sha256", secret).update(rawBody, "utf8").digest("hex")`, comparado com `timingSafeEqual`.

CONFIRMADO POR CODIGO: secret de assinatura vem de `process.env.WHATSAPP_APP_SECRET`.

CONFIRMADO POR CODIGO: secret ausente retorna `503 { error: "whatsapp_app_secret_not_configured" }`; assinatura ausente retorna `401 { error: "missing_signature" }`; assinatura invalida retorna `401 { error: "invalid_signature" }`.

Env vars para smoke HTTP local/isolado:

- `WHATSAPP_VERIFY_TOKEN`, apenas para GET verify;
- `WHATSAPP_APP_SECRET`, para POST assinado;
- `NEXT_PUBLIC_SUPABASE_URL` ou `SUPABASE_URL`, para cenarios que chegam em Supabase;
- `SUPABASE_SERVICE_ROLE_KEY`, para cenarios que chegam em Supabase;
- `WHATSAPP_INBOUND_WRITE_ENABLED`, se o smoke quiser controlar persistencia inbound;
- `ORIGEM_ASSISTANT_WHATSAPP_RECEIPT_WRITES_ENABLED`, se o smoke quiser controlar receipt write gate.

CONFIRMADO POR CODIGO: o webhook pode ser chamado diretamente por import de `GET`/`POST` com `NextRequest`; scripts existentes fazem isso em `scripts/test-whatsapp-webhook-post-dry-run.ts`, `scripts/test-whatsapp-webhook-post-signature-dry-run.ts`, `scripts/test-whatsapp-receipt-write-gate.ts`, `scripts/test-whatsapp-inbound-real-dry-run.ts`, `scripts/test-whatsapp-inbound-receipt-candidate-dry-run.ts` e outros.

Riscos: route handler importado usa `process.env`, `globalThis.fetch` via Supabase client e `NextRequest`; o smoke deve restaurar env/fetch e nao usar secrets reais.

## Dependencias de Supabase/tenant/persistencia

CONFIRMADO POR CODIGO: a rota cria Supabase com `createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false }, global: { fetch: globalThis.fetch } })`.

CONFIRMADO POR CODIGO: `resolveWhatsappTenant(...)` le `whatsapp_phone_number_mappings` por `phone_number_id`, valida status ativo, valida `business_account_id` quando configurado, le `sales_sources`, valida provider `whatsapp_assistant` e consistencia de tenant.

CONFIRMADO POR CODIGO: `persistWhatsappInboundEvent(...)` pode escrever em `whatsapp_inbound_events` quando `WHATSAPP_INBOUND_WRITE_ENABLED === "true"`.

CONFIRMADO POR CODIGO: se `WHATSAPP_INBOUND_WRITE_ENABLED` nao e `"true"`, `persistWhatsappInboundEvent(...)` retorna skipped com reason `whatsapp_inbound_write_disabled`.

INFERENCIA: smoke sem Supabase real e viavel para early failures que retornam antes da criacao de client. Para sucesso 200 com tenant resolvido, precisa de mock/stub de Supabase ou Supabase local/controlado.

CONFIRMADO POR CODIGO: existe padrao de mock de `globalThis.fetch` em scripts de WhatsApp, inclusive `scripts/test-whatsapp-receipt-write-gate.ts`.

## Response atual e campos proibidos

CONFIRMADO POR CODIGO: response de sucesso POST atual contem:

- sempre: `ok`, `provider`, `tenantResolved`, `tenantIdMasked`, `phoneNumberIdMasked`, `receiptCandidate`, `receiptWriteGateCode`, `saleConfirmed`, `entryCount`, `messageCount`, `statusCount`;
- condicional: `receiptCandidateCode`;
- condicional quando `receiptWriteAttempted`: `receiptWriteAttempted`, `receiptWriteOk`, `receiptWriteDuplicate`, `receiptWriteCode`;
- condicional quando nao houve venda/attempt: `warning: "no_writes_no_receipt_no_core"`.

CONFIRMADO POR CODIGO: shadow nao aparece na response.

CONFIRMADO POR CODIGO: shadow nao aparece em logs; logs existentes sao de `inbound_event_persist_not_applied`, `receipt_core_failed` e `receipt_core_unexpected_error`, sem candidate/shadow payload.

Campos proibidos para futuro smoke em response:

- `shadow`;
- `candidate`;
- `saleCandidate`;
- `dry_run`;
- `parserSignal`;
- `acceptedForWrite`;
- `touchedPersistence`;
- `touchedOrder`;
- `touchedAttribution`;
- `touchedRadar`;
- `touchedReceiptCore`;
- `canWriteOrder`;
- `canWriteAttribution`;
- `canEnterRadar`;
- `canAutoReceipt`;
- `isDuplicate`;
- `persistResult`;
- `duplicateSignal`;
- payload bruto;
- telefone completo;
- conversa integral;
- token;
- secret;
- HMAC;
- header sensivel.

## Matriz de cenarios HTTP

| Cenario | Precisa HMAC valido? | Precisa Supabase? | Precisa tenant mapping? | Toca persist inbound? | Depende receipt gate? | Response esperado | Risco | Recomendado primeiro smoke? | Observacao |
|---|---:|---:|---:|---:|---:|---|---|---:|---|
| GET verify valido | Nao | Nao | Nao | Nao | Nao | `200` challenge text | Baixo | Sim | Usa `WHATSAPP_VERIFY_TOKEN` fake |
| GET verify token invalido | Nao | Nao | Nao | Nao | Nao | `403 invalid_verify_token` | Baixo | Sim | Sem writes |
| POST missing signature | Nao | Nao | Nao | Nao | Nao | `401 missing_signature` | Baixo | Sim | Requer `WHATSAPP_APP_SECRET` fake |
| POST invalid signature | Nao, assinatura invalida | Nao | Nao | Nao | Nao | `401 invalid_signature` | Baixo | Sim | Sem Supabase |
| POST invalid JSON | Sim | Nao | Nao | Nao | Nao | `400 invalid_json` | Baixo | Sim | HMAC sobre texto invalido |
| POST tenant key spoof | Sim | Nao | Nao | Nao | Nao | `400 tenant_key_not_allowed` | Baixo | Sim | Prova tenant spoof guard |
| POST invalid payload structure | Sim | Nao | Nao | Nao | Nao | `400 invalid_payload_structure` | Baixo | Sim | Sem Supabase |
| POST missing phone number | Sim | Nao | Nao | Nao | Nao | `400 whatsapp_mapping_phone_number_missing` | Baixo | Sim | Sem Supabase |
| POST phone mapping missing | Sim | Sim/mock | Sim/mock missing | Nao | Nao | mapping error via `getMappingErrorStatus` | Medio | Nao primeiro | Exige Supabase mock/local |
| POST single-message inserted, gate off | Sim | Sim/mock | Sim | Sim se flag true, skipped se flag off | Sim | `200`, no shadow fields | Medio | Nao primeiro | Para no-write, manter inbound write disabled ou mock |
| POST single-message duplicate, gate off | Sim | Sim/mock | Sim | Sim/mock duplicate | Sim | `200`, no shadow fields | Medio | Nao primeiro | Precisa mockar duplicate `23505` ou result equivalente |
| POST multi-message, gate off | Sim | Sim/mock | Sim | Sim/skipped | Sim | `200`, no shadow fields | Medio | Nao primeiro | Prova sem `persistResult` multi-message |
| POST single-message, gate on | Sim | Sim/mock | Sim | Sim/skipped | Sim | `200`, receipt gate enabled, sem order se payload nao elegivel | Medio-alto | Nao primeiro | Pode aproximar receipt core se sale valid |
| POST duplicate, gate on | Sim | Sim/mock | Sim | Sim/mock duplicate | Sim | `200`, sem shadow fields | Medio-alto | Nao primeiro | Evitar write core real |
| POST persist skipped because inbound write disabled | Sim | Sim/mock | Sim | Nao escreve | Sim | `200`, warning atual se sem receipt | Medio | Possivel fase posterior | Bom para no-write controlado |
| POST persist error | Sim | Sim/mock | Sim | Tentativa mockada | Sim | fluxo continua com warning log interno | Medio | Nao primeiro | Nao depender de logs nesta fase |

## Analise de opcoes futuras

### Opcao A — Continuar so com source-contract smokes

CONFIRMADO POR CODIGO: os smokes atuais ja cobrem ausencia de shadow fields na rota e contrato no-write. Seguranca alta, mas nao prova behavior HTTP real nem response unchanged por chamada.

Decisao: possivel, mas nao fecha a lacuna.

### Opcao B — Criar smoke HTTP so para early failures

CONFIRMADO POR CODIGO: missing signature, invalid signature, invalid JSON, tenant spoof, invalid payload e missing phone number retornam antes de Supabase. Isso e baixo risco e prova parte do contrato HTTP sem banco.

Limitacao: nao exercita shadow, porque shadow so roda depois de tenant mapping e persistencia inbound.

Decisao: segura, valor limitado.

### Opcao C — Criar smoke HTTP com HMAC valido e Supabase mockado

CONFIRMADO POR CODIGO: a rota usa `createClient(..., global: { fetch: globalThis.fetch })`; scripts existentes ja mockam `globalThis.fetch` para route checks. Isso permite um smoke local sem Supabase real se o mock cobrir `whatsapp_phone_number_mappings`, `sales_sources` e `whatsapp_inbound_events`.

Risco: mock fragil se tentar cobrir muita coisa. Precisa restaurar env/fetch e validar ausencia de writes reais.

Decisao: preferida para W2B-2M, com escopo estreito.

### Opcao D — Criar smoke HTTP com Supabase real/local

INFERENCIA: viavel tecnicamente, mas mais arriscado: exige dados/mapping/fixtures, controle de idempotencia e risco de flakiness. Nao e apropriado como primeiro smoke do shadow.

Decisao: descartar para W2B-2M.

### Opcao E — Criar harness minimo de request mock sem tocar rota

CONFIRMADO POR CODIGO: padrao existe com `new NextRequest(...)` e import de `POST`. Exige script novo e possivelmente alias em `package.json`.

Decisao: usar como base da recomendacao, combinado com HMAC fake e mock local de Supabase.

### Opcao F — Criar teste comparativo de response body permitido

INFERENCIA: comparar snapshot inteiro e fragil. Melhor validar campos permitidos, valores centrais (`status`, `ok`, `provider`, counts/gate) e lista negativa de campos proibidos.

Decisao: recomendada.

## Recomendacao unica para W2B-2M

Recomendacao: **Criar smoke HTTP com request mock e Supabase mockado**, usando HMAC local fake, sem Supabase real, sem producao e sem secrets reais.

Nome sugerido: W2B-2M — WhatsApp Shadow HTTP Smoke No-Write.

Objetivo: criar um script dedicado que importe `POST`/`GET`, monte `NextRequest`, use `WHATSAPP_APP_SECRET` fake, HMAC local, mock de `globalThis.fetch` para Supabase, e prove que response HTTP nao expoe shadow/candidate/dry-run e nao muda gate/receipt flow.

Arquivos candidatos:

- `scripts/test-whatsapp-sale-candidate-shadow-http-smoke.ts` ou nome equivalente;
- `package.json` para alias `smoke:whatsapp-sale-candidate-shadow-http`.

Por que e segura:

- nao altera webhook;
- nao altera helpers;
- nao usa producao;
- nao usa secret real;
- nao cria fixture persistida;
- pode manter `WHATSAPP_INBOUND_WRITE_ENABLED` ausente/false ou mockar inserts sem banco real;
- valida campos permitidos e proibidos da response;
- valida early failures sem Supabase e pelo menos um sucesso gate-off com Supabase mockado.

Bloqueadores:

- qualquer necessidade de Supabase real;
- qualquer uso de `https://www.origemads.com.br`;
- qualquer bearer/secret real;
- qualquer write real;
- qualquer snapshot integral fragil como unica prova.

## Contrato de response unchanged

O futuro smoke deve validar por campos permitidos e lista negativa, nao por snapshot integral.

Campos permitidos para sucesso gate-off:

- `ok`;
- `provider`;
- `tenantResolved`;
- `tenantIdMasked`;
- `phoneNumberIdMasked`;
- `receiptCandidate`;
- `receiptCandidateCode`, quando existir;
- `receiptWriteGateCode`;
- `saleConfirmed`;
- `entryCount`;
- `messageCount`;
- `statusCount`;
- `warning`, quando aplicavel;
- `receiptWriteAttempted`, `receiptWriteOk`, `receiptWriteDuplicate`, `receiptWriteCode`, somente quando o branch atual realmente tentar write.

Campos proibidos: `shadow`, `candidate`, `saleCandidate`, `dry_run`, `parserSignal`, `acceptedForWrite`, `touchedPersistence`, `touchedOrder`, `touchedAttribution`, `touchedRadar`, `touchedReceiptCore`, `canWriteOrder`, `canWriteAttribution`, `canEnterRadar`, `canAutoReceipt`, `isDuplicate`, `persistResult`, `duplicateSignal`, payload bruto, telefone completo, conversa integral, token, secret, HMAC e headers sensiveis.

## Contrato de nao producao

BLOQUEADOR: smoke futuro nao pode testar contra producao.

Regras:

- nao usar `https://www.origemads.com.br`;
- nao usar bearer real;
- nao usar webhook secret real;
- nao usar tenant real de cliente;
- nao depender de dados reais;
- rodar localmente ou em ambiente controlado;
- usar secrets fake dentro do processo de teste;
- restaurar `process.env` e `globalThis.fetch`.

## Contrato de side effects

| Etapa | Arquivo/funcao | Precisa env? | Precisa HMAC? | Precisa Supabase? | Le banco? | Escreve banco? | Pode alterar response? | Pode criar receipt? | Pode criar order? | Pode afetar attribution? | Pode afetar Radar? | Observacao |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| GET verify | `route.ts/GET` | Sim | Nao | Nao | Nao | Nao | Sim | Nao | Nao | Nao | Nao | Usa `WHATSAPP_VERIFY_TOKEN` |
| POST validation | `route.ts/POST` | Sim | Parcial | Nao inicialmente | Nao | Nao | Sim | Nao | Nao | Nao | Nao | Content-type, size, JSON |
| Signature validation | `isValidSignature` | Sim | Sim | Nao | Nao | Nao | Sim | Nao | Nao | Nao | Nao | HMAC SHA-256 |
| Tenant spoof guard | `hasTenantKey` | Nao | Sim para alcancar | Nao | Nao | Nao | Sim | Nao | Nao | Nao | Nao | Bloqueia tenant publico |
| Payload structure validation | `isValidStructure` | Nao | Sim | Nao | Nao | Nao | Sim | Nao | Nao | Nao | Nao | Antes de phone mapping |
| Phone number extraction | `getPhoneNumberId` | Nao | Sim | Nao | Nao | Nao | Sim | Nao | Nao | Nao | Nao | Missing retorna 400 |
| Tenant resolution | `resolveWhatsappTenant` | Sim | Sim | Sim | Sim | Nao | Sim | Nao | Nao | Nao | Nao | Mapping e sales source |
| Inbound persist | `persistWhatsappInboundEvent` | Sim | Sim | Sim | Nao direto | Sim se flag true | Nao diretamente | Nao | Nao | Nao | Nao | Write inbound existente |
| Parser | `parseMerchantReply` | Nao | Sim | Nao | Nao | Nao | Nao | Nao | Nao | Nao | Nao | Puro pelos trechos lidos |
| Sale candidate shadow | `buildWhatsappSaleCandidateDryRunInput`/`buildWhatsappSaleCandidateDryRun` | Nao | Sim | Nao | Nao | Nao | Nao | Nao | Nao | Nao | Nao | Resultado descartado |
| Receipt write gate | `evaluateWhatsappReceiptWriteGate` | Sim | Sim | Nao | Nao | Nao | Pode mudar campos gate | Nao | Nao | Nao | Nao | Env gate |
| Receipt payload | `buildWhatsappReceiptPayload` | Nao | Sim | Nao | Nao | Nao | Pode levar a attempt | Prepara | Nao direto | Nao | Nao | Dentro do gate |
| Receipt core | `writeReceiptCore` | Sim | Sim | Sim | Possivel | Sim | Pode mudar receipt fields | Sim | Sim | Sim | Sim | Gate on apenas |
| Final response | `NextResponse.json` | Nao | Sim | Depende cenario | Nao | Nao | Sim | Nao | Nao | Nao | Nao | Deve nao expor shadow |

## Plano de validacao futura

Para W2B-2M:

- `git status --short`;
- `git diff --name-only`;
- `git diff --stat`;
- `git diff --check`;
- `npm run smoke:whatsapp-sale-candidate-decision`;
- `npm run smoke:whatsapp-sale-candidate-dry-run`;
- novo smoke HTTP dedicado;
- `npm run lint`;
- `npm run build`;
- busca por producao/secret real;
- busca por writes reais;
- busca por campos proibidos na response;
- busca por alteracao em webhook/helpers.

Cenarios minimos sugeridos:

1. GET verify valido;
2. GET verify token invalido;
3. POST missing signature;
4. POST invalid signature;
5. POST invalid JSON;
6. POST tenant spoof;
7. POST invalid payload;
8. POST missing phone number;
9. POST success gate-off com Supabase mockado e inbound write disabled;
10. POST single-message duplicate com Supabase mockado, sem campo `isDuplicate` na response;
11. POST multi-message com Supabase mockado, sem campo shadow na response.

## Criterios de aprovacao futura

- no maximo 2 arquivos;
- preferencialmente novo script + `package.json`;
- sem alterar webhook;
- sem alterar helpers;
- sem banco real;
- sem migration;
- sem env real obrigatorio;
- sem producao;
- sem secrets reais;
- sem logs novos;
- sem write real em Supabase;
- sem order;
- sem attribution;
- sem Radar;
- response validada por campos permitidos/proibidos;
- Windows PowerShell compatível;
- smokes atuais PASS;
- novo smoke PASS;
- lint/build PASS.

## Criterios de reprovacao futura

- usar producao;
- usar webhook secret real;
- usar tenant real de cliente;
- executar write real em banco;
- criar fixture persistida;
- alterar webhook/helpers;
- alterar response;
- depender de snapshot integral como unica prova;
- expor shadow/candidate/dry-run na response;
- tocar order, attribution, Radar ou AUTO_RECEIPT;
- falhar smokes, lint, build ou diff check.

## Riscos remanescentes

INFERENCIA: mock de Supabase pode ficar fragil se tentar simular toda a cadeia. O primeiro smoke deve cobrir apenas endpoints/tabelas que a rota toca para tenant mapping e inbound persist.

NÃO ENCONTRADO: alias atual em `package.json` para smoke HTTP dedicado do shadow. Existem scripts de webhook WhatsApp no repo, mas nao o alias pedido para este contrato.

BLOQUEADOR: smoke com Supabase real/local deve ser fase posterior, se necessario.

## W2B-2M pode comecar?

SIM.

Menor escopo seguro: novo script HTTP local com `NextRequest`, HMAC fake, env fake, mock de `globalThis.fetch` para Supabase, validando early failures e sucesso gate-off sem writes reais; adicionar alias em `package.json`.

Bloqueadores:

- producao;
- secret real;
- tenant real;
- write real;
- storage/candidate persistence;
- alterar webhook para facilitar teste.
