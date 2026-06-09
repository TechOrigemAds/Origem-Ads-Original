# Auth User de Teste Vinculado ao Fixture - Origem Assistant E4D-10F

## 1. Estado

E4D-10F registra a criação manual do auth user de teste e o vínculo controlado ao fixture permanente de WhatsApp receipt.

Esta etapa foi concluída:

- sem `/api/receipt`;
- sem `/api/sale`;
- sem `/api/webhooks/sale`;
- sem `/r/[slug]`;
- sem endpoint real;
- sem smoke real;
- sem criação de `orders`;
- sem criação de `tracking_events`;
- sem criação de `internal.decision_jobs` via receipt;
- sem cleanup;
- sem worker manual;
- sem token em arquivo;
- sem bearer em arquivo;
- sem senha em arquivo;
- sem service role como auth do receipt;
- sem alteração de código;
- sem alteração de migrations;
- sem alteração de `.env.local`.

## 2. Base herdada

E4D-10D criou o fixture permanente mínimo de banco:

- tenant: `2a39c8f0-3776-4a46-8fae-505bca58724a`;
- tracking link: `c02b28b4-1c14-4184-ab82-0f782d3a265d`;
- tracking session: `5b6d7229-4be5-4adc-9823-c3431f0d83f9`;
- sales source: `2cac5007-c0fc-44a1-88f9-71ef1b04bfac`;
- mapping: `0a785515-cc00-48d2-b896-b888d8c7d35f`.

E4D-10E decidiu a estratégia:

- criar auth user de teste sem registrar senha/token/bearer;
- vincular o usuário ao tenant fixture;
- manter `/api/receipt` bloqueado.

## 3. Auth user criado

Auth user criado manualmente no Supabase Dashboard:

- email: `smoke-whatsapp-receipt@origemads.local`;
- user_id: `4195be7e-01af-4c95-8d44-39df6bf45a0e`;
- email confirmado: sim;
- provider: `email`.

Nenhuma senha foi registrada neste documento.

Nenhum token ou bearer foi registrado neste documento.

## 4. Achado durante o precheck

A criação manual do usuário gerou automaticamente um tenant intermediário:

- tenant autogerado: `76e41fee-9141-420c-a6ea-ae40bda184d4`;
- name: `smoke-whatsapp-receipt`;
- owner_id inicial: `4195be7e-01af-4c95-8d44-39df6bf45a0e`.

Esse tenant autogerado estava vazio:

| Artefato | Count |
| --- | ---: |
| `tracking_links` | 0 |
| `tracking_sessions` | 0 |
| `sales_sources` | 0 |
| `whatsapp_phone_number_mappings` | 0 |
| `orders` | 0 |
| `tracking_events` | 0 |
| `decision_jobs` | 0 |

O usuário inicialmente apontava para o tenant autogerado em:

- `public.users_profile`;
- `public.tenant_members`.

## 5. Correção executada

Foi executada correção controlada para reapontar o auth user ao fixture permanente.

A correção:

- moveu `public.users_profile.tenant_id` para o tenant fixture;
- moveu `public.tenant_members.tenant_id` para o tenant fixture;
- manteve `role = owner`;
- manteve `is_default = true`;
- definiu `public.tenants.owner_id` do fixture tenant como o `user_id`;
- removeu `owner_id` do tenant autogerado vazio;
- não deletou o tenant autogerado;
- não executou cleanup;
- não chamou endpoint.

## 6. Estado final validado

Post-check final do usuário:

| Campo | Valor |
| --- | --- |
| `user_id` | `4195be7e-01af-4c95-8d44-39df6bf45a0e` |
| `profile_tenant_id` | `2a39c8f0-3776-4a46-8fae-505bca58724a` |
| `member_tenant_id` | `2a39c8f0-3776-4a46-8fae-505bca58724a` |
| `role` | `owner` |
| `is_default` | `true` |
| `fixture_owner_id` | `4195be7e-01af-4c95-8d44-39df6bf45a0e` |

Post-check dos tenants:

| Tenant | ID | owner_id |
| --- | --- | --- |
| fixture | `2a39c8f0-3776-4a46-8fae-505bca58724a` | `4195be7e-01af-4c95-8d44-39df6bf45a0e` |
| autogerado vazio | `76e41fee-9141-420c-a6ea-ae40bda184d4` | `null` |

## 7. Resíduos

Prefixo auditado:

`origem_smoke_whatsapp_receipt_`

Resultado final:

| Artefato | Count |
| --- | ---: |
| `orders` | 0 |
| `tracking_events` | 0 |
| `internal.decision_jobs` | 0 |

## 8. Decisão E4D-10F

`E4D10F_TEST_AUTH_USER_LINKED_AFTER_AUTO_TENANT_CORRECTION_NO_BEARER_NO_RECEIPT`

## 9. Próxima etapa única

`E4D-10G - obter bearer/session de teste em sessão efêmera e validar fixture-checker-plan, sem /api/receipt`

## 10. O que continua bloqueado

Continuam bloqueados:

- `/api/receipt`;
- `/api/sale`;
- `/api/webhooks/sale`;
- `/r/[slug]`;
- endpoint real;
- smoke real;
- criação de order via receipt;
- criação de `tracking_events` via receipt;
- criação de `decision_jobs` via receipt;
- cleanup operacional;
- worker manual;
- token em arquivo;
- bearer em arquivo;
- senha em arquivo;
- service role como auth do receipt;
- uso de cliente real;
- uso de tenant real de cliente;
- prova de radar/dashboard.

## 11. Riscos remanescentes

- Bearer/session ainda não foi obtido.
- `/api/receipt` ainda não foi validado em runtime.
- O tenant autogerado vazio permanece no banco com `owner_id = null`; não foi removido por segurança.
- O próximo passo deve evitar registrar bearer/token em qualquer arquivo.
- O primeiro smoke real ainda exige prompt próprio depois do gate de bearer/session.

## 12. Resultado final

E4D-10F concluiu o vínculo de auth de teste ao fixture permanente.

O fixture agora tem:

- estrutura de banco;
- mapping WhatsApp fake/teste;
- sales source `whatsapp_assistant`;
- tracking fixture;
- auth user confirmado;
- vínculo `users_profile`;
- vínculo `tenant_members`.

Ainda não há smoke real.