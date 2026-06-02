# Registro — WhatsApp Phone Mapping Schema Validation — E2C-B2

## 1. Estado

Este é um registro documental de encerramento da validação SQL da migration E2C-B2.

Este registro:

* não implementa inbound real;
* não altera rota;
* não altera runtime;
* não chama /api/receipt;
* não cria order;
* não persiste conversation_events;
* não chama Core v0.

## 2. Migration validada

* arquivo: `supabase/migrations/20260602155606_create_whatsapp_phone_number_mappings.sql`
* commit: `8417ece feat(origem-assistant): add whatsapp phone mapping schema`
* aplicação: manual via Supabase SQL Editor
* resultado: `Success. No rows returned`

## 3. Escopo aplicado

Foi aplicada somente a migration alvo.

Não foi usado:

* `supabase db push`;
* `supabase migration repair`;
* `supabase db reset`;
* migrations pendentes fora do escopo.

## 4. Resultado dos catalog checks

Catalog checks registrados como PASS:

* table exists: PASS
* columns: PASS
* constraints: PASS
* indexes: PASS
* policy service_role_all: PASS
* grants sem public/anon/authenticated: PASS
* RLS enabled/forced: PASS
* triggers: PASS
* functions: PASS

Detalhes importantes:

* tabela: `public.whatsapp_phone_number_mappings`
* RLS: `relrowsecurity = true`
* force RLS: `relforcerowsecurity = true`
* policy: `whatsapp_phone_number_mappings_service_role_all`
* triggers:
  * `trg_whatsapp_phone_number_mappings_assert_sales_source_tenant`
  * `trg_whatsapp_phone_number_mappings_set_updated_at`
* functions:
  * `whatsapp_phone_number_mappings_assert_sales_source_tenant`
  * `whatsapp_phone_number_mappings_set_updated_at`

## 5. Resultado dos testes transacionais

Testes transacionais registrados como PASS:

* valid_insert: PASS
* tenant_source_mismatch: PASS
* unique_active_phone: PASS
* inactive_revoked_allow_new_active: PASS
* phone_whitespace_rejected: PASS
* business_account_whitespace_rejected: PASS
* updated_at_trigger_update_executes: PASS

Os testes foram executados dentro de transação com ROLLBACK e não deixaram dados permanentes de teste.

## 6. Observação sobre updated_at

O teste de updated_at executou o update e provou que o trigger existe e roda. O valor ficou igual porque a função usa `now()`, que é estável dentro da mesma transação. Isso não bloqueia esta validação.

## 7. Ressalva operacional — migration history

Como a migration foi aplicada manualmente via SQL Editor, o histórico remoto de migrations da Supabase CLI pode ainda listar `20260602155606` como pendente.

Explicitamente:

* não rodar migration repair neste prompt;
* não rodar db push neste prompt;
* qualquer repair de migration history exige prompt próprio;
* E2C-C não deve depender de migration repair, mas deve depender da tabela real aplicada e validada.

## 8. Decisão

E2C-B2_WHATSAPP_PHONE_MAPPING_SCHEMA
APROVADO

Motivos:

* schema aplicado;
* catálogo validado;
* RLS validado;
* grants validados;
* trigger tenant/source validado;
* unique parcial validado;
* checks de whitespace validados;
* sem runtime;
* sem inbound real;
* sem order;
* sem receipt;
* sem conversation_events;
* sem Core v0.

## 9. Próximo passo

Próxima fase permitida:
E2C-C — inbound real sem writes críticos.

Limites obrigatórios do E2C-C:

* validar HMAC Meta;
* extrair phone_number_id;
* consultar `public.whatsapp_phone_number_mappings`;
* resolver tenant_id server-side;
* resposta sanitizada;
* sem /api/receipt;
* sem order;
* sem Core v0;
* sem conversation_events;
* sem tracking/radar/billing/paywall/dashboard;
* sem tratar x-origem-whatsapp-source-token como contrato final de produção.
