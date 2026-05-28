# Contrato — WhatsApp Assistant em sales_sources — Origem Assistant Delivery v1

## 1. Estado
Este documento é apenas contrato documental.
Não implementa rota, POST inbound, migration, schema, env, UI, order ou chamada externa.

## 2. Relação com Delivery v1
Este contrato complementa:
- `docs/origem-assistant-delivery-v1-contract.md` (D2)
- `docs/origem-assistant-whatsapp-env-auth-contract.md` (D4A)
- `app/api/webhooks/whatsapp/route.ts` (D4B verification dry-run)
- discovery técnico D4C (config mínima)

## 3. Problema que este contrato resolve
Antes de inbound `POST` real, precisamos definir configuração confiável server-side para:

`phone_number_id` / `business_account_id` -> `tenant`

Payload público não tem autoridade de tenant.

## 4. Estado atual de sales_sources (repo atual)
- `sales_sources` existe.
- possui `tenant_id`.
- possui `source_type` (check: `crm|gateway|management_system|custom`).
- possui `provider`.
- `metadata`: **não confirmado neste contrato** no schema local lido.
- possui `status` e `health_status`.
- possui `auth_type`.
- possui `token_lookup_key`.
- possui `secret_hash`.
- possui `secret_alg`.
- possui campos operacionais de rotação/erro/evento (`secret_rotated_at`, `last_event_at`, `last_success_at`, `last_error_at`, `last_error_code`).
- usa RLS/policies próprias.
- possui helper `verifySalesSourceToken` para validação de token `oa_src_*`.

## 5. Modelo conservador sem migration (contrato futuro)
Sem migration nova, o candidato conservador para WhatsApp Assistant é:
- `source_type = "custom"`
- `provider = "whatsapp_assistant"`
- `name` operacional legível
- `status = "active"` apenas quando habilitado
- `auth_type` conforme contrato futuro específico
- token validado por `verifySalesSourceToken` (se adotado)
- tenant resolvido server-side por `sales_sources.tenant_id`

Isto é contrato futuro possível, não implementação atual.

## 6. Uso de metadata
Se `metadata` for usada futuramente, deve conter apenas configuração técnica mínima e não sensível.

Candidatos (se schema/runtime confirmarem no prompt de implementação):
- `phone_number_id`
- `business_account_id`
- `webhook_provider`
- `delivery_mode`

Proibido em `metadata`:
- access token
- app secret
- verify token
- raw body
- conversa integral
- conteúdo sensível do cliente
- revenue
- `order_id` como fonte de verdade
- decisão de attribution/radar

`metadata` nunca é autoridade isolada de tenant.

## 7. O que sales_sources pode e não pode representar
Pode representar:
- canal/fonte configurada server-side
- vínculo operacional controlado por tenant
- token/config para autenticar origem conhecida
- status/health operacional da fonte

Não pode representar:
- venda confirmada
- verdade canônica de revenue
- verdade canônica de attribution
- verdade canônica de radar
- autoridade de tenant vinda de payload público
- conversa completa
- order
- tracking spine

## 8. phone_number_id e business_account_id
- são identificadores técnicos
- não podem ser autoridade única de tenant
- podem ajudar a localizar config server-side
- tenant final deve vir de configuração confiável
- nenhum desses ids cria order

## 9. Relação com verifySalesSourceToken
`verifySalesSourceToken`:
- parseia `oa_src_*`
- usa lookup por `token_lookup_key`
- usa `SALES_SOURCE_SECRET_PEPPER`
- valida `secret_hash`
- retorna `tenant_id`, `source_type`, `provider`, `status`, `health_status`
- resolve tenant server-side

Uso na Delivery v1:
- é padrão útil de autenticação/config
- não deve ser acoplado automaticamente ao WhatsApp sem prompt próprio
- não substitui assinatura Meta
- não substitui `/api/receipt`

## 10. Gate vs config
- `tenant_capabilities`: gate/habilitação de recurso
- `sales_sources`: configuração de canal/fonte
- `ad_accounts`: não usar para WhatsApp Messaging
- `account_settings`: não usar para config sensível de inbound
- Core v0 permanece separado e canônico

## 11. Cross-tenant guard obrigatório
Para futuro inbound com `tracking_id`/`short_ref`:
- resolver tenant pela fonte/config server-side
- resolver tenant por `tracking_session`/`short_ref`
- exigir match entre ambos
- mismatch: rejeitar ou erro seguro auditável
- nunca aceitar `tenant_id` do payload público

## 12. D5 permitido após este contrato
Próximo D5 permitido:
- inbound POST dry-run estrutural
- assinatura fake/local ou assinatura Meta simulada
- sem write
- sem order
- sem `/api/receipt`
- sem mutation no tracking spine
- sem persistir `conversation_events`
- sem tenant mapping real obrigatório, apenas se isso estiver explícito no escopo

## 13. O que ainda exige prompt próprio
- adicionar envs reais
- alterar `.env.example`
- usar `sales_sources` na rota WhatsApp
- criar source WhatsApp real
- migration para `phone_number_id`/`business_account_id`
- mapping real por metadata
- assinatura Meta real em runtime
- inbound POST real
- `conversation_events`
- chamada ao Core v0
- chamada a `/api/receipt`

## 14. Critérios de bloqueio
Bloquear prompts futuros que:
- usem `phone_number_id` como autoridade única de tenant
- aceitem `tenant_id` do payload público
- criem order direto no inbound
- chamem `/api/receipt` no primeiro inbound dry-run
- usem `sales_sources` como verdade de revenue
- misturem `ad_accounts`/Meta Ads OAuth com WhatsApp Messaging sem contrato próprio
- criem migration antes de provar necessidade
- criem `/api/recibo`
- tratem texto livre/IA/OCR como venda confirmada
