# Contrato - Fixture + Checker/Cleanup do Smoke Controlado /api/receipt - Origem Assistant E4D-9A

## 1. Estado

E4D-9A e contrato documental operacional. Esta etapa nao executa smoke, nao chama endpoint, nao executa SQL, nao chama Supabase remoto, nao cria dados reais, nao altera runtime, nao altera migrations, nao altera schema, nao altera `.env.local` e nao libera producao.

Explicitamente fora de escopo:

- sem `/api/receipt`;
- sem `/api/sale`;
- sem `/api/webhooks/sale`;
- sem `/r/[slug]`;
- sem order;
- sem `tracking_events`;
- sem `decision_jobs`;
- sem worker manual;
- sem cleanup operacional;
- sem smoke real.

## 2. Base herdada

E4D-8G registrou que `internal.decision_jobs.source_event_id` foi aplicado, que a coluna e `text null`, que os indices de lookup/correlacao existem e que a RPC `public.enqueue_decision_job(p_tenant_id uuid, p_source_event_id text default null)` esta disponivel.

E4D-8 tambem registrou que `/api/receipt` passa `p_source_event_id` somente quando existe `external_order_id` deterministico. O fallback legado com UUID permanece `null` para `source_event_id`.

E4D-9 decidiu `BLOCKED_PENDING_TEST_TENANT_AUTH_CLEANUP_AND_EXECUTE_CONTROLLED_SCRIPT`. `plan-only` e `dry-run-local` existem e preservam zero writes. `execute-controlled` continua bloqueado.

O apply anterior teve backup logico/manual com `schema.sql` e `data.sql`; `roles.sql` falhou/ficou zerado. Isso nao autoriza smoke real sem novo prompt.

## 3. Fixture minimo

### Tenant de teste

Status: bloqueado para execucao.

O tenant de smoke ainda nao esta fixado neste contrato porque o repo nao traz fixture canonico aprovado para esta frente. A etapa futura deve criar ou selecionar um tenant dedicado com nome/slug inequivoco de smoke, preferencialmente com prefixo `origem_smoke_whatsapp_receipt_`.

Prova obrigatoria de que nao e cliente real:

- nome/slug/email/dominio marcados como smoke/teste;
- ausencia de ativos reais de cliente;
- ausencia de campanhas, fontes e mappings reais de cliente;
- isolamento por `tenant_id`;
- snapshot pre-smoke com zero residuos do prefixo.

### Auth de teste

Status: bloqueado para execucao.

A chamada futura de `/api/receipt` deve usar bearer/session de usuario de teste vinculado ao tenant de smoke. Service role nao pode ser usado como auth da rota.

Prova de vinculo com tenant:

- `users_profile.tenant_id`, ou
- `tenant_members(tenant_id, user_id)`, ou
- owner/lookup canonico aceito por `requireTenantContext`.

### Tracking

Status: parcial/bloqueado para execucao.

O fixture futuro deve ter `tracking_link` de smoke com slug/prefixo controlado e `tracking_session` do mesmo tenant. A sessao pode ser criada por caminho controlado futuro, mas chamar `/r/[slug]` nao faz parte deste contrato.

O `tracking_id` ou `short_ref` usado no payload deve vir de `tracking_sessions` validada no tenant de teste. `short_ref` sozinho nao basta sem prova da sessao.

### Sales source

Status: bloqueado para execucao.

O fixture futuro deve usar `sales_sources` de teste com:

- `provider = 'whatsapp_assistant'`;
- tenant igual ao tenant de smoke;
- status ativo;
- prova de fixture, nao cliente real.

### WhatsApp mapping

Status: bloqueado para execucao.

O fixture futuro deve usar `whatsapp_phone_number_mappings` de teste com:

- `phone_number_id` de teste;
- `business_account_id` de teste ou `none`;
- tenant igual ao tenant de smoke;
- `sales_source_id` da fonte de smoke;
- status ativo;
- prova de que nao representa numero real de cliente.

### Receipt payload futuro

Status: parcial/bloqueado para execucao.

Campos contratados para o payload futuro:

- `amount`: valor fixo pequeno definido no prompt de execucao;
- `currency`: `BRL`, salvo contrato contrario;
- `tracking_id` ou `short_ref`: da sessao validada;
- `external_order_id`: deterministico, com prefixo contratado;
- `metadata`: minima, identificando smoke sem dado real de cliente.

## 4. Identificadores

Prefixo obrigatorio:

`origem_smoke_whatsapp_receipt_`

Formato de `external_order_id`:

`origem_smoke_whatsapp_receipt_whatsapp:{phone_number_id}:{business_account_id_or_none}:{message_id_or_provider_event_id}:{tracking_id_or_short_ref}`

Regras:

- nao usar UUID novo;
- nao usar timestamp de processamento;
- nao usar texto livre;
- nao usar `messages[].from`;
- nao usar tenant publico;
- nao usar `short_ref` sozinho sem tracking/session validada;
- o valor precisa ser estavel entre replay 1 e replay 2;
- `p_source_event_id` esperado deve ser igual ao `external_order_id` deterministico.

## 5. Checker pre

Antes de qualquer `/api/receipt`, o checker futuro deve confirmar:

1. alvo operacional explicitamente autorizado;
2. git limpo e branch esperada;
3. tenant de teste inequivoco;
4. bearer/session de usuario de teste vinculado ao tenant;
5. `tracking_link` de smoke e `tracking_session` do mesmo tenant;
6. `tracking_id` ou `short_ref` valido e nao expirado;
7. `sales_source` de teste com `provider = 'whatsapp_assistant'`;
8. `whatsapp_phone_number_mapping` de teste ativo e coerente com a fonte;
9. `external_order_id` calculado no formato contratado;
10. ausencia de residuos com o mesmo prefixo;
11. `orders` sem `order_id`/`external_order_id` esperado para o tenant;
12. `tracking_events` sem `unique_external_id`/`external_id` esperado para tenant e tracking;
13. `internal.decision_jobs` sem `source_event_id` esperado para o tenant;
14. backup/risco operacional aceitos em prompt proprio;
15. nenhum endpoint chamado ainda.

O checker deve parar se qualquer item falhar.

## 6. Checker post

Depois do smoke futuro, o checker deve confirmar:

1. exatamente um `tracking_events` esperado, ou idempotencia equivalente documentada;
2. exatamente uma `orders` esperada, ou idempotencia equivalente documentada;
3. `internal.decision_jobs.source_event_id` igual ao `external_order_id`;
4. replay com o mesmo `external_order_id` nao duplica order;
5. replay nao duplica `tracking_events` de forma indevida;
6. mismatch cross-tenant bloqueia sem writes fora do tenant esperado;
7. nenhum artefato fora do tenant/prefixo;
8. nenhum dado de cliente real afetado;
9. id/status do job registrado para auditoria;
10. dashboard/radar/attribution nao tratados como validados por este smoke.

## 7. Cleanup/rollback

Cleanup so pode ser executado em prompt proprio e com snapshot antes/depois.

Filtros minimos por artefato:

### `orders`

- `tenant_id`;
- `tracking_id`;
- `order_id` ou `external_order_id` com prefixo `origem_smoke_whatsapp_receipt_`;
- snapshot antes/depois.

### `tracking_events`

- `tenant_id`;
- `tracking_id`;
- `unique_external_id` ou `external_id` com prefixo;
- `provider = 'receipt'`;
- `event_type = 'sale'`.

### `internal.decision_jobs`

- `tenant_id`;
- `source_event_id` com prefixo;
- `status`;
- id do job;
- nunca deletar por tenant isolado.

### `tracking_sessions`

- `tenant_id`;
- `tracking_id` ou `short_ref`;
- prova de que foi criada pelo smoke.

### `tracking_links`

- `tenant_id`;
- slug com prefixo de smoke;
- prova de fixture exclusiva.

### `whatsapp_phone_number_mappings`

- `tenant_id`;
- `phone_number_id` de teste;
- `sales_source_id` de teste;
- status;
- prova de fixture.

### `sales_sources`

- `tenant_id`;
- provider;
- id;
- prova de fixture.

Proibicoes:

- sem `TRUNCATE`;
- sem delete por tenant isolado;
- sem delete por timestamp isolado;
- sem cascade nao auditado;
- sem cleanup em producao sem prompt proprio;
- sem limpar dado de cliente real;
- se qualquer filtro for incerto, parar.

O cleanup deve parar se a query retornar mais linhas que o esperado, se houver dado sem prefixo, se o tenant/auth nao bater, se o worker/downstream tiver produzido artefato nao contratado ou se qualquer snapshot estiver ambiguo.

## 8. Worker/downstream

Estrategia contratada: observar `decision_jobs` sem acionar worker manual.

O smoke futuro deve validar enqueue/correlacao por `tenant_id + source_event_id`. Ele nao valida attribution, radar, dashboard ou decisao de negocio.

Proibicoes:

- nao rodar worker manual;
- nao assumir que downstream foi validado;
- nao tratar enqueue como prova de radar/dashboard;
- qualquer contencao de worker exige etapa propria.

## 9. Perguntas obrigatorias

1. Qual tenant de teste sera usado? Pendente: tenant dedicado de smoke ainda precisa ser criado ou selecionado.
2. Ele ja existe ou sera criado em etapa futura? Sera criado ou selecionado em etapa futura com prova de fixture.
3. Como provar que nao e tenant real de cliente? Por nome/slug/email/dominio de smoke, ausencia de ativos reais, isolamento por tenant e snapshot zero-residuo.
4. Qual usuario/auth/bearer/session de teste sera usado? Pendente: usuario de teste vinculado ao tenant, nunca service role como auth da rota.
5. Como provar que a auth pertence ao tenant de teste? Por `users_profile`, `tenant_members` ou owner/lookup canonico aceito por `requireTenantContext`.
6. Como criar ou selecionar tracking_link de teste? Em prompt futuro, com slug/prefixo de smoke e tenant match.
7. Como criar ou selecionar tracking_session de teste? Em prompt futuro, por caminho controlado; `/r/[slug]` nao e chamado neste contrato.
8. Qual `tracking_id` ou `short_ref` sera usado? Pendente; deve vir de `tracking_sessions` validada no tenant.
9. Qual `sales_source` de teste sera usado? Pendente; deve ter `provider = 'whatsapp_assistant'` e prova de fixture.
10. Qual `whatsapp_phone_number_mapping` de teste sera usado? Pendente; deve apontar para tenant e sales_source de smoke.
11. Qual `phone_number_id` de teste sera usado? Pendente; deve ser valor de teste, nao numero real de cliente.
12. Qual `business_account_id` sera usado ou `none`? Pendente; usar `none` se nao houver business account de teste dedicado.
13. Qual formato exato de `external_order_id` deterministico sera usado? `origem_smoke_whatsapp_receipt_whatsapp:{phone_number_id}:{business_account_id_or_none}:{message_id_or_provider_event_id}:{tracking_id_or_short_ref}`.
14. Quais objetos podem ser criados pelo smoke futuro? Possivelmente tenant/auth fixture, `tracking_links`, `tracking_sessions`, `click_events`, `sales_sources`, `whatsapp_phone_number_mappings`, `tracking_events`, `orders` e `decision_jobs`.
15. Como checar antes que nao existem residuos do mesmo prefixo? Por contagens pre por tenant, tracking, external id, source_event_id e prefixo.
16. Como checar depois que exatamente os objetos esperados foram criados? Por contagens post e IDs capturados em cada artefato.
17. Como checar `orders`? Por `tenant_id + tracking_id + order_id/external_order_id` com prefixo.
18. Como checar `tracking_events`? Por `tenant_id + tracking_id + unique_external_id/external_id + provider='receipt' + event_type='sale'`.
19. Como checar `decision_jobs.source_event_id`? Por `tenant_id + source_event_id`, registrando id e status do job.
20. Como limpar residuos com filtros seguros? Com filtros compostos por tenant, ids capturados, tracking e prefixo, nunca por tenant ou timestamp isolado.
21. Quando o cleanup deve parar? Em qualquer ambiguidade de filtro, contagem acima do esperado, match com dado real, alvo errado ou artefato downstream nao contratado.
22. O worker/downstream precisa ficar bloqueado, ignorado ou apenas observado? Apenas observado; nao executar worker manual.
23. O `execute-controlled` pode ser implementado depois desse contrato? Sim, depois de checker plan-only de fixture/cleanup; nao neste contrato.
24. O smoke real fica autorizado depois desse contrato ou ainda precisa implementacao/checker? Ainda precisa implementacao/checker e prompt proprio de execucao.

## 10. Matriz de prontidao

| Requisito | Status | Evidencia | Proxima acao |
| --- | --- | --- | --- |
| Schema/RPC `source_event_id` | Pronto | E4D-8G e migration `20260605182004` | Usar em checker |
| `/api/receipt` com `p_source_event_id` | Pronto | commit `b2bf984` | Validar apenas em smoke futuro |
| Prefixo e formato do `external_order_id` | Pronto | Este contrato | Implementar no checker/script |
| Tenant de teste | Bloqueado | Sem fixture canonico aprovado | Criar/selecionar fixture |
| Auth de teste | Bloqueado | Sem bearer/session aprovado | Vincular usuario de teste ao tenant |
| Tracking link/session | Parcial | Fluxo existe; fixture nao fechado | Definir criacao/selecao e cleanup |
| Sales source WhatsApp | Bloqueado | Provider esperado conhecido | Criar/selecionar fixture |
| WhatsApp mapping | Bloqueado | Tabela existe; fixture nao fechado | Criar/selecionar mapping |
| Checker pre/post | Parcial | Contrato definido aqui | Implementar plan-only |
| Cleanup/rollback | Parcial | Filtros definidos aqui | Implementar plano/execucao propria |
| Worker/downstream | Parcial | Observacao contratada | Nao executar manualmente |
| `execute-controlled` | Bloqueado | E4D-9 manteve bloqueado | Implementar somente apos E4D-9B |
| Smoke real | Bloqueado | Sem fixture/checker executavel | Prompt proprio posterior |

## 11. Decisao

`E4D9A_FIXTURE_CHECKER_CLEANUP_CONTRACT_APPROVED_NO_EXECUTION`

## 12. Proxima etapa unica

`E4D-9B - implementar checker plan-only de fixture/cleanup, sem /api/receipt`

## 13. Bloqueios explicitos

Continuam bloqueados:

- producao sem tenant de teste inequivoco;
- cliente real;
- auth incerta;
- tracking/session incerta;
- mapping WhatsApp real de cliente;
- cleanup amplo;
- endpoint real sem prompt proprio;
- `execute-controlled` sem checker;
- UUID fallback como `source_event_id`;
- attribution/radar/dashboard como prova deste smoke.
