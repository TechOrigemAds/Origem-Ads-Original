# Preflight - Fixture Real de Teste no Banco - Origem Assistant E4D-10A

## 1. Estado

E4D-10A e preflight documental para decidir como obter fixture real de teste no banco antes do primeiro smoke controlado de `/api/receipt`.

Este registro foi produzido:

- sem `/api/receipt`;
- sem `/api/sale`;
- sem `/api/webhooks/sale`;
- sem `/r/[slug]`;
- sem endpoint real;
- sem Supabase remoto;
- sem SQL;
- sem criar tenant;
- sem criar usuario;
- sem criar tracking link/session;
- sem criar sales source;
- sem criar WhatsApp mapping;
- sem criar order;
- sem criar `tracking_events`;
- sem criar `decision_jobs`;
- sem cleanup;
- sem worker;
- sem migration;
- sem alteracao de codigo;
- sem alteracao de `.env.local`;
- sem liberar smoke real.

## 2. Base herdada

E4D-9BG fechou o gate documental:

`E4D9BG_FIXTURE_CHECKER_PLAN_GATE_APPROVED_NO_ENDPOINT_NO_WRITES`

Base pronta herdada:

- `internal.decision_jobs.source_event_id` existe e e nullable;
- os indices de `source_event_id` existem;
- `public.enqueue_decision_job(p_tenant_id uuid, p_source_event_id text default null)` existe;
- `/api/receipt` passa `p_source_event_id` quando existe `external_order_id`;
- fallback UUID legado nao vira `source_event_id`;
- `fixture-checker-plan` existe, e plan-only, local e zero-write;
- `execute-controlled` continua bloqueado.

O backup anterior do apply foi logico/manual. `schema.sql` e `data.sql` foram gerados fora do repo; `roles.sql` falhou/ficou zerado. Isso nao libera write real sem prompt proprio.

## 3. Diagnostico de fixture atual

### Tenant

Existe `docs/test-tenants.md`, mas ele documenta tenants de smoke preview, nao fixture canonico para WhatsApp receipt. Portanto, nao ha tenant real aprovado para E4D-10A.

Evidencia local:

- `docs/test-tenants.md` lista `smoke_preview_*`;
- E4D-9 e E4D-9A registram tenant de receipt como bloqueado;
- nao ha documento local que fixe tenant `origem_smoke_whatsapp_receipt_*`.

### Auth/user

Nao ha usuario/auth/bearer/session de teste aprovado para este smoke.

`lib/api-auth.ts` mostra que `/api/receipt` usa bearer e resolve tenant por:

- `users_profile.tenant_id`;
- `tenants.owner_id`;
- `tenant_members(tenant_id, user_id)`;
- fallback legado `user_tenants`.

Service role nao pode ser usado como auth do `/api/receipt`.

### Tracking

Nao ha `tracking_link`/`tracking_session` aprovado para este smoke.

`app/r/[slug]/route.ts` cria `tracking_sessions` e tenta `click_events`; tambem pode criar `ads` fallback se o link nao tiver `ad_id`. Portanto, usar `/r/[slug]` para preparar fixture e write real e exige prompt proprio.

### Sales source

Nao ha `sales_source` `whatsapp_assistant` de teste aprovado para este smoke.

Migrations e rotas confirmam que `public.sales_sources` existe e tem `provider`, `status`, `tenant_id` e RLS/policies sensiveis. O fixture futuro deve ser marcado como smoke e pertencer ao tenant de teste.

### WhatsApp mapping

Nao ha `whatsapp_phone_number_mapping` de teste aprovado.

`20260602155606_create_whatsapp_phone_number_mappings.sql` define:

- `phone_number_id`;
- `business_account_id`;
- `tenant_id`;
- `sales_source_id`;
- `status`;
- constraint de tenant match entre mapping e sales source;
- RLS e permissao de service role.

O `phone_number_id` deve ser claramente fake/teste e nao pode representar numero real de cliente.

### Cleanup

Cleanup segue documental. E4D-9A e E4D-9BG definem filtros, mas nao ha execucao nem script de cleanup real autorizado.

## 4. Respostas obrigatorias

1. Existe tenant de teste ja documentado? Sim para smoke preview; nao para WhatsApp receipt.
2. Se existe, qual e a evidencia local/documental? `docs/test-tenants.md` lista tenants `smoke_preview_*`, mas nao autoriza esta frente.
3. Se nao existe, qual e a estrategia mais segura para criar um tenant de smoke? Criar fixture permanente dedicado, com nome/slug `origem_smoke_whatsapp_receipt_*`, somente em prompt futuro e apos auditoria read-only.
4. Esse tenant deve ser permanente de teste ou temporario? Permanente de teste, para reduzir repeticao de writes estruturais e facilitar auditoria.
5. Como provar que ele nao e cliente real? Nome/slug/email/dominio de smoke, ausencia de ativos reais, tenant isolado, mappings fake, prefixos fixos e snapshot read-only antes/depois.
6. Existe usuario/auth de teste vinculado a esse tenant? Nao comprovado localmente.
7. Como validar o vinculo user -> tenant sem usar service role como auth do `/api/receipt`? Por query read-only em `users_profile`, `tenant_members`, `tenants.owner_id` ou `user_tenants`, e depois por bearer de usuario real de teste no prompt de execucao.
8. Existe tracking_link de teste? Nao comprovado.
9. Existe tracking_session de teste? Nao comprovado.
10. O tracking deve ser criado via `/r/[slug]` em etapa futura ou via fixture direto? Preferir fixture direto em etapa propria para evitar side effects de `/r/[slug]`; se `/r/[slug]` for usado, deve ter prompt proprio porque cria session/click e pode criar `ads` fallback.
11. Existe sales_source `whatsapp_assistant` de teste? Nao comprovado.
12. Existe whatsapp_phone_number_mapping de teste? Nao comprovado.
13. Qual `phone_number_id` falso/teste deve ser usado? Sugerido: `phone-test-smoke-origem-receipt-001`.
14. Qual `business_account_id` falso/teste deve ser usado ou `none`? Sugerido: `none`, salvo se a auditoria futura exigir valor fake.
15. Qual `external_order_id` deterministico sera usado? `origem_smoke_whatsapp_receipt_whatsapp:phone-test-smoke-origem-receipt-001:none:message-smoke-origem-receipt-001:{tracking_id_or_short_ref}`.
16. Quais checks read-only seriam necessarios antes de criar fixture? Tenant, auth, membership, tracking link/session, sales source, mapping e residuos em `orders`, `tracking_events`, `internal.decision_jobs`.
17. Quais writes seriam necessarios em etapa futura para criar fixture? Possivelmente tenant, auth/user, membership, ad/link/session, sales source e mapping.
18. Quais desses writes sao aceitaveis e quais sao proibidos? Aceitaveis apenas em prompt proprio, com fixture marcado. Proibido cliente real, service role como auth do receipt, writes por endpoint real e qualquer cleanup amplo.
19. Qual cleanup seria necessario se o fixture for temporario? Remover todos os artefatos por IDs capturados e prefixos, com snapshot; risco maior.
20. Qual cleanup seria necessario se o fixture for permanente de teste? Limpar apenas residuos de smoke (`orders`, `tracking_events`, `decision_jobs`, sessions transitórias), preservando tenant/user/link/source/mapping fixture.
21. O primeiro smoke deve usar producao/provavel producao ou ainda tentar Homolog? Homolog e mais seguro para ensaio, mas nao prova producao. Para o primeiro fixture real do fluxo de producao-provavel, usar producao/provavel producao somente apos auditoria read-only e prompt proprio.
22. O backup logico manual atual e suficiente para esta etapa futura? Para este preflight sem writes, sim. Para writes futuros, e ressalva: nao equivale a backup gerenciado Supabase e exige aceitacao explicita.
23. O `fixture-checker-plan` ja cobre os parametros necessarios? Sim para planejar e validar consistencia local; nao prova existencia real no banco.
24. O proximo passo deve ser criar fixture, implementar creator plan-only, ou rodar checker contra dados reais? Proximo passo unico recomendado: read-only audit do banco para fixture existente, sem writes.

## 5. Estrategias avaliadas

| Opcao | Estrategia | Pros | Contras | Veredito |
| --- | --- | --- | --- | --- |
| A | Fixture permanente de teste em producao/provavel producao | Melhor rastreabilidade recorrente; menos writes repetidos; cleanup foca residuos de smoke | Requer criacao cuidadosa em banco sensivel | Recomendada como alvo futuro, apos auditoria read-only |
| B | Fixture temporario de smoke em producao/provavel producao | Teoricamente removivel por completo | Mais writes; cleanup mais perigoso; risco de residuos/ambiguidade | Rejeitada por ora |
| C | Homolog limpo antes de qualquer fixture real | Menor risco operacional | Nao prova producao e historico de homolog ja exigiu cadeia/replay | Fallback, nao estrategia principal desta frente |
| D | Bloquear ate Supabase Pro/backup gerenciado | Reduz risco de restore | Paralisa evolucao; nao resolve fixture/checker | Nao escolhida, mas backup gerenciado segue ressalva |
| E | Auditoria read-only de fixture existente antes de qualquer write | Menor risco imediato; evita criar duplicado | Ainda nao cria fixture; exige etapa propria | Escolhida como proximo passo imediato |

## 6. Estrategia escolhida

Estrategia operacional escolhida:

1. executar E4D-10B como auditoria read-only do banco para fixture existente;
2. se nao existir fixture seguro, criar em etapa posterior um fixture permanente de teste em producao/provavel producao;
3. manter Homolog como fallback de ensaio, nao como prova final do ambiente real;
4. manter smoke real bloqueado ate fixture, checker read-only, cleanup/rollback e prompt proprio de execucao.

Racional: a menor acao segura agora e confirmar se ja existe fixture reaproveitavel antes de criar qualquer dado. Se fixture precisar ser criado, a forma mais controlavel e permanente de teste, com marcador forte e cleanup limitado a residuos de smoke.

## 7. Contrato do fixture futuro

### Tenant

- nome sugerido: `Origem Smoke WhatsApp Receipt`;
- slug sugerido: `origem-smoke-whatsapp-receipt`;
- marcador obrigatorio: `origem_smoke_whatsapp_receipt_`;
- tipo: permanente de teste;
- regra: nao usar cliente real, dominio real de cliente, campanhas reais, mapping real ou numero real.

### Auth/user

- usuario sugerido: `origem-smoke-whatsapp-receipt@origemads.test` ou equivalente de teste;
- vinculo: `tenant_members`, `users_profile`, `tenants.owner_id` ou `user_tenants`, conforme contrato real do ambiente;
- bearer/session futuro: obtido por login de usuario de teste, nunca service role;
- proibicao: service role nao pode ser auth do `/api/receipt`.

### Tracking

- `tracking_link` sugerido: slug `origem-smoke-whatsapp-receipt-link`;
- `tracking_session`: criada ou selecionada em prompt proprio;
- `tracking_id`/`short_ref`: devem pertencer ao tenant fixture;
- tenant match obrigatorio;
- evitar `/r/[slug]` ate haver prompt que aceite os writes de session/click/ad fallback.

### Sales source

- `provider`: `whatsapp_assistant`;
- `status`: `active`;
- tenant: tenant fixture;
- nome/label sugerido: `origem_smoke_whatsapp_receipt_sales_source`;
- deve ser marcado como fixture.

### WhatsApp mapping

- `phone_number_id`: `phone-test-smoke-origem-receipt-001`;
- `business_account_id`: `none` ou valor fake `business-test-smoke-origem-receipt-001`;
- `sales_source_id`: sales source fixture;
- tenant: tenant fixture;
- `status`: `active`.

### Receipt payload futuro

- `amount`: valor baixo e fixo, sugerido `123.45`;
- `currency`: `BRL`;
- `external_order_id`: deterministico no formato contratado;
- `tracking_id` ou `short_ref`: de tracking session validada;
- metadata minima de smoke, sem dado real de cliente.

## 8. Identificadores

Prefixo:

`origem_smoke_whatsapp_receipt_`

Formato:

`origem_smoke_whatsapp_receipt_whatsapp:{phone_number_id}:{business_account_id_or_none}:{message_id_or_provider_event_id}:{tracking_id_or_short_ref}`

Exemplo planejado:

`origem_smoke_whatsapp_receipt_whatsapp:phone-test-smoke-origem-receipt-001:none:message-smoke-origem-receipt-001:{tracking_id_or_short_ref}`

Regras:

- sem UUID;
- sem timestamp;
- sem texto livre;
- sem `messages[].from`;
- sem tenant publico;
- `expectedSourceEventId === externalOrderId`.

## 9. Checks read-only futuros

Nao executados neste prompt. Queries/checks necessarios para E4D-10B:

```sql
-- tenant fixture existe/nao existe
select id, name, slug
from public.tenants
where slug = 'origem-smoke-whatsapp-receipt'
   or name ilike '%smoke%whatsapp%receipt%';

-- user/auth e vinculo tenant
select user_id, tenant_id
from public.users_profile
where tenant_id = :tenant_id;

select user_id, tenant_id, role
from public.tenant_members
where tenant_id = :tenant_id;

select id, owner_id
from public.tenants
where id = :tenant_id;

-- tracking fixture
select id, tenant_id, slug, ad_id, active, destination_type
from public.tracking_links
where tenant_id = :tenant_id
  and slug like 'origem-smoke-whatsapp-receipt%';

select id, tenant_id, tracking_id, short_ref, ad_id, expires_at
from public.tracking_sessions
where tenant_id = :tenant_id
  and (tracking_id = :tracking_id or short_ref = :short_ref);

-- sales source e mapping
select id, tenant_id, provider, status, name
from public.sales_sources
where tenant_id = :tenant_id
  and provider = 'whatsapp_assistant';

select id, tenant_id, sales_source_id, phone_number_id, business_account_id, status
from public.whatsapp_phone_number_mappings
where phone_number_id = 'phone-test-smoke-origem-receipt-001';

-- residuos
select count(*) from public.orders
where tenant_id = :tenant_id
  and (order_id like 'origem_smoke_whatsapp_receipt_%'
       or external_order_id like 'origem_smoke_whatsapp_receipt_%');

select count(*) from public.tracking_events
where tenant_id = :tenant_id
  and (unique_external_id like 'origem_smoke_whatsapp_receipt_%'
       or external_id like 'origem_smoke_whatsapp_receipt_%');

select count(*) from internal.decision_jobs
where tenant_id = :tenant_id
  and source_event_id like 'origem_smoke_whatsapp_receipt_%';
```

## 10. Writes futuros necessarios

| Objeto | Tabela/rota possivel | Finalidade | Risco | Permitido em etapa futura? | Cleanup necessario |
| --- | --- | --- | --- | --- | --- |
| Tenant fixture | `public.tenants` ou fluxo canonico de signup | Isolar smoke | Alto se parecer cliente real | Sim, prompt proprio | Permanente: preservar; temporario: remover com snapshot |
| Auth/user | Supabase Auth + vinculo local | Bearer real de teste | Alto por auth | Sim, prompt proprio | Permanente: preservar ou desativar explicitamente |
| Membership/profile | `tenant_members`/`users_profile` | Resolver tenant server-side | Alto se cross-tenant | Sim, prompt proprio | Preservar se fixture permanente |
| Tracking link | `tracking_links` ou rota autenticada | Gerar sessao rastreavel | Medio/alto | Sim, prompt proprio | Preservar se fixture permanente |
| Tracking session | `tracking_sessions` ou `/r/[slug]` | Referencia do receipt | Medio; `/r` tambem pode criar click/ad fallback | Sim, prompt proprio | Limpar sessoes de smoke por ID/prefixo |
| Sales source | `sales_sources` | Fonte WhatsApp fixture | Medio; RLS/grants | Sim, prompt proprio | Preservar se fixture permanente |
| WhatsApp mapping | `whatsapp_phone_number_mappings` | Resolver phone/source | Medio; phone real proibido | Sim, prompt proprio | Preservar se fixture permanente |
| Order/event/job | `/api/receipt` | Smoke real | Alto; escreve pipeline | Nao nesta etapa | Cleanup especifico por IDs/prefixo |

Writes proibidos sem contrato proprio:

- writes em cliente real;
- tenant real de cliente;
- numero WhatsApp real de cliente;
- service role como auth do receipt;
- endpoint real sem prompt proprio;
- cleanup por tenant isolado;
- cleanup por timestamp isolado;
- `TRUNCATE`, cascade ou delete amplo.

## 11. Cleanup/rollback futuro

### Fixture permanente

Preservar:

- tenant fixture;
- usuario fixture;
- membership/profile fixture;
- tracking link fixture;
- sales source fixture;
- WhatsApp mapping fixture.

Limpar apenas residuos transientes:

- `orders` por `tenant_id + tracking_id + order_id/external_order_id` com prefixo;
- `tracking_events` por `tenant_id + tracking_id + unique_external_id/external_id + provider='receipt' + event_type='sale'`;
- `internal.decision_jobs` por `tenant_id + source_event_id + id/status`;
- `tracking_sessions` criadas para o smoke, se nao forem parte permanente do fixture;
- `click_events` apenas se criados pela etapa de tracking e com IDs capturados.

### Fixture temporario

Exige cleanup completo por IDs capturados e snapshot antes/depois. Esta opcao fica rejeitada por ora porque amplia risco de delete e dependencia de cleanup perfeito.

### Criterios de parada

Parar se:

- qualquer filtro retornar mais linhas que o esperado;
- aparecer dado sem prefixo de smoke;
- tenant/auth/mapping nao baterem;
- houver artefato de cliente real;
- worker/downstream criar objeto nao contratado;
- backup/restore nao estiver aceito no prompt de write futuro.

## 12. Decisao

`E4D10A_REAL_FIXTURE_PREFLIGHT_APPROVED_NO_EXECUTION`

Decisao operacional:

- smoke real continua bloqueado;
- nenhum fixture sera criado ainda;
- proximo passo deve auditar read-only o banco para descobrir fixture existente ou confirmar ausencia;
- se fixture nao existir, a estrategia futura preferida e fixture permanente de teste em producao/provavel producao, com prompt proprio e writes minimos.

## 13. Proxima etapa unica

`E4D-10B - read-only audit do banco para fixture existente, sem writes`

Essa etapa deve apenas consultar estado real do banco, sem `/api/receipt`, sem endpoint, sem SQL de alteracao e sem criar dados.
