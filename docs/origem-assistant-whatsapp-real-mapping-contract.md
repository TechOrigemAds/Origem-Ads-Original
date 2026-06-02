# Contrato - WhatsApp Real Mapping - Origem Assistant Delivery E2B

## 1. Estado
Este documento e contrato documental minimo e conservador.
Nao implementa inbound real, rota, migration, schema, UI, order, receipt, Core v0 ou persistencia.

## 2. Relacao com E1 e E2A
- E1 provou tenant mapping por source token em dry-run controlado.
- `x-origem-whatsapp-source-token` e util para testes internos, mas nao e mecanismo final de producao porque a Meta nao envia esse header.
- E2A-0 configurou envs e webhook real.
- E2B define o contrato e o bloqueio atual para mapping real inbound Meta.

## 3. Problema que este contrato resolve
Fluxo futuro desejado:

```txt
payload real Meta/WhatsApp
-> phone_number_id / business_account_id
-> configuracao server-side confiavel
-> tenant_id
```

Payload publico nunca tem autoridade de tenant.

## 4. Fonte de identificadores no payload Meta
O inbound futuro deve extrair identificadores tecnicos de forma defensiva:
- `entry[].id` como candidato a WhatsApp Business Account ID, se presente.
- `entry[].changes[].value.metadata.phone_number_id`.
- `entry[].changes[].value.metadata.display_phone_number` apenas como dado auxiliar, nunca como chave primaria confiavel.
- `messages[].from` nunca e tenant identity.
- `contacts`, texto da mensagem e remetente nunca sao tenant identity.

`phone_number_id` e o identificador primario preferido para mapear o numero receptor.
`business_account_id` e contexto adicional/guard, nao substitui sozinho o `phone_number_id`.

## 5. Estado real de sales_sources para WhatsApp Assistant
Schema encontrado no repo para `public.sales_sources`:
- `id`
- `tenant_id`
- `source_type`
- `provider`
- `name`
- `status`
- `health_status`
- `auth_type`
- `token_lookup_key`
- `secret_hash`
- `secret_alg`
- `secret_preview`
- `secret_rotated_at`
- `last_event_at`
- `last_success_at`
- `last_error_at`
- `last_error_code`
- `created_at`
- `updated_at`

Confirmado no repo:
- `sales_sources.metadata` nao existe.
- Nao ha campo dedicado para `phone_number_id`.
- Nao ha campo dedicado para `business_account_id`.

Portanto, E2C real com mapping por payload Meta fica bloqueado ate haver forma server-side confirmada de armazenar esses IDs.

## 6. Modelo desejado, mas nao implementavel ainda
Modelo futuro desejado:
- `sales_sources.source_type = "custom"`
- `sales_sources.provider = "whatsapp_assistant"`
- `sales_sources.status = "active"`
- `sales_sources.tenant_id` e o tenant dono
- configuracao server-side guarda `phone_number_id`
- configuracao server-side guarda `business_account_id`, quando disponivel

Como `metadata` nao existe no schema atual, `metadata.phone_number_id` nao e contrato implementavel agora.
Nao usar `name`, `provider` composto, `auth_type`, `secret_preview`, `secret_alg` ou campos de segredo/auth como storage de mapping.
Nao usar env global como mapping multi-tenant.
A alternativa conservadora para E2C real e migration futura propria com campo dedicado ou tabela/config minima, apos prompt especifico.

## 7. Opcoes futuras para armazenar phone_number_id
Opcao A - migration minima em `sales_sources`:
- adicionar coluna dedicada `phone_number_id` ou equivalente explicito para WhatsApp.
- adicionar `business_account_id`, se necessario.
- criar indice/constraint para evitar multiplos tenants ativos para o mesmo `phone_number_id`.

Opcao B - tabela/config dedicada:
- criar tabela especifica para mapping WhatsApp phone/account -> tenant/source.
- usar FK para `sales_sources`.
- manter `sales_sources` como fonte/canal e a tabela dedicada como mapping tecnico.

Opcao C - `metadata` JSONB:
- somente se migration futura adicionar `metadata`.
- nao assumir que existe agora.
- exigir contrato de validacao e redaction.

E2B nao escolhe nem implementa nenhuma dessas opcoes.

## 8. Regra futura de resolucao tenant
Somente depois de existir storage confiavel:
1. Validar HMAC Meta com `WHATSAPP_APP_SECRET`.
2. Validar estrutura minima do payload.
3. Rejeitar qualquer `tenant_id`, `tenantId`, `x-tenant-id` no payload.
4. Extrair `phone_number_id`.
5. Extrair `business_account_id`, se presente.
6. Buscar configuracao server-side confirmada.
7. Resolver `tenant_id` exclusivamente da configuracao server-side.
8. Se zero matches: rejeitar com erro seguro.
9. Se multiplos matches: rejeitar com erro seguro e exigir correcao de configuracao.
10. Nunca usar dado do remetente como tenant.

## 9. Unicidade e ambiguidade
Um `phone_number_id` ativo nao pode apontar para multiplos tenants.
Se nao houver constraint, a implementacao deve tratar multiplos matches como erro bloqueante.
Migration de constraint/indice exige prompt proprio.
Sem migration em E2B.

## 10. Cross-tenant guard futuro
Quando houver `short_ref`, `tracking_id` ou link tracking no futuro, o tenant resolvido pelo mapping WhatsApp deve bater com o tenant da tracking session/link.
Mismatch deve rejeitar com erro sanitizado.
Nenhum mismatch pode chamar `/api/receipt`.
Nenhum mismatch pode criar order.

## 11. Relacao com E1C/source token
`x-origem-whatsapp-source-token` permanece util para testes/dry-run internos.
Nao e contrato final de producao para webhook direto Meta -> Origem Ads.
O contrato real futuro e HMAC Meta + payload identifiers + mapping server-side persistido.
E2C pode manter compatibilidade de teste com source token apenas se explicitamente isolado e sem substituir o mapping real.

## 12. Politica anti-order / anti-receipt
E2C ainda nao deve:
- chamar `/api/receipt`;
- criar order;
- persistir `conversation_events`;
- chamar Core v0.

E2C deve apenas provar inbound real, HMAC real, extracao de IDs e resposta segura.
Venda real fica para E3 ou frente posterior.

## 13. Logging e redaction
Logs e respostas nunca podem conter app secret, verify token, source token completo, access token, raw body completo, numero completo do cliente, conteudo integral de conversa, tenant_id completo ou phone_number_id completo em resposta publica, salvo teste explicitamente controlado.

Permitido:
- provider
- status
- error code sanitizado
- IDs mascarados
- tenant resolvido mascarado
- contadores estruturais

## 14. Erros futuros sugeridos
- `whatsapp_mapping_phone_number_missing`
- `whatsapp_mapping_storage_not_available`
- `whatsapp_mapping_source_not_found`
- `whatsapp_mapping_multiple_sources`
- `whatsapp_mapping_business_account_mismatch`
- `whatsapp_mapping_source_inactive`
- `whatsapp_mapping_tenant_spoofing_blocked`
- `whatsapp_mapping_server_not_configured`

## 15. Criterios para E2C
E2C so pode avancar se:
- E2B estiver commitado.
- Webhook Meta GET estiver verificado.
- `messages` estiver assinado.
- Env `WHATSAPP_APP_SECRET` existir em Production.
- Env `WHATSAPP_VERIFY_TOKEN` existir em Production.
- Env `WHATSAPP_PHONE_NUMBER_ID` existir em Production.
- Env `WHATSAPP_BUSINESS_ACCOUNT_ID` existir em Production.
- Houver forma segura e confirmada de guardar `phone_number_id` server-side.
- Essa forma for campo dedicado, tabela/config dedicada ou `metadata` JSONB criado por migration propria aprovada.

Se nao houver storage de mapping, E2C com tenant mapping real deve ser bloqueado.
E2C permanece sem `/api/receipt`, sem order, sem Core v0 e sem writes criticos.

## 16. Criterios de bloqueio
Bloquear prompts futuros que:
- aceitem `tenant_id` do payload Meta;
- usem `messages[].from` como tenant identity;
- usem `display_phone_number` como unica chave de tenant;
- usem `x-origem-whatsapp-source-token` como contrato final de producao;
- usem `sales_sources.metadata` sem coluna existente/migration aprovada;
- usem `name` ou `provider` como armazenamento improvisado de `phone_number_id` em producao;
- usem env global como mapping multi-tenant;
- criem order no inbound;
- chamem `/api/receipt` em E2C;
- persistam `conversation_events` antes de contrato proprio;
- criem migration antes de prompt proprio;
- guardem secrets em campo de config;
- criem `/api/recibo`;
- tratem texto livre/IA/OCR como venda confirmada;
- misturem `ad_accounts`/Meta Ads OAuth com WhatsApp Messaging sem contrato proprio.

## 17. Proxima sequencia segura
- E2C-A - Discovery/contrato de storage minimo para mapping WhatsApp, se necessario: migration minima ou tabela dedicada, sem inbound real e sem `/api/receipt`.
- E2C-B - Implementacao de storage minimo, se aprovada: prompt proprio, migration propria, rollback explicito, SQL/query de prova, sem inbound real e sem `/api/receipt`.
- E2C-C - Inbound real sem writes: HMAC real, extracao `phone_number_id`, resposta sanitizada, mapping so se storage confiavel ja existir, zero `/api/receipt`, zero order, zero Core v0.
- E2D - Gate final inbound real sem writes.
- E3A - Contrato de ponte Core v0, somente depois.
