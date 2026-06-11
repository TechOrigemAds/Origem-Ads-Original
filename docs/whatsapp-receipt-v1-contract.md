# WhatsApp Receipt V1 - Contrato Assistido

## 1. Status

Status: `W2_DOC_CONSOLIDATION_ONLY`.

Este documento consolida a V1 assistida. Ele nao altera runtime, schema, endpoints, smokes, UX, tracking spine, billing, paywall ou dashboard gates.

Base usada: W1 Discovery, `docs/origem-assistant-core-v0-receipt-discovery.md`, `docs/origem-assistant-whatsapp-receipt-candidate-contract.md`, `docs/origem-assistant-whatsapp-controlled-receipt-smoke-plan.md`, `docs/origem-assistant-whatsapp-controlled-receipt-smoke-script-contract.md`, `docs/origem-assistant-e4d10h-receipt-production-smoke.md`, `app/api/receipt/route.ts` e `package.json`.

## 2. Decisao V1

WhatsApp Receipt V1 assistido usa `/api/receipt` como caminho principal.

A V1 nao cria infraestrutura nova de WhatsApp, tracking, revenue, attribution, tabela, endpoint ou smoke. A venda feita via WhatsApp e registrada manualmente pelo usuario usando infraestrutura existente de receipt e attribution.

## 3. Fluxo oficial

1. Usuario cria Tracking Link.
2. Clique gera `tracking_id` e `short_ref`.
3. Venda acontece no WhatsApp.
4. Usuario registra manualmente a venda usando `short_ref` ou `tracking_id`.
5. `POST /api/receipt` processa.
6. `tracking_events` recebe `provider="receipt"`.
7. `orders` recebe pedido canonico.
8. Radar/downstream continua pela infraestrutura existente.

## 4. Contrato de `/api/receipt`

Endpoint principal: `POST /api/receipt`.

Autenticacao: `requireTenantContext(request)`. O tenant vem do contexto autenticado, nao do body.

Payload:

- `tracking_id`: obrigatorio. Aceita referencia resolvivel por `tracking_id`, `trk:<uuid>` ou `short_ref`.
- `revenue`: obrigatorio e maior que zero.
- `currency`: opcional, default `BRL`.
- `external_order_id`: opcional, mas recomendado para idempotencia de retry.
- `product_name`: opcional.
- `notes`: opcional.

Persistencia comprovada no codigo:

- busca `tracking_sessions` filtrando por `tenant_id` autenticado e `tracking_id` ou `short_ref`;
- insere `tracking_events` com `event_type="sale"` e `provider="receipt"`;
- chama `writeCanonicalOrder`;
- chama `enqueue_decision_job`.

## 5. IDs aceitos

`/api/receipt` aceita:

- UUID de `tracking_id`;
- `trk:<uuid>`, normalizado para UUID puro;
- `OA-XXXXX`, normalizado como `short_ref` e resolvido em `tracking_sessions`.

O banco deve persistir o `tracking_id` canonico, nao o `short_ref` como `tracking_id`.

## 6. Idempotencia

Quando `external_order_id` e informado, ele controla a chave de idempotencia do receipt.

Comportamento comprovado:

- duplicate em `tracking_events` por `23505` retorna `ok: true`, `duplicate: true`;
- `writeCanonicalOrder` trata `23505` como sucesso idempotente;
- sem `external_order_id`, `/api/receipt` gera chave unica por chamada.

Para WhatsApp Receipt V1 assistido, o registro manual deve preferir `external_order_id` estavel quando houver replay ou repeticao operacional controlada.

## 7. Dominio correto para smoke autenticado

Smokes autenticados em producao devem usar:

`https://www.origemads.com.br`

Nao usar `https://origemads.com.br` sem `www` para chamadas com `Authorization`, porque o redirect `308` pode remover o header de auth antes de chegar ao route handler.

## 8. Caminhos relacionados, mas nao principais

`/api/sale` nao e caminho principal da V1. Ele e rota autenticada de venda interna, exige `ad_id`, escreve `orders` e tambem `sales`, e executa attribution inline.

`/api/webhooks/sale` nao e caminho principal da V1. Ele e caminho de ingestao externa por provider/webhook, usa admin client, token/HMAC/source e modelo de autoridade diferente.

`/api/webhooks/sale/validate` nao e caminho principal da V1. Ele e validate-only e nao cria `tracking_events` nem `orders`.

`sales_sources` e `verifySalesSourceToken` continuam relacionados a fontes externas e validacao de token, mas nao substituem `/api/receipt` na V1 assistida.

## 9. Smokes existentes

Smokes existentes relacionados:

- `npm run smoke:receipt-minimal`
- `npm run smoke:receipt-radar-e2e`
- `npm run smoke:origem-assistant-core`
- `npm run smoke:origem-assistant-attribution-radar`
- `npm run smoke:tracking-spine`
- `npm run gate:tracking-attribution-canonical`

Smoke de producao documentado: `RECEIPT_MINIMAL_SMOKE_SUMMARY PASS=9 FAIL=0 SKIPPED_ENV=0 NOT_EXECUTED=0 BLOCKERS=0 WARNINGS=0`.

## 10. Lacunas remanescentes

Fora de escopo da V1 assistida:

- WhatsApp API;
- Meta Cloud API;
- leitura automatica de conversa;
- parser de conversa;
- OCR;
- IA interpretando chat;
- webhook Meta;
- tracking paralelo;
- revenue paralelo;
- attribution paralelo;
- nova tabela;
- novo endpoint;
- novo smoke.

Lacunas nao fechadas por este documento:

- automacao WhatsApp real;
- confirmacao automatica de venda por conversa;
- parser/OCR/IA;
- write controlado a partir de webhook Meta;
- novo smoke dedicado de WhatsApp Receipt.

## 11. Proximas fases

Proxima fase conservadora: manter V1 como fluxo assistido/manual sobre `/api/receipt`, sem nova infraestrutura.

Qualquer fase futura que promova automacao WhatsApp deve ter prompt proprio, contrato proprio, guard cross-tenant, idempotencia deterministica, rollback, ambiente permitido e smoke dedicado aprovado antes de tocar runtime.
