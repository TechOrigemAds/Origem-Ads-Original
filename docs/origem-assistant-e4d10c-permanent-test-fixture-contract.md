# Contrato para Fixture Permanente de Teste - Origem Assistant E4D-10C

## 1. Estado

E4D-10C é um contrato documental para criar, em etapa futura separada, um fixture permanente de teste no banco para o primeiro smoke controlado de `/api/receipt`.

Esta etapa:

- não cria dados;
- não executa SQL;
- não chama Supabase;
- não chama `/api/receipt`;
- não chama `/api/sale`;
- não chama `/api/webhooks/sale`;
- não chama `/r/[slug]`;
- não executa endpoint real;
- não executa smoke real;
- não executa cleanup;
- não altera código;
- não altera migrations;
- não altera `.env.local`;
- não altera schema;
- não libera `execute-controlled`.

O objetivo é transformar a decisão do E4D-10B em um contrato operacional claro para fixture permanente de teste.

## 2. Base herdada

### E4D-8G

E4D-8G registrou que:

- `internal.decision_jobs.source_event_id` existe;
- `source_event_id` é nullable;
- os índices de `source_event_id` existem;
- `public.enqueue_decision_job(p_tenant_id uuid, p_source_event_id text default null)` existe;
- `/api/receipt` envia `p_source_event_id` quando há `external_order_id`;
- fallback UUID legado não vira `source_event_id`.

### E4D-9 / E4D-9A / E4D-9B / E4D-9BG

A frente E4D-9 concluiu que:

- smoke real segue bloqueado;
- fixture/checker/cleanup precisavam ser contratados;
- `fixture-checker-plan` foi implementado como plan-only;
- `fixture-checker-plan` não usa rede, Supabase, endpoint, SQL ou writes;
- `execute-controlled` continua bloqueado.

### E4D-10A

E4D-10A decidiu que a próxima ação correta era auditar o banco em modo read-only para descobrir se já existia fixture real reaproveitável.

### E4D-10B

E4D-10B registrou a auditoria read-only manual e decidiu:

`E4D10B_NO_SAFE_FIXTURE_FOUND_CREATE_PERMANENT_TEST_FIXTURE_NEXT`

Motivos principais:

- há peças antigas de smoke;
- não há tenant canônico `origem-smoke-whatsapp-receipt`;
- não há mapping WhatsApp fake/teste candidato;
- tracking, users e sales sources antigos não formam um conjunto aprovado;
- não há resíduos com o prefixo novo `origem_smoke_whatsapp_receipt_`.

## 3. Decisão de estratégia

Estratégia escolhida:

**Criar fixture permanente de teste em produção/provável produção, bem marcado, mínimo e reversível por contrato.**

Justificativa:

- Homolog limpo não está disponível de forma confiável neste momento.
- O banco de produção/provável produção já recebeu as migrations necessárias.
- O prefixo novo está limpo: `orders=0`, `tracking_events=0`, `decision_jobs=0`.
- Reutilizar peças antigas de smoke é arriscado porque mistura frentes e enfraquece cleanup.
- Fixture temporário aumenta risco de cleanup amplo.
- Fixture permanente reduz repetição de criação/destruição e permite smoke controlado futuro com IDs conhecidos.

Esta decisão **não libera criação imediata**. A criação real exige prompt próprio.

## 4. Fixture permanente contratado

### 4.1 Tenant

Tenant permanente de teste sugerido:

- `name`: `origem-smoke-whatsapp-receipt`
- `email`: `smoke-whatsapp-receipt@origemads.local`
- `currency_code`: `BRL`
- `timezone`: `America/Sao_Paulo`
- `locale`: `pt-BR`
- `platform`: `whatsapp_assistant_smoke`
- `store_domain`: `origem-smoke-whatsapp-receipt.local`
- `attribution_window_days`: manter default seguro se houver default; se não houver, usar `7`.

Regras:

- o tenant deve ser inequívoco de smoke;
- não pode ser tenant real de cliente;
- não pode reutilizar tenant antigo `smoke.*`;
- não pode usar email real de cliente;
- deve ser permanente de teste, não temporário;
- deve ser usado apenas para a frente WhatsApp receipt smoke.

Status atual:

`BLOQUEADO_PARA_WRITE`

Motivo: este documento é contrato, não execução.

### 4.2 Auth/user

Usuário de teste sugerido:

- email: `smoke-whatsapp-receipt@origemads.local`
- perfil: `Smoke WhatsApp Receipt User`
- tenant esperado: tenant `origem-smoke-whatsapp-receipt`.

Regras:

- a auth futura deve pertencer ao tenant de teste;
- service role pode ser usado em etapa futura apenas para criar fixture, se contratado;
- service role **não pode** ser usado como auth do `/api/receipt`;
- o smoke futuro deve usar auth/bearer/session de usuário de teste ou mecanismo equivalente aprovado;
- nenhum token, senha ou bearer deve ser registrado em docs ou commits.

Status atual:

`BLOQUEADO_PARA_WRITE`

Motivo: criação de auth/user exige etapa própria.

### 4.3 Membership/profile

Vínculo esperado:

- `tenant_members.tenant_id`: tenant de teste;
- `tenant_members.user_id`: usuário de teste;
- `role`: `owner` ou `admin`, conforme contrato atual do app;
- `is_default`: `true`, se o fluxo atual usar tenant default;
- `users_profile.tenant_id`: tenant de teste;
- `users_profile.user_id`: usuário de teste;
- `users_profile.email`: email de teste.

Regras:

- o vínculo user → tenant deve ser validável por SELECT antes do smoke;
- se a app usa `users_profile` como fonte canônica, ela deve estar consistente;
- se a app usa `tenant_members`, ele também deve estar consistente;
- se houver divergência entre `users_profile.tenant_id` e `tenant_members.tenant_id`, smoke real fica bloqueado.

Status atual:

`BLOQUEADO_PARA_WRITE`

### 4.4 Tracking link

Tracking link permanente de teste sugerido:

- `name`: `Smoke WhatsApp Receipt Tracking Link`
- `slug`: `origem-smoke-whatsapp-receipt`
- `ref_code`: `origem_smoke_whatsapp_receipt`
- `channel`: `whatsapp`
- `destination_type`: `whatsapp`
- `destination_url`: URL fake/teste ou destino seguro de smoke, sem cliente real;
- `phone_number`: número fake/teste, não número real de cliente;
- `prefill_message`: `Origem smoke WhatsApp receipt test`
- `active`: `true`
- `tenant_id`: tenant de teste.

Regras:

- não usar link de cliente real;
- não usar `smoke-radar-*`;
- não usar `teste-stripe-*`;
- não chamar `/r/[slug]` nesta etapa;
- tracking session futura deve pertencer ao mesmo tenant.

Status atual:

`BLOQUEADO_PARA_WRITE`

### 4.5 Tracking session

Tracking session de teste sugerida:

- `tracking_id`: `origem_smoke_whatsapp_receipt_trk_01`
- `short_ref`: `origem_smoke_receipt_01`
- `tenant_id`: tenant de teste;
- `utm_source`: `whatsapp`
- `utm_medium`: `smoke`
- `utm_campaign`: `origem_smoke_whatsapp_receipt`
- `utm_content`: `fixture`
- `utm_term`: `receipt`
- `referrer`: `origem-smoke`
- `user_agent`: `OrigemSmokeFixture/1.0`

Regras:

- pode ser criada diretamente como fixture em etapa futura ou gerada por rota controlada futura;
- não chamar `/r/[slug]` neste contrato;
- se for criada diretamente, precisa de prompt próprio e cleanup contratado;
- `tracking_id` deve ser estável para o smoke futuro;
- `short_ref` deve ser estável se usado no payload.

Status atual:

`BLOQUEADO_PARA_WRITE`

### 4.6 Sales source

Sales source permanente de teste sugerida:

- `provider`: `whatsapp_assistant`
- `source_type`: `messaging`
- `name`: `Origem Smoke WhatsApp Receipt`
- `status`: `active`
- `health_status`: `healthy`
- `auth_type`: `fixture`
- `token_lookup_key`: `origem_smoke_whatsapp_receipt`
- `secret_hash`: valor fake/hash de teste, sem segredo real;
- `secret_alg`: `fixture`
- `secret_preview`: `smoke...receipt`
- `tenant_id`: tenant de teste.

Regras:

- não usar sales source antiga `revoked`;
- não usar sales source de cliente real;
- não usar provider diferente de `whatsapp_assistant`;
- status precisa ser `active`;
- qualquer segredo real é proibido em docs;
- se a tabela exigir `secret_hash`, usar valor de fixture sem validade operacional real em etapa futura.

Status atual:

`BLOQUEADO_PARA_WRITE`

### 4.7 WhatsApp phone number mapping

Mapping permanente de teste sugerido:

- `phone_number_id`: `origem_smoke_whatsapp_receipt_phone_01`
- `business_account_id`: `origem_smoke_whatsapp_receipt_business_01`
- `status`: `active`
- `tenant_id`: tenant de teste;
- `sales_source_id`: sales source de teste.

Regras:

- não usar número real de cliente;
- não usar business account real de cliente;
- `phone_number_id` deve ser claramente fake/teste;
- `business_account_id` deve ser claramente fake/teste;
- mapping deve apontar para a sales source de teste;
- mapping deve pertencer ao mesmo tenant do restante do fixture.

Status atual:

`BLOQUEADO_PARA_WRITE`

## 5. Payload futuro contratado

Payload futuro mínimo para smoke `/api/receipt`, ainda bloqueado:

- `tracking_id`: `origem_smoke_whatsapp_receipt_trk_01`
- `external_order_id`: calculado de forma determinística;
- `amount`: valor baixo, por exemplo `123.45`;
- `currency`: `BRL`;
- `provider`: `receipt`;
- metadata mínima de smoke.

Identificador determinístico contratado:

`origem_smoke_whatsapp_receipt_whatsapp:{phone_number_id}:{business_account_id_or_none}:{message_id_or_provider_event_id}:{tracking_id_or_short_ref}`

Valores sugeridos:

- `phone_number_id`: `origem_smoke_whatsapp_receipt_phone_01`
- `business_account_id_or_none`: `origem_smoke_whatsapp_receipt_business_01`
- `message_id_or_provider_event_id`: `origem_smoke_whatsapp_receipt_msg_01`
- `tracking_id_or_short_ref`: `origem_smoke_whatsapp_receipt_trk_01`

Resultado esperado:

`origem_smoke_whatsapp_receipt_whatsapp:origem_smoke_whatsapp_receipt_phone_01:origem_smoke_whatsapp_receipt_business_01:origem_smoke_whatsapp_receipt_msg_01:origem_smoke_whatsapp_receipt_trk_01`

Regras:

- sem UUID;
- sem timestamp;
- sem texto livre;
- sem `messages[].from`;
- sem tenant público;
- `expectedSourceEventId === externalOrderId`;
- fallback UUID legado não pode virar `source_event_id`.

## 6. Writes futuros necessários

| Ordem | Objeto | Tabela / área | Finalidade | Permitido em etapa futura? | Observação |
| ---: | --- | --- | --- | --- | --- |
| 1 | Tenant | `public.tenants` | Criar tenant canônico de smoke | Sim, com prompt próprio | Não usar cliente real |
| 2 | Auth/user | `auth.users` e/ou fluxo Supabase Auth | Criar usuário de teste | Sim, com prompt próprio | Não registrar senha/token |
| 3 | Profile | `public.users_profile` | Vincular user ao tenant | Sim, com prompt próprio | Manter tenant_id consistente |
| 4 | Membership | `public.tenant_members` | Autorizar user no tenant | Sim, com prompt próprio | Role mínima adequada |
| 5 | Tracking link | `public.tracking_links` | Criar link de teste | Sim, com prompt próprio | Não chamar `/r/[slug]` aqui |
| 6 | Tracking session | `public.tracking_sessions` | Criar sessão de teste | Sim, com prompt próprio | Pode ser direta ou via etapa controlada futura |
| 7 | Sales source | `public.sales_sources` | Criar fonte WhatsApp de teste | Sim, com prompt próprio | Provider `whatsapp_assistant` |
| 8 | Mapping | `public.whatsapp_phone_number_mappings` | Ligar phone fake à sales source | Sim, com prompt próprio | Sem número real |
| 9 | Receipt write | `/api/receipt` | Smoke real | Não nesta frente | Só após fixture/checker passar |
| 10 | Cleanup | múltiplas tabelas | Remover resíduos do smoke | Não nesta frente | Prompt próprio |

## 7. Checks read-only antes de criar fixture

Antes de qualquer criação futura, rodar SELECTs para confirmar:

- tenant `origem-smoke-whatsapp-receipt` ainda não existe;
- email `smoke-whatsapp-receipt@origemads.local` ainda não conflita de forma perigosa;
- tracking link `origem-smoke-whatsapp-receipt` ainda não existe;
- tracking session `origem_smoke_whatsapp_receipt_trk_01` ainda não existe;
- sales source `Origem Smoke WhatsApp Receipt` ainda não existe;
- mapping `origem_smoke_whatsapp_receipt_phone_01` ainda não existe;
- `orders` com prefixo `origem_smoke_whatsapp_receipt_` continuam em `0`;
- `tracking_events` com prefixo `origem_smoke_whatsapp_receipt_` continuam em `0`;
- `internal.decision_jobs.source_event_id` com prefixo continuam em `0`.

Se qualquer item já existir, parar e decidir se completa fixture parcial ou aborta.

## 8. Validação futura após criar fixture

Após criação futura do fixture, ainda sem `/api/receipt`, validar:

- tenant existe exatamente uma vez;
- user existe e pertence ao tenant;
- `users_profile` aponta para o tenant;
- `tenant_members` aponta para o tenant;
- tracking link existe e pertence ao tenant;
- tracking session existe e pertence ao tenant;
- sales source existe, pertence ao tenant, provider `whatsapp_assistant`, status `active`;
- mapping existe, pertence ao tenant, aponta para sales source, status `active`;
- `orders` segue sem resíduos do prefixo;
- `tracking_events` segue sem resíduos do prefixo;
- `decision_jobs.source_event_id` segue sem resíduos do prefixo.

## 9. Cleanup e rollback futuro

### Fixture permanente

Por padrão, o fixture permanente **não deve ser removido** após smoke. Ele é infraestrutura de teste controlada.

Cleanup normal deve limpar apenas resíduos criados pelo smoke futuro:

- `orders`;
- `tracking_events`;
- `internal.decision_jobs`;
- eventuais sessões temporárias, se criadas para cada smoke.

### Resíduos de smoke

Filtros mínimos:

#### `orders`

- `tenant_id`;
- `tracking_id`;
- `external_order_id` ou `order_id` com prefixo `origem_smoke_whatsapp_receipt_`;
- snapshot antes/depois.

#### `tracking_events`

- `tenant_id`;
- `tracking_id`;
- `unique_external_id` ou `external_id` com prefixo;
- `provider = 'receipt'`;
- `event_type = 'sale'`;
- snapshot antes/depois.

#### `internal.decision_jobs`

- `tenant_id`;
- `source_event_id` com prefixo;
- `id`;
- `status`;
- snapshot antes/depois.

### Proibições de cleanup

- sem `TRUNCATE`;
- sem delete por tenant isolado;
- sem delete por timestamp isolado;
- sem cascade não auditado;
- sem cleanup em cliente real;
- sem cleanup em tenant real de cliente;
- sem cleanup se qualquer filtro estiver incerto.

## 10. Worker e downstream

Estratégia conservadora:

- não rodar worker manual;
- não validar radar/dashboard nesta frente;
- primeiro smoke futuro valida apenas enqueue/correlação mínima;
- downstream pode processar depois, mas isso não será tratado como prova de dashboard;
- se o worker estiver ativo e processar naturalmente, registrar como risco/observação, não como objetivo.

Proibições:

- não chamar worker manual;
- não usar `decision_jobs` como prova de radar;
- não assumir que attribution/dashboard foram validados;
- não limpar downstream sem contrato próprio.

## 11. Critérios para liberar criação real do fixture

A criação real do fixture só pode avançar se houver prompt próprio que:

- confirme git limpo;
- confirme alvo `kyct...gilp`;
- confirme senha temporária removível;
- rode prechecks read-only;
- execute apenas writes estritamente necessários para o fixture;
- não chame `/api/receipt`;
- não chame `/r/[slug]`;
- não rode cleanup;
- documente IDs criados;
- limpe `SUPABASE_DB_PASSWORD` ao final;
- gere relatório final com todos os IDs do fixture.

## 12. Critérios para reprovar criação futura

Reprovar criação futura se:

- alvo não for `kyct...gilp`;
- `SUPABASE_DB_PASSWORD` não puder ser limpa;
- algum item canônico já existir de forma ambígua;
- houver resíduo do prefixo novo;
- houver risco de tocar cliente real;
- for necessário usar tenant real de cliente;
- for necessário usar WhatsApp real de cliente;
- qualquer SQL amplo for necessário;
- qualquer endpoint for chamado;
- `/api/receipt` for chamado;
- `/r/[slug]` for chamado;
- cleanup for executado no mesmo passo.

## 13. O que continua bloqueado

Continuam bloqueados:

- `/api/receipt`;
- `/api/sale`;
- `/api/webhooks/sale`;
- `/r/[slug]`;
- endpoint real;
- smoke real;
- cleanup operacional;
- worker manual;
- criação de order;
- criação de `tracking_events`;
- criação de `decision_jobs` via receipt;
- uso de cliente real;
- uso de tenant real de cliente;
- uso de número WhatsApp real de cliente;
- service role como auth do receipt;
- `execute-controlled`;
- prova de radar/dashboard.

## 14. Decisão E4D-10C

`E4D10C_PERMANENT_TEST_FIXTURE_CONTRACT_APPROVED_NO_WRITES`

## 15. Próxima etapa única

`E4D-10D - criar fixture permanente de teste no banco, sem /api/receipt`

Essa próxima etapa deve ser uma execução controlada de criação do fixture, não smoke real.

## 16. Riscos remanescentes

- A criação futura tocará banco de produção/provável produção.
- O backup disponível é lógico/manual, não gerenciado Supabase.
- `roles.sql` não foi gerado no backup anterior.
- O fixture ainda não existe.
- As queries de precheck devem ser repetidas imediatamente antes de qualquer write.
- Criação de auth/user pode exigir cuidado adicional para não expor senha/token.
- Se o schema real exigir campos adicionais, a etapa futura deve parar e reportar em vez de improvisar.