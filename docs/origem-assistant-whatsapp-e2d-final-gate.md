# Registro — WhatsApp Delivery E2D Final Gate — Inbound Real Sem Writes

## 1. Estado

Este é o gate final da frente E2 do WhatsApp Delivery. E2D não implementa E3.

Este fechamento registra explicitamente:

* sem `/api/receipt`;
* sem order;
* sem Core v0;
* sem `conversation_events`;
* sem tracking/radar/billing/paywall/dashboard;
* sem chamada Meta real;
* sem mensagem real.

## 2. Cadeia validada até E2D

Sequência validada:

* E2B contrato mapping real;
* E2C-B1 contrato storage dedicado;
* E2C-B2 schema `whatsapp_phone_number_mappings`;
* E2C-C1 helper `resolveWhatsappTenant`;
* E2C-C2 integração na rota inbound sem writes críticos.

## 3. Estado do schema

O schema `public.whatsapp_phone_number_mappings` existe no banco remoto e foi aplicado manualmente via Supabase SQL Editor.

Evidências registradas da frente E2C-B2:

* catalog checks PASS;
* testes transacionais com ROLLBACK PASS;
* RLS enabled/forced;
* `public`, `anon`, `authenticated` sem grants;
* `service_role` com acesso;
* unique parcial por `phone_number_id` ativo validado;
* tenant/source mismatch validado;
* whitespace checks validados.

## 4. Estado da rota WhatsApp

Estado validado de `app/api/webhooks/whatsapp/route.ts`:

* GET verification permanece validado;
* POST exige `WHATSAPP_APP_SECRET`;
* HMAC é validado antes de confiar no JSON;
* payload grande é bloqueado;
* tenant spoofing é bloqueado;
* `phone_number_id` é extraído;
* `business_account_id` é usado como guard quando disponível;
* `resolveWhatsappTenant` é chamado;
* resposta é sanitizada;
* `tenantId` e `phoneNumberId` são mascarados;
* não há logs;
* não há writes;
* não há `/api/receipt`;
* não há order;
* não há Core v0;
* não há `conversation_events`.

## 5. Resultado das validações

Resultados executados no gate E2D:

* `npx tsx scripts/test-whatsapp-tenant-resolver.ts`: PASS 10/10
* `npx tsx scripts/test-whatsapp-webhook-verification.ts`: PASS 10/10
* `npx tsx scripts/test-whatsapp-inbound-real-dry-run.ts`: PASS 12/12
* `npm run lint`: PASS, apenas warnings preexistentes fora do escopo
* `npm run build`: PASS
* `git diff --check`: PASS
* buscas `rg` de segurança: PASS

## 6. Falsos positivos / observações

Observações do gate:

* `createHmac(...).update(rawBody...)` não é write em banco;
* chamadas Supabase read-only `.from(...)` não são uso de `messages[].from` como tenant identity;
* `tenant_id`/`tenantId` aparecem apenas como rejeição de spoofing ou tenant resolvido server-side;
* `display_phone_number` não aparece na rota/helper como chave única de tenant;
* o teste inbound usa mock local para mapping e não prova banco real neste script;
* migration history remoto pode ainda listar `20260602155606` como pendente porque a aplicação foi manual via SQL Editor;
* não rodar `migration repair` sem prompt próprio.

## 7. Decisão

E2D_WHATSAPP_INBOUND_REAL_NO_WRITES_GATE
APROVADO

Motivos:

* HMAC validado;
* mapping server-side validado;
* rota sanitizada;
* sem writes críticos;
* sem receipt/order/Core v0/conversation_events;
* testes e build passaram.

## 8. Próxima fase

Próxima fase permitida:

E3A — Contrato de ponte Core v0

E3A ainda deve ser contrato antes de execução e deve manter:

* `/api/receipt` bloqueado até contrato próprio;
* order bloqueado até contrato próprio;
* conversation persistence bloqueada até contrato próprio;
* tracking/radar canônicos preservados.
