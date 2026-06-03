# Discovery - Core v0 / Receipt / Sale Writers - Origem Assistant E3B

## 1. Estado

Este documento e discovery.
E3B nao implementa nada.

Declaracoes explicitas desta etapa:

- nao chama `/api/receipt`;
- nao chama `/api/sale`;
- nao chama `/api/webhooks/sale`;
- nao cria order;
- nao chama Core v0 em runtime;
- nao persiste `conversation_events`;
- nao altera tracking/radar/billing/paywall/dashboard;
- nao chama Meta;
- nao testa mensagem real.

## 2. Resumo executivo

- Caminho recomendado para a ponte futura: `parseMerchantReply -> buildAssistantSummary -> buildReceiptPayloadCandidate -> /api/receipt`.
- Ambiguidade encontrada: o repo tem outros writers de venda (`/api/sale` e `/api/webhooks/sale`) que tambem escrevem `orders`, mas nao aparecem como caminho canonico do Origem Assistant/Core v0.
- Blockers antes de implementacao: guard cross-tenant WhatsApp -> tracking/receipt ainda nao esta contratado no runtime da ponte; payload candidate do assistant ainda nao equivale sozinho a receipt real; confirmacao de venda por texto livre continua insuficiente.
- Proxima etapa segura: contrato especifico de payload + cross-tenant guard para a ponte, sem implementar writer novo.

## 3. Mapa do Core v0 / Origem Assistant

- `lib/origem-assistant/parseMerchantReply.ts`
  - parser puro de texto do comerciante;
  - classifica `sale`, `appointment`, `no_sale` ou erro/ambiguidade.
- `lib/origem-assistant/buildAssistantSummary.ts`
  - le `tracking_sessions` recentes do tenant autenticado;
  - produz sumario estruturado com `shortRef`, `trackingId`, `adId` e contexto.
- `lib/origem-assistant/buildReceiptPayloadCandidate.ts`
  - transforma reply + summary em candidate conservador;
  - nao autentica tenant e nao grava nada.
- `app/api/receipt/route.ts`
  - rota de venda identificada no repo para o Core v0 do Origem Assistant;
  - cria `tracking_events`, chama `writeCanonicalOrder` e enfileira decisao.
- Scripts/smokes relevantes encontrados:
  - `scripts/test-origem-assistant-parser.ts`
  - `scripts/run-origem-assistant-summary-dry-run.ts`
  - `scripts/run-origem-assistant-receipt-payload-simulator.ts`
  - `scripts/run-origem-assistant-receipt-payload-real-dry-run.ts`
  - `scripts/run-origem-assistant-receipt-e2e-smoke.ts`
  - `scripts/run-origem-assistant-attribution-radar-e2e-smoke.ts`

## 4. Mapa de `/api/receipt`

- Metodo: `POST`.
- Auth/tenant handling:
  - usa `requireTenantContext(request)`;
  - tenant vem do contexto autenticado, nao do body;
  - busca `tracking_sessions` filtrando por `tenant_id` e por `tracking_id` ou `short_ref`.
- Payload minimo identificado no codigo:
  - `tracking_id` obrigatorio;
  - `revenue` obrigatorio e `> 0`;
  - `currency` opcional, default `BRL`;
  - `external_order_id` opcional;
  - `product_name` e `notes` opcionais.
- Validacoes:
  - JSON invalido -> `400`;
  - `tracking_id` ausente -> `400`;
  - `revenue <= 0` ou ausente -> `400`;
  - referencia nao encontrada/expirada no tenant -> `404`.
- Writes confirmados:
  - insere `tracking_events` com `provider="receipt"` e `event_type="sale"`;
  - chama `lib/orders/writeCanonicalOrder.ts`;
  - chama RPC `enqueue_decision_job`.
- Idempotencia:
  - rota usa `unique_external_id` no `tracking_events`;
  - duplicate `23505` retorna `ok: true`, `duplicate: true`;
  - sem `external_order_id`, a propria rota gera chave unica por chamada;
  - isso prova idempotencia de retry quando a chave externa e estavel, mas nao resolve sozinho o replay/confirmacao semantica do WhatsApp.
- Erros observados no codigo:
  - `Body JSON invalido.`
  - `tracking_id e obrigatorio.`
  - `revenue e obrigatorio e deve ser maior que zero.`
  - `Referencia de venda nao encontrada ou expirada.`
  - `Falha ao registrar receipt.`

## 5. Mapa de `/api/sale`

- Objetivo atual:
  - rota autenticada de venda interna;
  - nao aparece no contrato do Origem Assistant como caminho Core v0.
- Tenant handling:
  - usa `requireTenantContext`;
  - tenant vem do contexto autenticado.
- Payload observado:
  - exige `tracking_id`, `ad_id`, `revenue`;
  - aceita varios campos de negocio adicionais.
- Writes confirmados:
  - chama `writeCanonicalOrder`;
  - insere tambem em tabela legada `sales`;
  - executa `run_attribution_pipeline(...)` diretamente.
- Riscos para ponte WhatsApp:
  - mistura `orders` com `sales`;
  - exige `ad_id`, que nao faz parte do candidate minimo do assistant;
  - amplia side effects alem do receipt canonico do Core v0;
  - pode reintroduzir writer paralelo/ambiguidade no caminho da ponte.
- Conclusao:
  - nao indicado como caminho canonico para a ponte WhatsApp.

## 6. Mapa de `/api/webhooks/sale` e `/validate`

- `/api/webhooks/sale`
  - objetivo atual: ingestao de vendas externas por provider/webhook;
  - usa admin/service role, nao `requireTenantContext`;
  - para fluxo custom/legacy valida `x-origem-source-token` com `verifySalesSourceToken`;
  - resolve tenant por fonte configurada e cruza com `tracking_sessions`;
  - escreve `tracking_events`;
  - chama `writeCanonicalOrder`;
  - enfileira decisao.
- Riscos para ponte WhatsApp:
  - contrato de autenticacao e de trust model e de sales source/webhook externo, nao do Core v0 do assistant;
  - E2 WhatsApp real foi desenhado com mapping por `phone_number_id`, nao com `source token` como contrato final;
  - usar esse caminho na ponte mudaria o modelo de autoridade sem prova adicional.
- `/api/webhooks/sale/validate`
  - objetivo atual: validate-only para payload/token;
  - verifica `provider=custom`, source token, payload minimo e match de tenant com `tracking_sessions`;
  - nao escreve `tracking_events`, nao cria `orders`, nao enfileira atribuicao;
  - e util como padrao de validacao/smoke, nao como writer da ponte.

## 7. Matriz comparativa dos caminhos

| Caminho | Cria order? | Tenant guard | Idempotencia | Tracking/attribution | Recomendacao para WhatsApp |
| ------- | ----------: | ------------ | ------------ | -------------------- | -------------------------- |
| `/api/receipt` | Sim, via `writeCanonicalOrder` | Forte no tenant autenticado + lookup em `tracking_sessions`; cross-tenant WhatsApp ainda pendente | Presente por `unique_external_id` + tolerancia no helper de order | `tracking_events` + enqueue; caminho do Core v0 | Recomendado |
| `/api/sale` | Sim, via `writeCanonicalOrder` | Tenant autenticado | Duplicidade tratada, mas rota e mais ampla | escreve `orders`, `sales` e roda attribution inline | Bloqueado |
| `/api/webhooks/sale` | Sim, via `writeCanonicalOrder` | Forte por token/HMAC/source + check de sessao | Presente no fluxo custom/webhook | escreve `tracking_events`, `orders` e enqueue | Precisa discovery adicional |
| `/api/webhooks/sale/validate` | Nao | Forte por source token + check de sessao | Nao aplicavel como writer | validate-only, sem writes | Bloqueado |

## 8. Payload minimo identificado

Payload minimo claro em `app/api/receipt/route.ts`:

```txt
{
  tracking_id: string,
  revenue: number > 0,
  currency?: string = "BRL",
  external_order_id?: string,
  product_name?: string,
  notes?: string
}
```

Observacao critica:

- `buildReceiptPayloadCandidate` costuma produzir `tracking_id = shortRef`, nao UUID de tracking;
- isso e aceito por `/api/receipt` porque a rota normaliza via `tracking_sessions`;
- ainda assim, a ponte futura precisa contrato proprio para provar quando um candidate WhatsApp pode virar receipt real sem depender de texto livre como venda confirmada.

## 9. Idempotencia e duplicidade

- Prova no codigo:
  - `/api/receipt` usa `external_order_id` quando fornecido e trata duplicate em `tracking_events`;
  - `lib/orders/writeCanonicalOrder.ts` tolera `23505` como duplicidade idempotente;
  - `/api/webhooks/sale` exige chave de idempotencia no fluxo custom.
- Chaves observadas:
  - `/api/receipt`: `external_order_id` ou fallback unico gerado pela rota;
  - `/api/webhooks/sale`: `external_order_id|unique_external_id|external_id`;
  - `writeCanonicalOrder`: `order_id = uniqueExternalId || trackingOrderKey`, `external_order_id = trk:{trackingId}`.
- Limite da prova para a ponte WhatsApp:
  - a idempotencia do writer esta razoavelmente clara;
  - o que ainda nao esta contratado e a chave canonica de replay para reentrega Meta + confirmacao semantica de venda.

## 10. Cross-tenant guard

- Estado atual comprovado:
  - E2 WhatsApp resolve tenant server-side por `phone_number_id` em `resolveWhatsappTenant`;
  - `/api/receipt` valida tenant do tracking por sessao autenticada;
  - `/api/webhooks/sale` custom ja bloqueia mismatch entre source tenant e session tenant.
- Lacuna para a ponte futura:
  - ainda nao existe camada contratada que compare explicitamente:
    - tenant resolvido do mapping WhatsApp;
    - tenant do tracking/short ref que alimentaria o receipt.
- Conclusao:
  - mismatch deve continuar bloqueado;
  - implementacao da ponte sem esse guard continua bloqueada.

## 11. Smokes existentes reutilizaveis

- `npm run smoke:origem-assistant-parser`
  - prova parser puro;
  - nao prova writes.
- `npm run smoke:origem-assistant-summary`
  - prova sumario/dry-run;
  - nao prova receipt/order.
- `npm run smoke:origem-assistant-payload`
  - prova candidate builder;
  - nao prova auth nem writes.
- `npm run smoke:origem-assistant-payload-real`
  - prova candidate com dados reais;
  - nao prova order real.
- `npm run smoke:origem-assistant-core`
  - foi desenhado para provar candidate -> `/api/receipt` -> `tracking_events` -> `orders`;
  - nao prova ponte WhatsApp real.
- `npm run smoke:origem-assistant-attribution-radar`
  - foi desenhado para provar `/api/receipt` -> `orders` -> `attribution_results` -> radar;
  - nao prova inbound WhatsApp real.
- `npm run smoke:webhook-sale`
  - prova caminho webhook sale externo;
  - nao prova que esse writer deve virar canonico para o assistant.
- `npm run smoke:webhook-sale-validate`
  - prova validate-only;
  - nao prova writes nem receipt.
- `npm run smoke:tracking-spine`
  - prova cadeia canonicamente mais ampla;
  - nao prova contrato especifico da ponte WhatsApp.
- `npm run gate:tracking-attribution-canonical`
  - prova cadeia orders -> attribution -> radar;
  - nao substitui discovery do payload da ponte.

## 12. Decisao E3B

`E3B_DISCOVERY_APPROVED_WITH_BLOCKERS`

Justificativa conservadora:

- o repo aponta `/api/receipt` com clareza suficiente como caminho do Core v0/Origem Assistant;
- `/api/sale` e `/api/webhooks/sale` sao writers reais, mas nao sao o caminho canonico do assistant;
- ainda faltam contrato de cross-tenant guard da ponte e contrato de confirmacao/idempotencia especificos para inbound WhatsApp.

## 13. Proxima sequencia segura

`E3C - contrato de payload WhatsApp -> receipt candidate`

Escopo esperado da proxima etapa:

- definir quando texto/payload WhatsApp pode gerar `would_call_receipt`;
- travar cross-tenant guard mapping WhatsApp x tracking/short_ref;
- definir chave de replay/idempotencia da ponte sem implementar writer novo.
