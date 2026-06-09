# E4D-10G - Auth/Bearer + Fixture Checker Gate

## Estado

E4D-10G fecha o gate documental de auth/bearer e fixture checker para o futuro smoke controlado de `/api/receipt`.

Este registro confirma que usuario de teste, senha, sessao/bearer e `fixture-checker-plan` foram validados sem chamar `/api/receipt`, sem executar smoke real e sem deixar segredos no repositorio.

Esta etapa documental:

- nao chama `/api/receipt`;
- nao chama `/api/sale`;
- nao chama `/api/webhooks/sale`;
- nao chama `/r/[slug]`;
- nao chama endpoint real;
- nao executa Supabase;
- nao executa SQL;
- nao usa service role;
- nao usa anon key;
- nao usa senha;
- nao usa bearer;
- nao registra token, senha, service role, anon key, refresh token ou segredo;
- nao libera `execute-controlled`;
- nao cria cleanup;
- nao cria fixture novo;
- nao altera permissoes, RLS ou GRANT;
- nao altera codigo, scripts, migrations, `.env.local`, `package.json` ou testes.

## Escopo do E4D-10G

E4D-10G foi executado apos:

- E4D-10D, que criou o fixture permanente minimo de banco;
- E4D-10F, que resolveu o link de auth do usuario de teste com o tenant fixture.

O escopo validado foi:

- usuario de teste existe e autentica;
- senha smoke foi atualizada por Admin API local temporaria;
- sessao/bearer foi obtido e validado sem exposicao;
- tenant resolution aponta para o tenant fixture;
- `fixture-checker-plan` passa em modo plan-only;
- nenhum endpoint real foi chamado;
- nenhum smoke real foi executado.

## O Que Foi Validado

Validacoes registradas em E4D-10G:

- `signInWithPassword` passou;
- `auth.getUser(token)` passou;
- `user_id` validado como `4195be7e-01af-4c95-8d44-39df6bf45a0e`;
- token existiu na sessao, mas nao foi impresso;
- script temporario foi removido;
- senha smoke foi removida da sessao;
- service role key foi removida da sessao;
- git status ficou limpo apos a execucao operacional;
- `fixture-checker-plan` retornou `ok: true`;
- teste unitario local do checker passou com 63 checks.

## O Que Nao Foi Executado

E4D-10G nao executou:

- `/api/receipt`;
- `/api/sale`;
- `/api/webhooks/sale`;
- `/r/[slug]`;
- endpoint real;
- smoke real;
- criacao de order;
- criacao de `tracking_events`;
- criacao de `internal.decision_jobs` via receipt;
- cleanup;
- worker;
- `execute-controlled`;
- GRANT;
- alteracao de RLS;
- alteracao de permissao;
- alteracao de schema;
- alteracao de codigo.

## Fixture e Identidades Validadas

Usuario de teste:

- email mascarado: `s***@origemads.local`;
- user_id: `4195be7e-01af-4c95-8d44-39df6bf45a0e`.

Tenant fixture:

- tenant_id: `2a39c8f0-3776-4a46-8fae-505bca58724a`.

Tracking link:

- tracking_link_id: `c02b28b4-1c14-4184-ab82-0f782d3a265d`;
- slug: `origem-smoke-whatsapp-receipt`.

Tracking session:

- tracking_session_id: `5b6d7229-4be5-4adc-9823-c3431f0d83f9`;
- tracking_id: `origem_smoke_whatsapp_receipt_trk_01`;
- short_ref: `origem_smoke_receipt_01`.

Sales source:

- sales_source_id: `2cac5007-c0fc-44a1-88f9-71ef1b04bfac`;
- provider: `whatsapp_assistant`;
- status: `active`.

WhatsApp mapping:

- mapping_id: `0a785515-cc00-48d2-b896-b888d8c7d35f`;
- phone_number_id: `origem_smoke_whatsapp_receipt_phone_01`;
- business_account_id: `origem_smoke_whatsapp_receipt_business_01`.

External order/source event esperado:

`origem_smoke_whatsapp_receipt_whatsapp:origem_smoke_whatsapp_receipt_phone_01:origem_smoke_whatsapp_receipt_business_01:origem_smoke_whatsapp_receipt_msg_01:origem_smoke_whatsapp_receipt_trk_01`

## Auth/Session/Bearer Sem Exposicao de Segredo

Senha smoke:

- foi atualizada via Admin API local temporaria;
- nao foi impressa;
- nao foi salva em arquivo;
- nao foi commitada;
- foi removida da sessao depois.

Service role:

- primeiro houve erro com key invalida;
- depois a legacy `service_role` JWT correta foi validada com `auth.admin.listUsers`;
- a key foi removida da sessao ao final;
- nenhum valor secreto deve ser documentado.

Auth check:

- `signInWithPassword` passou;
- `auth.getUser(token)` passou;
- o token esteve presente apenas em memoria/sessao;
- o token nao foi impresso;
- o token nao foi salvo;
- o token nao foi commitado.

Contrato preservado:

- service role pode existir como ferramenta administrativa de setup em etapa propria;
- service role nunca e auth valida para o futuro request de `/api/receipt`;
- bearer de teste deve ser efemero e descartado apos o teste.

## Resultado do Tenant Resolution

Tenant resolution validado:

- `users_profile.tenant_id` aponta para `2a39c8f0-3776-4a46-8fae-505bca58724a`;
- `tenant_members.tenant_id` aponta para `2a39c8f0-3776-4a46-8fae-505bca58724a`;
- `tenant_members.role = owner`;
- `tenant_members.is_default = true`;
- `tenants.owner_id` aponta para `4195be7e-01af-4c95-8d44-39df6bf45a0e`;
- `profile_ok = true`;
- `member_ok = true`;
- `owner_ok = true`.

Isso valida que o usuario de teste pertence ao tenant fixture por caminhos server-side esperados, sem usar `tenant_id` publico como autoridade.

## Resultado do Fixture-Checker Unit Test

Teste local executado em E4D-10G:

`npx tsx scripts/test-whatsapp-receipt-controlled-smoke-plan.ts`

Resultado:

- `PASS`;
- `ok: true`;
- `checks: 63`.

## Resultado do Fixture-Checker-Plan

O comando corrigido usou:

- `--environment local`.

Resultado do `fixture-checker-plan`:

- `ok: true`;
- `blocked: false`;
- `writePathAuthorized: false`;
- `receiptCallPlanned: false`;
- `supabasePlanned: false`;
- `cleanupPlanned: false`;
- `executeControlledBlocked: true`;
- `notProofOfRealDatabase: true`.

Blockers informativos esperados:

- `no-real-fixture-read`;
- `no-real-database-proof`;
- `no-cleanup-executed`;
- `controlled-execution-still-blocked`.

Warnings esperados:

- `fixture-checker-plan-no-network`;
- `fixture-checker-plan-no-database`;
- `fixture-checker-plan-no-persistence`;
- `fixture-checker-plan-not-proof-of-real-database`.

O checker segue plan-only. Ele nao prova banco real, nao chama endpoint, nao chama Supabase, nao executa SQL, nao cria dados e nao limpa dados.

## Ressalvas

Ressalvas registradas:

- SELECT direto em `auth.users`, `tracking_sessions` e `internal.decision_jobs` foi bloqueado pela role atual do SQL Runner;
- nenhum `GRANT` foi executado;
- nenhuma permissao foi alterada;
- a validacao de `auth.users` foi substituida por `signInWithPassword + auth.getUser`;
- o SQL estrutural completo do fixture fica como ressalva para etapa futura em contexto admin/read-only, se necessario;
- `fixture-checker-plan` nao e prova de banco real;
- E4D-10G nao autoriza chamada real de `/api/receipt`.

## Bloqueios Mantidos

Continuam bloqueados:

- chamada real de `/api/receipt`;
- chamada real de `/api/sale`;
- chamada real de `/api/webhooks/sale`;
- chamada real de `/r/[slug]`;
- endpoint real;
- smoke real;
- criacao de `orders`;
- criacao de `tracking_events`;
- criacao de `internal.decision_jobs`;
- cleanup;
- worker;
- `execute-controlled`;
- uso de service role como auth do receipt;
- uso de segredo em arquivo;
- alteracao de permissao/RLS/GRANT;
- alteracao de tracking spine, billing, tenant resolution, gates, preview, paywall ou dashboard.

## Decisao Final

`E4D10G_AUTH_BEARER_AND_FIXTURE_CHECKER_PLAN_APPROVED_NO_ENDPOINT`

## Proximo Passo Permitido

Documentar ou preparar, em prompt separado, o E4D-10H para smoke real controlado de `/api/receipt`, ainda com gates explicitos, cleanup planejado e validacao previa.

E4D-10G por si so nao autoriza chamada real de `/api/receipt`.
