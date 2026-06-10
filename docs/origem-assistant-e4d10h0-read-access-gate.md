# E4D-10H0 - Read Access Gate

## Estado

E4D-10H0 registra o gate read-only antes da primeira chamada real de `/api/receipt`.

Este documento foi criado sem chamar endpoint, sem executar SQL, sem usar service role, sem usar anon key, sem usar senha, sem usar bearer, sem registrar segredo, sem alterar permissao, sem executar `GRANT`, sem alterar RLS e sem liberar `execute-controlled`.

## Contexto

E4D-10H0 foi criado porque E4D-10G validou auth/session/fixture-checker-plan, mas alguns SELECTs diretos via SQL Runner/role `authenticated` falharam.

O gate read-only local com service role validou:

- service role aceita;
- fixture tenant;
- `users_profile`;
- `tenant_members`;
- `tracking_links`;
- `tracking_sessions`;
- `sales_sources`;
- `whatsapp_phone_number_mappings`;
- `tracking_events` pre-residuo = `0`;
- `orders` pre-residuo = `0`.

O acesso a `internal.decision_jobs` via Supabase client/PostgREST ficou bloqueado ou nao exposto. Nao foi feito `GRANT`, nenhuma permissao foi alterada e nenhuma RLS foi alterada.

A validacao de `internal.decision_jobs` foi feita via SQL Editor com `reset role`, em contexto admin/read-only.

Resultado SQL:

- `decision_jobs_residue_count = 0`.

O SQL inicial mostrou:

- `current_user = authenticated`;
- `current_role = authenticated`;
- `session_user = postgres`.

Apos ajuste de role de sessao, a contagem de residuos em `internal.decision_jobs` foi possivel.

Nenhum endpoint foi chamado. Nenhum dado foi inserido, atualizado ou removido. O script temporario local foi removido. Segredos foram limpos da sessao. Worktree ficou limpo.

## Fixture Validado

- tenant_id: `2a39c8f0-3776-4a46-8fae-505bca58724a`;
- auth_user_id: `4195be7e-01af-4c95-8d44-39df6bf45a0e`;
- tracking_link_id: `c02b28b4-1c14-4184-ab82-0f782d3a265d`;
- tracking_link_slug: `origem-smoke-whatsapp-receipt`;
- tracking_session_id: `5b6d7229-4be5-4adc-9823-c3431f0d83f9`;
- tracking_id: `origem_smoke_whatsapp_receipt_trk_01`;
- short_ref: `origem_smoke_receipt_01`;
- sales_source_id: `2cac5007-c0fc-44a1-88f9-71ef1b04bfac`;
- mapping_id: `0a785515-cc00-48d2-b896-b888d8c7d35f`;
- phone_number_id: `origem_smoke_whatsapp_receipt_phone_01`;
- business_account_id: `origem_smoke_whatsapp_receipt_business_01`.

Expected external_order_id/source_event_id:

`origem_smoke_whatsapp_receipt_whatsapp:origem_smoke_whatsapp_receipt_phone_01:origem_smoke_whatsapp_receipt_business_01:origem_smoke_whatsapp_receipt_msg_01:origem_smoke_whatsapp_receipt_trk_01`

## Decisao Final

`E4D10H0_READ_ACCESS_GATE_APPROVED_FOR_SINGLE_REAL_RECEIPT_SMOKE`

## Ressalva

A aprovacao do H0 nao autoriza execucao ampla, replay ou cleanup automatico. Autoriza apenas preparar, em prompt separado, uma chamada real unica e controlada de `/api/receipt`.

## Proximo Passo Permitido

E4D-10H - primeira chamada real unica de `/api/receipt`, com bearer efemero, payload fixo, pre-check, pos-check e sem cleanup automatico.
