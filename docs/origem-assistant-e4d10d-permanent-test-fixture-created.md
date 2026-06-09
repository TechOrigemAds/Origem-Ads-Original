# E4D-10D - Permanent Test Fixture Created

## Estado

E4D-10D criou o fixture permanente minimo de banco para o futuro smoke controlado de `/api/receipt`.

Escopo executado:

- banco Supabase producao/provavel producao `Origem Ads MVP`;
- ref auditado `kyct...gilp`;
- SELECTs read-only de precheck;
- uma transacao controlada com INSERTs apenas em tabelas permitidas de fixture;
- SELECTs read-only de post-check;
- nenhum endpoint chamado;
- nenhum `/api/receipt`;
- nenhum `/api/sale`;
- nenhum `/api/webhooks/sale`;
- nenhum `/r/[slug]`;
- nenhum smoke real;
- nenhum cleanup;
- nenhum worker;
- nenhuma migration;
- nenhuma alteracao de codigo;
- nenhuma alteracao de `.env.local`.

## Alvo

Projeto Supabase:

- nome: `Origem Ads MVP`;
- ref mascarado: `kyct...gilp`;
- classificacao: producao/provavel producao.

A senha `SUPABASE_DB_PASSWORD`, se presente na sessao, nao foi registrada em arquivo nem no documento final e deve ser removida ao fim da operacao.

## Prechecks Executados

Foram executados somente SELECTs antes de qualquer write.

Tabelas confirmadas:

- `auth.users`;
- `internal.decision_jobs`;
- `public.orders`;
- `public.sales_sources`;
- `public.tenant_members`;
- `public.tenants`;
- `public.tracking_events`;
- `public.tracking_links`;
- `public.tracking_sessions`;
- `public.users_profile`;
- `public.whatsapp_phone_number_mappings`.

Ausencias canonicas confirmadas antes do write:

- tenant `origem-smoke-whatsapp-receipt`: ausente;
- email `smoke-whatsapp-receipt@origemads.local` em `public.tenants`: ausente;
- tracking link slug `origem-smoke-whatsapp-receipt`: ausente;
- tracking link ref `origem_smoke_whatsapp_receipt`: ausente;
- tracking session `origem_smoke_whatsapp_receipt_trk_01`: ausente;
- short ref `origem_smoke_receipt_01`: ausente;
- sales source `Origem Smoke WhatsApp Receipt`: ausente;
- token lookup key `origem_smoke_whatsapp_receipt`: ausente;
- mapping `phone_number_id = origem_smoke_whatsapp_receipt_phone_01`: ausente;
- mapping `business_account_id = origem_smoke_whatsapp_receipt_business_01`: ausente;
- auth user `smoke-whatsapp-receipt@origemads.local`: ausente.

Residuos com prefixo `origem_smoke_whatsapp_receipt_` antes do write:

| Artefato | Contagem |
| --- | ---: |
| `public.orders` | 0 |
| `public.tracking_events` | 0 |
| `internal.decision_jobs` | 0 |

Constraints reais consultadas:

- `public.sales_sources.source_type` aceita `crm`, `gateway`, `management_system`, `custom`;
- `public.sales_sources.auth_type` aceita `bearer_token`, `hmac_header`, `legacy_query_token`;
- `public.sales_sources.status` aceita `active`, `inactive`, `revoked`;
- `public.sales_sources.health_status` aceita `pending`, `healthy`, `warning`, `error`;
- `public.whatsapp_phone_number_mappings.status` aceita `active`, `inactive`, `revoked`;
- `public.tracking_links.destination_type` aceita `whatsapp`, `url`.

O SQL sugerido foi ajustado de forma conservadora porque `source_type = messaging` e `auth_type = fixture` violariam constraints reais. O fixture criado usa os valores ja permitidos e observados para `whatsapp_assistant`: `source_type = custom`, `auth_type = bearer_token`, `health_status = pending`.

## Writes Executados

Foi executada uma unica transacao com INSERTs apenas nas tabelas permitidas:

- `public.tenants`;
- `public.tracking_links`;
- `public.tracking_sessions`;
- `public.sales_sources`;
- `public.whatsapp_phone_number_mappings`.

Nao houve INSERT em:

- `auth.users`;
- `public.orders`;
- `public.tracking_events`;
- `internal.decision_jobs`.

## IDs Criados

| Objeto | ID |
| --- | --- |
| Tenant | `2a39c8f0-3776-4a46-8fae-505bca58724a` |
| Tracking link | `c02b28b4-1c14-4184-ab82-0f782d3a265d` |
| Tracking session | `5b6d7229-4be5-4adc-9823-c3431f0d83f9` |
| Sales source | `2cac5007-c0fc-44a1-88f9-71ef1b04bfac` |
| WhatsApp mapping | `0a785515-cc00-48d2-b896-b888d8c7d35f` |

Fixture canonico criado:

- tenant name: `origem-smoke-whatsapp-receipt`;
- tenant email: `smoke-whatsapp-receipt@origemads.local`;
- tracking link slug: `origem-smoke-whatsapp-receipt`;
- tracking id: `origem_smoke_whatsapp_receipt_trk_01`;
- short ref: `origem_smoke_receipt_01`;
- sales source provider: `whatsapp_assistant`;
- sales source source type: `custom`;
- sales source status: `active`;
- sales source health status: `pending`;
- sales source auth type: `bearer_token`;
- token lookup key: `origem_smoke_whatsapp_receipt`;
- phone number id: `origem_smoke_whatsapp_receipt_phone_01`;
- business account id: `origem_smoke_whatsapp_receipt_business_01`;
- mapping status: `active`.

## Post-checks Executados

Foram executados apenas SELECTs apos o write.

Resultados:

- tenant encontrado exatamente uma vez;
- tracking link encontrado exatamente uma vez;
- tracking session encontrada exatamente uma vez;
- sales source encontrada exatamente uma vez;
- WhatsApp mapping encontrado exatamente uma vez;
- join de consistencia confirmou todos os artefatos no mesmo tenant `2a39c8f0-3776-4a46-8fae-505bca58724a`;
- `sales_sources.provider = whatsapp_assistant`;
- `sales_sources.status = active`;
- `whatsapp_phone_number_mappings.status = active`.

## Residuos Confirmados

Residuos com prefixo `origem_smoke_whatsapp_receipt_` apos o write:

| Artefato | Contagem |
| --- | ---: |
| `public.orders` | 0 |
| `public.tracking_events` | 0 |
| `internal.decision_jobs` | 0 |

Nenhum artefato de venda foi criado por esta etapa.

## Auth/User

Auth/user ficou pendente.

Motivo:

- `auth.users` nao tinha usuario canonico `smoke-whatsapp-receipt@origemads.local`;
- este prompt proibia inserir manualmente em `auth.users`;
- este prompt proibia criar senha, token ou bearer;
- service role continua proibido como auth do futuro `/api/receipt`.

O fixture de banco foi criado, mas o futuro smoke real segue bloqueado ate existir auth/bearer/session de teste aprovada e vinculada ao tenant de teste.

## Bloqueios Preservados

Continuam bloqueados:

- chamada real de `/api/receipt`;
- chamada real de `/api/sale`;
- chamada real de `/api/webhooks/sale`;
- chamada real de `/r/[slug]`;
- qualquer endpoint real;
- smoke real;
- criacao de `orders`;
- criacao de `tracking_events`;
- criacao de `internal.decision_jobs` via receipt;
- worker/downstream;
- cleanup;
- uso de cliente real;
- uso de tenant real de cliente;
- uso de numero WhatsApp real;
- service role como auth do receipt.

## Decisao E4D-10D

`E4D10D_PERMANENT_TEST_FIXTURE_CREATED_WITH_AUTH_PENDING_NO_RECEIPT`

## Proxima Etapa Unica

`E4D-10E - resolver auth/bearer de teste para fixture permanente, sem /api/receipt`

## Riscos Remanescentes

- auth/bearer/session de teste ainda nao existe ou nao foi vinculada ao tenant;
- o fixture de banco nao prova runtime de `/api/receipt`;
- `health_status = pending` foi usado para refletir fixture sem validacao real de credencial;
- cleanup futuro deve continuar usando filtros fortes por tenant, prefixo e IDs especificos;
- backup/restauracao continuam dependentes do plano operacional ja documentado fora desta etapa.

## Commit

Nao houve commit automatico nesta etapa.
