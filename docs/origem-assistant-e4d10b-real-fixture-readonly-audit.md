# Auditoria Read-only - Fixture Real Existente - Origem Assistant E4D-10B

## 1. Estado

E4D-10B registra a auditoria read-only ja executada manualmente no Supabase producao/provavel producao `Origem Ads MVP`.

Esta etapa documental foi produzida:

- com SELECTs executados manualmente antes deste prompt;
- sem novos SELECTs neste prompt;
- sem Supabase neste prompt;
- sem SQL neste prompt;
- sem writes;
- sem endpoint;
- sem `/api/receipt`;
- sem `/api/sale`;
- sem `/api/webhooks/sale`;
- sem `/r/[slug]`;
- sem fixture criado;
- sem cleanup;
- sem worker;
- sem smoke real;
- sem alteracao de codigo;
- sem alteracao de migrations;
- sem alteracao de `.env.local`;
- sem commit automatico.

Segundo o operador, a auditoria manual usou apenas `supabase db query --linked` com SELECTs read-only e depois removeu `SUPABASE_DB_PASSWORD`.

## 2. Alvo auditado

- Projeto: `Origem Ads MVP`.
- Ref mascarado: `kyct...gilp`.
- Classificacao: producao/provavel producao.
- Homolog parcial `fpzk...hvus`: nao foi o alvo desta auditoria.
- Senha temporaria: removida apos a auditoria manual; nao registrada neste documento; nao salva em arquivo.

## 3. Tabelas e colunas encontradas

### Tabelas encontradas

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

### Ausencia aceitavel

- `public.profiles` nao existe.
- Isso e aceitavel neste contexto porque `public.users_profile` existe e e uma das fontes usadas pelo contrato de auth/tenant.

### Colunas relevantes confirmadas

- `internal.decision_jobs.source_event_id text nullable`;
- `public.orders.external_order_id`;
- `public.orders.order_id`;
- `public.orders.tracking_id`;
- `public.tracking_events.external_id`;
- `public.tracking_events.unique_external_id`;
- `public.tracking_events.provider`;
- `public.tracking_events.event_type`;
- `public.tracking_links.slug`;
- `public.tracking_sessions.tracking_id`;
- `public.tracking_sessions.short_ref`;
- `public.sales_sources.provider`;
- `public.sales_sources.status`;
- `public.whatsapp_phone_number_mappings.phone_number_id`;
- `public.whatsapp_phone_number_mappings.business_account_id`;
- `public.whatsapp_phone_number_mappings.status`.

## 4. Resultado por area

### Tenant

Foram encontrados varios tenants antigos com nomes `smoke.*`, incluindo:

- `smoke.spine.*`;
- `smoke.wa-source-a.*`;
- `smoke.wa-source-b.*`;
- `smoke.sales.sources.*`;
- `smoke.verify.sales.source.token.*`.

Nao foi encontrado tenant canonico `origem-smoke-whatsapp-receipt`.

Veredito: ha pecas antigas de smoke, mas nao ha tenant unico e aprovado para WhatsApp receipt.

### Auth/users

Foram encontrados usuarios em `auth.users` com emails mascarados como:

- `s***@origemads.local`;
- `a***@origemads.local`.

Tambem existem usuarios/perfis de smoke antigos em `public.users_profile`.

Veredito: ha candidatos antigos, mas isso nao comprova auth fixture aprovada para WhatsApp receipt.

### Membership/profile

A consulta em `public.tenant_members` por termos de smoke nao retornou resultado aparente.

`public.users_profile` retornou varios perfis antigos de smoke.

Veredito: nao ha vinculo canonico user -> tenant para `origem-smoke-whatsapp-receipt`.

### Tracking links

`public.tracking_links` tem varios links:

- `smoke-radar-*`;
- `teste-stripe-*`.

Veredito: parecem artefatos de outras frentes, nao tracking fixture aprovado para WhatsApp receipt.

### Tracking sessions

`public.tracking_sessions` tem alguns registros `trk_smoke_*`.

Veredito: registros antigos existem, mas nao formam conjunto aprovado com tenant, sales source e mapping desta frente.

### Sales sources

Foram encontrados varios `public.sales_sources` com `provider = 'whatsapp_assistant'`.

Achados:

- muitos estao `revoked`;
- ha pelo menos um `whatsapp_assistant active`;
- o ativo pertence a tenant antigo de smoke;
- nao ha ligacao confirmada com mapping reutilizavel para esta frente.

Veredito: existe peca parcial antiga, mas nao fixture completo reutilizavel.

### WhatsApp mappings

A busca em `public.whatsapp_phone_number_mappings` por `origem`, `smoke`, `test`, `teste`, `whatsapp`, `receipt` e `fake` nao retornou candidato.

Veredito: este e o maior bloqueio. Nao ha mapping WhatsApp fake/teste reutilizavel.

## 5. Residuos por prefixo

Prefixo auditado:

`origem_smoke_whatsapp_receipt_`

Resultados informados:

| Artefato | Resultado |
| --- | ---: |
| `public.orders` | 0 |
| `public.tracking_events` | 0 |
| `internal.decision_jobs.source_event_id` | 0 |

Query por tenant canonico `origem-smoke-whatsapp-receipt` nao retornou resultado.

## 6. Veredito de reutilizacao

Fixture completo reutilizavel: NAO.

Fixture parcial: SIM, apenas pecas antigas e nao aprovadas para esta frente.

Uso para smoke real: BLOQUEADO.

Motivo:

- nao existe tenant canonico `origem-smoke-whatsapp-receipt`;
- nao existe mapping WhatsApp fake/teste candidato;
- tracking, users e sales sources antigos nao formam conjunto aprovado;
- nao ha residuos com o prefixo novo;
- reutilizar pecas antigas poderia misturar frentes e enfraquecer o cleanup.

## 7. Respostas obrigatorias

1. Existe tenant candidato de teste? Sim, existem tenants antigos de smoke.
2. Existe tenant especifico para `origem-smoke-whatsapp-receipt`? Nao.
3. Existe user/auth de teste candidato? Sim, existem usuarios antigos mascarados de smoke, mas nao canonicos para esta frente.
4. Existe vinculo user -> tenant candidato? Nao comprovado para o fixture canonico; `tenant_members` nao retornou resultado aparente por termos de smoke.
5. Existe tracking_link candidato? Parcialmente, ha links antigos `smoke-radar-*` e `teste-stripe-*`, nao aprovados para esta frente.
6. Existe tracking_session candidato? Parcialmente, ha `trk_smoke_*`, nao aprovado como conjunto.
7. Existe sales_source `whatsapp_assistant`? Sim, existem varios; muitos `revoked` e pelo menos um `active` antigo.
8. Existe whatsapp_phone_number_mapping candidato? Nao.
9. Existe residuo de `orders` com prefixo? Nao, resultado `0`.
10. Existe residuo de `tracking_events` com prefixo? Nao, resultado `0`.
11. Existe residuo de `decision_jobs.source_event_id` com prefixo? Nao, resultado `0`.
12. Da para reutilizar fixture existente com seguranca? Nao.
13. Se nao da, qual fixture precisa ser criado em etapa futura? Fixture permanente de teste com tenant canonico, auth vinculada, tracking fixture, `sales_source whatsapp_assistant active` e WhatsApp mapping fake/teste.
14. Proxima etapa deve ser criar fixture permanente ou implementar creator plan-only? Contratar a criacao do fixture permanente antes de escrever no banco.
15. Smoke real pode ser liberado agora? Nao.

## 8. Decisao E4D-10B

`E4D10B_NO_SAFE_FIXTURE_FOUND_CREATE_PERMANENT_TEST_FIXTURE_NEXT`

## 9. Proxima etapa unica

`E4D-10C - contrato para criar fixture permanente de teste no banco, sem /api/receipt`

## 10. Bloqueios preservados

Continuam bloqueados:

- `/api/receipt`;
- `/api/sale`;
- `/api/webhooks/sale`;
- `/r/[slug]`;
- endpoint real;
- criacao de fixture;
- cleanup;
- smoke real;
- worker manual;
- cliente real;
- tenant real de cliente;
- service role como auth do receipt;
- SQL de alteracao sem prompt proprio;
- reutilizar fixture incompleto.

## 11. Riscos remanescentes

- A auditoria foi executada manualmente fora deste prompt; este documento registra resultados informados pelo operador.
- Pecas antigas de smoke existem e podem confundir se forem reutilizadas sem contrato.
- Ainda nao existe fixture completo, canonico e limpo para WhatsApp receipt.
- A proxima etapa exigira contrato proprio antes de qualquer write.
- Backup anterior segue logico/manual, nao gerenciado Supabase.

