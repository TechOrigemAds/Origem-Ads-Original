# E4D-10E - Test Auth/Bearer Contract

## Estado

E4D-10E e um contrato documental para resolver auth/bearer/session de teste do fixture permanente criado em E4D-10D.

Esta etapa:

- nao chama `/api/receipt`;
- nao chama `/api/sale`;
- nao chama `/api/webhooks/sale`;
- nao chama `/r/[slug]`;
- nao chama endpoint real;
- nao executa smoke real;
- nao cria order;
- nao cria `tracking_events`;
- nao cria `internal.decision_jobs`;
- nao executa cleanup;
- nao altera codigo;
- nao altera migrations;
- nao altera `.env.local`;
- nao registra senha;
- nao registra token;
- nao registra bearer;
- nao insere manualmente em `auth.users`.

## Base Herdada

E4D-10D criou o fixture permanente minimo de banco no projeto Supabase `Origem Ads MVP`, ref mascarado `kyct...gilp`.

IDs do fixture:

| Objeto | ID |
| --- | --- |
| Tenant | `2a39c8f0-3776-4a46-8fae-505bca58724a` |
| Tracking link | `c02b28b4-1c14-4184-ab82-0f782d3a265d` |
| Tracking session | `5b6d7229-4be5-4adc-9823-c3431f0d83f9` |
| Sales source | `2cac5007-c0fc-44a1-88f9-71ef1b04bfac` |
| WhatsApp mapping | `0a785515-cc00-48d2-b896-b888d8c7d35f` |

Auth/user ficou pendente porque:

- `auth.users` nao tinha `smoke-whatsapp-receipt@origemads.local`;
- E4D-10D proibia inserir manualmente em `auth.users`;
- E4D-10D proibia criar senha, token ou bearer;
- service role segue proibido como auth do futuro `/api/receipt`.

Smoke real continua bloqueado.

## Como `/api/receipt` Autentica

`app/api/receipt/route.ts` chama `requireTenantContext(request)` antes de ler o body.

`lib/api-auth.ts` implementa o helper:

- le `Authorization`;
- exige formato `Bearer <token>`;
- rejeita ausencia de bearer com `401`;
- valida o token com `supabase.auth.getUser(token)`;
- rejeita token invalido com `401`;
- resolve tenant server-side para o usuario autenticado;
- retorna `tenantId` para a rota.

Resolucao de tenant em `resolveTenantIdForUser`:

1. `public.users_profile.tenant_id` por `user_id`;
2. `public.tenants.id` por `owner_id`;
3. `public.tenant_members.tenant_id` por `user_id`;
4. fallback legado `public.user_tenants.tenant_id`.

`x-tenant-id` header ou `tenant_id` query podem restringir a busca ao tenant solicitado, mas nao criam autoridade sozinhos: ainda precisam bater com um vinculo server-side do usuario autenticado.

`/api/receipt` nao resolve tenant por payload e nao deve usar tracking como autoridade primaria de auth. Depois do auth, a rota consulta `tracking_sessions` filtrando por `tenant_id = tenantId`.

Resposta as perguntas obrigatorias:

1. `/api/receipt` exige bearer real.
2. O helper e `requireTenantContext`.
3. Tenant e resolvido por `users_profile`, `tenants.owner_id`, `tenant_members` ou `user_tenants`; nao por payload nem por tracking.
4. O futuro smoke precisa de usuario Supabase real ou sessao equivalente aprovada.
5. E4D-10D registrou que `smoke-whatsapp-receipt@origemads.local` nao existia em `auth.users`.
6. Se nao existe, o caminho mais seguro e criar pelo Dashboard Supabase em etapa propria, sem registrar senha/token.
7. Criar auth user via Dashboard e aceitavel se for manual, auditado e sem expor segredo.
8. Criar via script/Admin API e possivel, mas tem superficie maior e exige prompt proprio com segredo efemero.
9. Nunca registrar senha, access token, refresh token, bearer, service role key ou qualquer secret.
10. Validar user -> tenant por SELECTs read-only em `auth.users`, `users_profile`, `tenant_members`, `tenants.owner_id` e `user_tenants`, mascarando email.
11. Obter bearer/session no futuro por login controlado/temporario na sessao do operador ou harness efemero, sem salvar em arquivo.
12. Service role pode ser usado apenas para setup/admin em etapa propria, por exemplo vincular `users_profile` e `tenant_members`.
13. Service role nao pode ser usado como auth do `/api/receipt`.
14. Smoke real nao esta liberado agora.

## Estrategias Avaliadas

| Estrategia | Veredito | Risco | Observacao |
| --- | --- | --- | --- |
| Dashboard Supabase manual + vinculo SQL controlado | Escolhida | Medio | Menor codigo novo; evita registrar senha/token no repo |
| Script/Admin API | Alternativa bloqueada por ora | Medio/alto | Requer service role e senha temporaria em ambiente de execucao |
| User existente | Reprovada nesta etapa | Alto | E4D-10D registrou ausencia do email canonico; users antigos nao sao fixture aprovado |
| Bloquear ate definir auth end-to-end | Parcial | Baixo | Conservador demais agora que o fixture DB existe e o caminho manual e claro |

## Estrategia Escolhida

Estrategia A:

`Criar usuario pelo Dashboard Supabase manualmente e depois vincular por SQL controlado em etapa propria.`

Justificativa:

- nao exige criar script novo;
- reduz superficie de segredo em terminal/repo;
- evita salvar senha/token/bearer;
- permite que o operador defina/gerencie senha fora do repo;
- permite post-check read-only claro por `user_id` e `tenant_id`;
- preserva service role apenas como ferramenta de setup, nunca como auth do receipt.

Essa escolha nao executa a criacao agora.

## Contrato de Auth Futuro

Usuario de teste:

- email: `smoke-whatsapp-receipt@origemads.local`;
- tenant esperado: `2a39c8f0-3776-4a46-8fae-505bca58724a`;
- papel sugerido: `owner` ou `admin`, conforme schema real permitir;
- uso: apenas smoke controlado de WhatsApp receipt.

Criacao futura:

- criar user no Dashboard Supabase, manualmente;
- nao registrar senha no repo, docs, shell history ou resposta final;
- nao registrar token/bearer;
- nao usar email de cliente real;
- nao inserir manualmente em `auth.users` via SQL.

Vinculos futuros esperados:

- `public.users_profile.user_id = auth.users.id`;
- `public.users_profile.tenant_id = 2a39c8f0-3776-4a46-8fae-505bca58724a`;
- `public.users_profile.email = smoke-whatsapp-receipt@origemads.local`, se a coluna existir/for usada;
- `public.tenant_members.user_id = auth.users.id`;
- `public.tenant_members.tenant_id = 2a39c8f0-3776-4a46-8fae-505bca58724a`;
- role minima suficiente para o runtime, preferindo `admin`/`owner` apenas se o schema/contrato exigir.

Bearer/session futuro:

- obter por login controlado em sessao temporaria;
- guardar apenas em variavel efemera de sessao;
- nunca persistir em `.env.local`, docs, logs ou commits;
- descartar ao final;
- usar somente em prompt proprio de smoke;
- nao usar service role como bearer do `/api/receipt`.

## Checks Futuros

Antes de qualquer `/api/receipt`, rodar checks read-only em prompt proprio:

- auth user existe para `smoke-whatsapp-receipt@origemads.local`;
- email exibido apenas mascarado;
- `users_profile` existe para o `user_id`;
- `users_profile.tenant_id` bate com `2a39c8f0-3776-4a46-8fae-505bca58724a`;
- `tenant_members` existe para `user_id + tenant_id`;
- se `tenants.owner_id` for usado, ele aponta para o mesmo `user_id`;
- nao ha user real de cliente envolvido;
- bearer foi gerado apenas na sessao temporaria;
- bearer nao foi escrito em arquivo;
- bearer foi descartado apos o teste;
- service role nao aparece como auth do request do receipt.

Se qualquer check falhar, o smoke real permanece bloqueado.

## Proibicoes

Proibido:

- salvar senha;
- salvar access token;
- salvar refresh token;
- salvar bearer;
- salvar service role key;
- registrar token em docs;
- registrar token em logs;
- usar service role como auth do `/api/receipt`;
- usar usuario real de cliente;
- usar tenant real de cliente;
- chamar `/api/receipt` nesta etapa;
- chamar endpoint real nesta etapa;
- liberar smoke real nesta etapa.

## O Que Continua Bloqueado

Continuam bloqueados:

- `/api/receipt`;
- `/api/sale`;
- `/api/webhooks/sale`;
- `/r/[slug]`;
- endpoint real;
- smoke real;
- criacao de `orders`;
- criacao de `tracking_events`;
- criacao de `internal.decision_jobs` via receipt;
- worker/downstream;
- cleanup;
- token/bearer em arquivo;
- service role como receipt auth.

## Decisao E4D-10E

`E4D10E_TEST_AUTH_BEARER_CONTRACT_APPROVED_NO_TOKEN_NO_RECEIPT`

## Proxima Etapa Unica

`E4D-10F - criar auth user de teste e vincular ao fixture, sem /api/receipt`

## Riscos Remanescentes

- usuario auth ainda nao foi criado;
- vinculos `users_profile` e `tenant_members` ainda nao foram criados ou validados;
- bearer/session ainda nao existe;
- o caminho exato de obtencao de bearer depende da etapa E4D-10F/E4D-10G;
- o fixture DB nao prova runtime do receipt;
- qualquer uso futuro de Admin API precisa de prompt proprio e segredo efemero.

## Commit

Nao houve commit automatico nesta etapa.
