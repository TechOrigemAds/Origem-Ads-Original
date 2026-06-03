# Contrato - Script de Smoke Controlado WhatsApp -> /api/receipt - Origem Assistant E4D-3

## 1. Estado

E4D-3 e contrato documental. E4D-3 nao cria script e nao executa smoke.

Explicitamente:

- sem `/api/receipt`;
- sem `/api/sale`;
- sem `/api/webhooks/sale`;
- sem order;
- sem `tracking_events`;
- sem Core v0 runtime;
- sem `conversation_events`;
- sem cleanup;
- sem smoke com order;
- sem Meta real;
- sem Supabase;
- sem producao limitada.

## 2. Nome sugerido do futuro script

Nome contratual sugerido, sem criar arquivo nesta etapa:

`scripts/run-whatsapp-receipt-controlled-smoke.ts`

Esse nome so pode virar arquivo em etapa propria. E4D-3 nao autoriza criacao de script, alteracao de `package.json`, chamada a endpoint ou execucao de smoke.

## 3. Modos obrigatorios do futuro script

1. `plan-only`
   - default obrigatorio;
   - nao chama endpoint;
   - nao cria dados;
   - valida parametros e imprime plano sanitizado;
   - pode calcular `external_order_id`;
   - pode apontar quais checks seriam necessarios.

2. `dry-run-local`
   - ainda sem `/api/receipt`;
   - pode usar mocks/fakes locais;
   - nao chama Supabase real;
   - nao cria order;
   - nao cria `tracking_events`;
   - serve para validar guards e bloqueios.

3. `execute-controlled`
   - bloqueado ate etapa futura especifica;
   - pode chamar `/api/receipt` somente quando houver prompt proprio;
   - exige ambiente nao producao;
   - exige kill switch ON;
   - exige cleanup/rollback aprovado;
   - exige tenant/auth/mapping/tracking reais de teste;
   - nao pode ser default.

E4D-3 nao autoriza `execute-controlled`.

## 4. Default obrigatorio

- default do script futuro deve ser `plan-only`;
- se nenhum modo for informado, usar `plan-only`;
- `execute-controlled` deve exigir flag explicita;
- `execute-controlled` deve exigir confirmacao dupla ou parametro explicito;
- `execute-controlled` deve falhar fechado.

## 5. Parametros obrigatorios futuros

Parametros minimos para `plan-only`:

- `mode`;
- `environment`;
- `tenantId`;
- `phoneNumberId`;
- `businessAccountId` ou `none`;
- `salesSourceId`;
- `mappingId`;
- `trackingId` ou `shortRef`;
- `messageId` ou `providerEventId`;
- `amount`;
- `currency`;
- `externalOrderIdPrefix`;
- `expectedProvider`;
- `expectedKillSwitchState`.

Parametros adicionais para `execute-controlled` futuro:

- `baseUrl` nao producao;
- bearer de usuario de teste, nunca colado em docs;
- `cleanupPlanId` ou confirmacao de cleanup aprovado;
- `rollbackPlanId` ou confirmacao de rollback aprovado;
- `expectedTenantIdFromTracking`;
- `expectedTenantIdFromMapping`;
- `expectedTenantIdFromReceiptContext`;
- `allowWriteExplicitly=true`;
- `confirmNonProduction=true`.

## 6. Parametros proibidos

O script futuro nao pode aceitar como autoridade:

- `tenant_id` publico sem validacao;
- `messages[].from`;
- `display_phone_number`;
- texto livre;
- OCR/IA;
- nome do contato;
- numero do cliente final;
- header publico para kill switch;
- query param para kill switch;
- body/payload Meta para kill switch;
- env de producao como default;
- `external_order_id` enviado pronto sem validacao de prefixo e forma.

## 7. Ambiente e travas contra producao

- producao e proibida;
- `baseUrl` de producao e bloqueada;
- `NODE_ENV=production` nao pode executar write;
- dominio real de producao deve bloquear `execute-controlled`;
- `execute-controlled` so pode existir em local/preview/homolog explicitamente permitido;
- script futuro deve imprimir ambiente detectado;
- se ambiente for ambiguo, bloquear;
- se tenant parecer real de cliente, bloquear.

## 8. Kill switch

- `plan-only` nao exige ligar kill switch;
- `dry-run-local` nao exige ligar kill switch;
- `execute-controlled` exige `ORIGEM_ASSISTANT_WHATSAPP_RECEIPT_WRITES_ENABLED="true"` no ambiente seguro;
- mesmo com ON, outros guards precisam passar;
- se ON estiver ausente, `execute-controlled` bloqueia;
- se OFF, `execute-controlled` bloqueia;
- ON sozinho nao libera write.

## 9. Tenant/auth/mapping/tracking

O script futuro deve validar antes de qualquer write:

- tenant de teste explicito;
- auth/sessao de teste;
- mapping WhatsApp de teste;
- `sales_source` com provider `whatsapp_assistant` e status `active`;
- `tracking_sessions.tenant_id`;
- `trackingId` ou `shortRef` pertencente ao tenant esperado;
- mapping tenant igual ao tracking tenant;
- receipt auth context igual ao tenant esperado;
- qualquer mismatch bloqueia antes de `/api/receipt`.

## 10. external_order_id deterministico

Formato obrigatorio baseado em E4B:

`origem_smoke_whatsapp_receipt_whatsapp:{phone_number_id}:{business_account_id_or_none}:{message_id_or_provider_event_id}:{tracking_id_or_short_ref}`

Regras:

- deterministico;
- estavel entre retries;
- sem UUID novo por chamada;
- sem timestamp;
- sem texto livre;
- sem `messages[].from`;
- sem `tenant_id` publico;
- deve ser calculado e exibido em `plan-only`;
- `execute-controlled` deve recusar formato invalido.

## 11. Replay/idempotencia

O futuro script deve suportar plano de replay:

- tentativa 1;
- tentativa 2 com mesma chave;
- expected result: no maximo uma order;
- mesma chave + amount divergente deve bloquear antes de write;
- mesma chave + tracking divergente deve bloquear;
- ausencia de `messageId`/`providerEventId` deve bloquear;
- ausencia de `trackingId`/`shortRef` deve bloquear.

E4D-3 nao executa essas tentativas.

## 12. Cross-tenant guard

Regra obrigatoria:

`tenantIdFromWhatsappMapping === tenantIdFromTrackingSession === tenantIdExpectedByReceiptContext`

O futuro script deve ter cenarios:

- match esperado;
- mismatch mapping x tracking;
- mismatch auth context x tracking;
- tenant publico tentando interferir;
- todos os mismatches devem bloquear antes de `/api/receipt`.

E4D-3 nao executa esses cenarios.

## 13. Cleanup/rollback

`execute-controlled` futuro so pode existir se houver:

- cleanup plan aprovado;
- rollback plan aprovado;
- filtros por `tenant_id` + `tracking_id` + `external_order_id`/`unique_external_id` + prefixo;
- snapshot antes;
- contagem antes;
- contagem depois;
- lista de IDs afetados;
- politica para `decision_jobs`;
- proibicao de `TRUNCATE`;
- proibicao de delete por tenant isolado;
- proibicao de cleanup em producao;
- parada imediata em falha parcial.

E4D-3 nao cria cleanup.

## 14. Saida auditavel obrigatoria do script futuro

O script futuro deve imprimir, sem segredos:

- `mode`;
- `environment`;
- `baseUrl` mascarada ou classificada;
- `tenantId` mascarado;
- `phoneNumberId` mascarado;
- `salesSourceId` mascarado;
- `mappingId` mascarado;
- `trackingId` ou `shortRef` mascarado;
- `external_order_id` calculado;
- kill switch state sanitizado;
- checks planejados;
- checks executados;
- `blocked`/`approved`;
- reason codes;
- zero secrets;
- zero bearer token;
- zero raw env.

## 15. Criterios que bloqueiam execute-controlled futuro

- producao;
- cliente real;
- tenant real de cliente;
- `baseUrl` real de producao;
- kill switch OFF;
- kill switch ausente;
- cleanup ausente;
- rollback ausente;
- `decision_jobs` sem plano;
- `external_order_id` invalido;
- `trackingId`/`shortRef` ausente;
- `messageId`/`providerEventId` ausente;
- cross-tenant mismatch;
- auth ausente;
- mapping WhatsApp de teste ausente;
- provider diferente de `whatsapp_assistant`;
- `sales_source` inactive;
- qualquer tentativa de usar `messages[].from` como autoridade;
- qualquer tentativa de usar `tenant_id` publico;
- qualquer duvida sobre tenant.

## 16. Criterios minimos para etapa futura de criacao do script

A proxima etapa podera criar script apenas se:

- o script comecar em `plan-only`;
- nao chamar `/api/receipt`;
- nao criar order;
- nao criar `tracking_events`;
- nao chamar Supabase real;
- tiver testes unitarios/fakes;
- provar bloqueios;
- provar calculo deterministico de `external_order_id`;
- provar que `execute-controlled` fica bloqueado por padrao.

## 17. Decisao E4D-3

`E4D3_CONTROLLED_SMOKE_SCRIPT_CONTRACT_APPROVED_NO_SCRIPT_NO_EXECUTION`

## 18. Proxima etapa unica

`E4D-4 — criar script plan-only do smoke controlado, sem /api/receipt e sem writes`

E4D-4 deve:

- criar script em modo `plan-only`;
- nao chamar `/api/receipt`;
- nao chamar Supabase real;
- nao criar order;
- nao criar `tracking_events`;
- validar parametros;
- calcular `external_order_id`;
- provar bloqueios de `execute-controlled`;
- rodar lint/build/teste.
