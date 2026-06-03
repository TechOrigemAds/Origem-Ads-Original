# Plano — Smoke Controlado WhatsApp → /api/receipt — Origem Assistant E4D-2

## 1. Estado

E4D-2 e plano documental.
E4D-2 nao executa smoke.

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

## 2. Objetivo do futuro smoke

O futuro smoke, quando autorizado em etapa posterior, deve provar de forma controlada:

- auth de teste valida;
- tenant de teste isolado;
- `trackingId` ou `shortRef` valido;
- mapping WhatsApp compativel com o mesmo tenant;
- `external_order_id` deterministico;
- kill switch ON em ambiente seguro;
- `/api/receipt` cria no maximo uma order esperada;
- replay nao duplica order;
- mismatch cross-tenant bloqueia;
- cleanup/rollback consegue identificar artefatos.

E4D-2 nao prova isso em runtime.

## 3. Ambiente permitido e proibido

- producao e proibida;
- cliente real e proibido;
- tenant real de cliente e proibido;
- mensagem Meta real e proibida;
- ambiente permitido futuro deve ser local ou preview/homolog explicitamente autorizado;
- qualquer preview/homolog exige envs e cleanup proprios;
- qualquer execucao exige prompt proprio.

## 4. Dados minimos obrigatorios

- tenant de teste explicito;
- usuario/auth de teste;
- bearer/session de teste;
- `tracking_link` de teste;
- `tracking_session` de teste;
- `trackingId` ou `shortRef`;
- `phone_number_id` de teste;
- `business_account_id` de teste ou `none`;
- `sales_source` de teste;
- `whatsapp_phone_number_mapping` de teste;
- amount estruturado;
- currency;
- `external_order_id` deterministico;
- prefixo `origem_smoke_whatsapp_receipt_`;
- kill switch;
- plano de cleanup;
- plano de pos-check.

## 5. Plano de tenant/auth

- opcao candidata: tenant temporario criado por script, seguindo o padrao de `scripts/run-receipt-minimal-smoke.ts` e `scripts/run-origem-assistant-receipt-e2e-smoke.ts`;
- opcao bloqueada: tenant real de cliente;
- opcao bloqueada: bypass de `requireTenantContext`;
- opcao bloqueada: service role direto para simular `/api/receipt`;
- auth deve usar usuario/sessao de teste real quando o smoke for executado;
- bearer deve ser gerado em ambiente controlado e nunca colado em docs.

## 6. Plano de trackingId/shortRef

- criar `tracking_link` de teste com slug/prefixo de smoke;
- chamar `/r/[slug]` apenas em etapa futura autorizada, se necessario;
- capturar `tracking_session` gerada;
- usar `tracking_sessions.tenant_id` como tenant de referencia;
- `trackingId`/`shortRef` devem pertencer ao mesmo tenant do mapping WhatsApp;
- `trackingId`/`shortRef` publico sem lookup tenant nao basta.

## 7. Plano de mapping WhatsApp de teste

- mapping deve usar `phone_number_id` de teste, nunca numero real de cliente;
- `business_account_id` deve ser testavel ou `none`;
- mapping deve apontar para `sales_source` de teste;
- `sales_source` deve ter provider `whatsapp_assistant` e status `active`;
- tenant do mapping deve bater com `tracking_sessions.tenant_id`;
- mapping real de cliente e proibido;
- mock so serve para teste sem write, nao para smoke `/api/receipt` com write.

## 8. Plano de external_order_id deterministico

Contrato E4B:

`external_order_id = whatsapp:{phone_number_id}:{business_account_id_or_none}:{message_id_or_provider_event_id}:{tracking_id_or_short_ref}`

Para o smoke futuro, esse valor deve ser prefixado:

`origem_smoke_whatsapp_receipt_whatsapp:{phone_number_id}:{business_account_id_or_none}:{message_id_or_provider_event_id}:{tracking_id_or_short_ref}`

Regras:

- deve usar prefixo de smoke;
- nao pode usar UUID novo por chamada;
- nao pode usar timestamp de processamento;
- nao pode usar texto livre;
- nao pode usar `messages[].from`;
- nao pode usar `tenant_id` publico;
- precisa ser identico no replay;
- sem `external_order_id` deterministico o smoke futuro e bloqueado.

## 9. Plano de kill switch

- kill switch deve estar implementado e validado;
- default continua off;
- para smoke futuro, ligar a flag so em ambiente permitido e com prompt proprio;
- ON sozinho nao libera write;
- se qualquer guard falhar, mesmo com ON, smoke precisa bloquear;
- depois do smoke, voltar flag para off deve ser parte do plano de encerramento.

## 10. Plano de cross-tenant guard

Regra esperada:

`tenantIdFromWhatsappMapping === tenantIdFromTrackingSession === tenantIdExpectedByReceiptContext`

Plano futuro deve testar:

- caso match: pode avancar para receipt somente se todos os outros gates passarem;
- caso mismatch mapping x tracking: deve bloquear antes de `/api/receipt`;
- caso mismatch auth context x tracking: deve bloquear;
- `tenant_id` publico nunca e aceito;
- `writeCanonicalOrder` nao e responsavel pelo guard primario.

## 11. Plano de replay/idempotencia

Planejar dois POSTs futuros equivalentes, sem executar agora:

- primeira tentativa cria no maximo uma order esperada;
- segunda tentativa com mesmo `external_order_id` nao duplica;
- mesma chave com amount divergente deve bloquear;
- mesma chave com tracking divergente deve bloquear;
- sem `messageId`/`providerEventId` deve bloquear;
- sem `trackingId`/`shortRef` deve bloquear.

Isso ainda depende de smoke proprio e cleanup proprio.

## 12. Plano de cleanup/rollback

Usar contrato E4D-0C.

Antes de executar smoke futuro deve existir:

- snapshot antes;
- contagem por filtros;
- IDs afetados;
- filtros por `tenant_id` + `tracking_id` + `external_order_id`/`unique_external_id` + prefixo;
- rollback documentado;
- criterio de parar se `decision_jobs` nao forem identificaveis;
- proibicao de `TRUNCATE`;
- proibicao de delete por tenant isolado;
- proibicao de cleanup em producao;
- proibicao de cascade nao auditado.

## 13. Pre-checks obrigatorios antes de execucao futura

- `git status` limpo;
- ambiente nao producao confirmado;
- kill switch inicialmente off;
- tenant de teste identificado;
- auth de teste identificada;
- mapping WhatsApp de teste identificado;
- tracking session/link de teste identificado;
- `external_order_id` calculado;
- zero orders existentes com esse `external_order_id`;
- zero `tracking_events` existentes com esse `unique_external_id`;
- cleanup plan aprovado;
- rollback plan aprovado.

Nao executar esses pre-checks neste prompt se exigirem banco/endpoints.

## 14. Pos-checks obrigatorios apos execucao futura

- exatamente uma order esperada ou duplicidade controlada;
- `tracking_events` esperado identificado;
- replay nao criou segunda order;
- mismatch bloqueado;
- zero dados fora do tenant/prefixo;
- cleanup executado ou residuo documentado;
- kill switch retornado para off;
- build/regressoes permanecem verdes.

## 15. Criterios que bloqueiam execucao futura

- producao;
- cliente real;
- tenant real;
- mapping real de cliente;
- ausencia de kill switch;
- kill switch sem prova off/on;
- ausencia de `external_order_id` deterministico;
- ausencia de cleanup;
- `decision_jobs` sem plano;
- ausencia de auth de teste;
- ausencia de cross-tenant mismatch test;
- ausencia de replay test;
- qualquer duvida sobre tenant.

## 16. Decisao E4D-2

`E4D2_CONTROLLED_RECEIPT_SMOKE_PLAN_APPROVED_NO_EXECUTION`

## 17. Proxima etapa unica

`E4D-3 — contrato do smoke script controlado, ainda sem executar /api/receipt`

E4D-3 deve:

- definir o script futuro;
- definir parametros obrigatorios;
- definir modo dry-run/plan-only primeiro;
- nao executar `/api/receipt` ainda;
- nao criar order ainda;
- nao criar `tracking_events` ainda.
