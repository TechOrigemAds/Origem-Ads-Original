# Contrato - Cleanup/Rollback para Futuro Smoke /api/receipt - Origem Assistant E4D-0C

## 1. Estado

E4D-0C e contrato documental.
E4D-0C nao executa cleanup/rollback.

Explicitamente:

* sem `/api/receipt`;
* sem `/api/sale`;
* sem `/api/webhooks/sale`;
* sem order;
* sem `tracking_events`;
* sem `decision_jobs`;
* sem SQL;
* sem DELETE;
* sem TRUNCATE;
* sem Core v0 runtime;
* sem `conversation_events`;
* sem tracking/radar/billing/paywall/dashboard;
* sem chamada Meta real;
* sem mensagem real.

## 2. Base E4D-0B

* futuro smoke de `/api/receipt` cria dados reais;
* `tracking_events`, `orders` e `decision_jobs` sao efeitos possiveis do receipt;
* `tracking_links`, `tracking_sessions` e possivelmente `click_events` podem ser criados antes do receipt;
* cleanup/rollback dedicado ainda nao existe;
* E4D-0C nao libera smoke.

## 3. Artefatos afetados por futuro smoke

| Artefato | Quando pode ser criado | Tabela/local | Cleanup obrigatorio? | Observacao |
| -------- | ---------------------- | ------------ | -------------------: | ---------- |
| `tracking_links` | antes do receipt | `public.tracking_links` | sim, se criado pelo smoke | canonico de tracking; pode ser reaproveitado so com fixture segura |
| `tracking_sessions` | antes do receipt | `public.tracking_sessions` | sim, se criada pelo smoke | canonico de tracking; ancora `tracking_id` e `short_ref` |
| `click_events` | antes do receipt | `public.click_events` | sim, se criado pelo smoke | best-effort do tracking spine; cleanup depende de isolamento claro |
| `tracking_events` | no receipt | `public.tracking_events` | sim | legado/raw log; `/api/receipt` grava direto |
| `orders` | no receipt | `public.orders` | sim | canonico de revenue; cleanup exige maximo cuidado |
| `decision_jobs` | no receipt | fila/RPC `enqueue_decision_job` | sim, se houver artefato persistido | correlacao direta por `external_order_id` nao ficou provada |
| `whatsapp_phone_number_mappings` | antes do smoke, se mapping real for criado | `public.whatsapp_phone_number_mappings` | sim, se criado so para smoke | nao deve ser criado sem contrato proprio |
| `sales_sources` | antes do smoke, se fonte real for criada | `public.sales_sources` | sim, se criada so para smoke | nao deve apagar fonte real existente |
| `tenants` | bootstrap de smoke | `public.tenants` | sim, se tenant temporario for criado | auxiliar de auth/tenant, nao artefato do receipt em si |
| `tenant_members` | bootstrap de smoke | `public.tenant_members` | sim, se membership temporaria for criada | auxiliar de auth |
| `users_profile` | bootstrap de smoke | `public.users_profile` | sim, se profile temporario for criado | auxiliar de auth |
| `auth.users` | bootstrap de smoke | `auth.users` | sim, se usuario temporario for criado | cleanup so com contrato proprio |

## 4. Identificadores obrigatorios de isolamento

Qualquer futuro smoke que possa criar dados precisa usar todos os identificadores possiveis:

* `tenant_id` de teste explicito;
* `external_order_id` estavel;
* `unique_external_id`, quando aplicavel;
* `tracking_id`;
* `short_ref`, quando aplicavel;
* `phone_number_id` de teste ou mock;
* prefixo de smoke obrigatorio;
* ambiente nao producao;
* timestamp apenas como apoio de auditoria, nunca como filtro unico.

Prefixo sugerido apenas como contrato:

`origem_smoke_whatsapp_receipt_`

Regras:

* `tenant_id` sozinho nao e filtro suficiente;
* timestamp sozinho nao e filtro suficiente;
* `external_order_id` sem prefixo nao e ideal;
* cleanup por prefixo sem tenant tambem nao basta;
* cleanup seguro exige combinacao de filtros.

## 5. Filtros minimos por artefato

| Artefato | Filtros minimos obrigatorios | Filtros proibidos como unicos | Observacao |
| -------- | ---------------------------- | ----------------------------- | ---------- |
| `tracking_events` | `tenant_id` + `tracking_id` + `unique_external_id` ou `external_order_id` com prefixo | tenant sozinho; timestamp sozinho | usar o maximo de chaves cruzadas |
| `orders` | `tenant_id` + `tracking_id` + `order_id` ou `external_order_id` com prefixo | tenant sozinho; `order_id` sem prefixo conhecido | `orders` e canonico e nao admite delete amplo |
| `decision_jobs` | correlacao segura por tenant + job id + evidencia de criacao pelo smoke | tenant sozinho; janela temporal sozinha | se nao houver chave direta por smoke, cleanup fica bloqueado |
| `tracking_sessions` | `tenant_id` + `tracking_id` ou `short_ref` + evidencia de criacao pelo smoke | tenant sozinho; `short_ref` sozinho | so remover se a sessao tiver sido criada exclusivamente pelo smoke |
| `tracking_links` | `tenant_id` + slug com prefixo de smoke | tenant sozinho; slug generico | so remover se o link tiver sido criado exclusivamente pelo smoke |
| `click_events` | `tenant_id` + `tracking_link_id` ou `tracking_id` + evidencia de smoke | tenant sozinho; timestamp sozinho | depende do encadeamento real criado antes do receipt |
| `whatsapp_phone_number_mappings` | `tenant_id` + `phone_number_id` de teste + status + prova de fixture de smoke | tenant sozinho; `phone_number_id` sozinho | apenas se mapping de teste tiver sido criado |
| `sales_sources` | `tenant_id` + `id` da fonte de smoke + prova de fixture de smoke | tenant sozinho; provider sozinho | nao tocar fonte real de cliente |
| `tenant_members` | `tenant_id` + `user_id` explicitamente criados pelo smoke | tenant sozinho | auxiliar de auth; exige contrato proprio |
| `users_profile` | `user_id` + `tenant_id` explicitamente criados pelo smoke | email sozinho; tenant sozinho | auxiliar de auth; exige contrato proprio |
| `auth.users` | `user_id` ou email de smoke explicitamente criado | email parcial; janela temporal sozinha | cleanup so com contrato proprio |

## 6. Ordem de cleanup futura

Hipotese contratual, sem executar:

1. bloquear novas execucoes do smoke;
2. registrar snapshot/contagem dos artefatos por filtro;
3. remover ou neutralizar jobs pendentes, se houver contrato seguro;
4. remover artefatos dependentes de order/receipt, se identificaveis;
5. remover `orders` criadas pelo smoke;
6. remover `tracking_events` criados pelo smoke;
7. remover `click_events`, se criados e isolaveis;
8. remover `tracking_sessions`, se criadas exclusivamente pelo smoke;
9. remover `tracking_links`, se criadas exclusivamente pelo smoke;
10. remover mapping WhatsApp de teste, se criado exclusivamente para smoke;
11. remover membership/profile/user temporario apenas com contrato proprio;
12. registrar verificacao pos-cleanup.

Regras:

* essa ordem e contrato preliminar;
* execucao exige prompt proprio;
* se qualquer passo nao tiver filtro seguro, cleanup deve parar e reportar.

## 7. Deletes proibidos

Sao explicitamente proibidos:

* `TRUNCATE`;
* delete em producao;
* delete por tenant isolado;
* delete por timestamp isolado;
* delete por tabela inteira;
* delete em `orders` sem `tenant_id` + identificador de smoke;
* delete em `tracking_events` sem `tenant_id` + `tracking_id` + `unique_external_id` ou prefixo;
* delete em `auth.users` sem contrato proprio;
* delete em `sales_sources` real;
* delete em mapping WhatsApp real de cliente;
* cascade nao auditado.

## 8. Falha parcial de cleanup

Se cleanup falhar no meio:

* parar imediatamente;
* registrar comando, erro e artefatos ja afetados;
* nao tentar segundo delete amplo;
* nao tentar correcao manual sem novo prompt;
* reportar risco de residuo;
* manter evidencia de filtros usados;
* exigir plano de recuperacao proprio.

## 9. Prova de nao afetar dados reais

Um futuro cleanup so pode ser considerado seguro se provar:

* ambiente nao producao;
* tenant de teste;
* prefixo de smoke;
* contagem antes/depois;
* IDs afetados;
* zero matches fora dos filtros;
* nenhuma tabela canonica sofreu delete amplo;
* nenhum dado de cliente real foi tocado.

## 10. Service role/admin

* cleanup provavelmente exigira privilegio administrativo ou service role;
* service role nao esta autorizado neste contrato;
* uso de service role exige contrato runtime/operacional proprio;
* nunca usar service role como atalho para write, receipt ou bypass de tenant;
* para cleanup futuro, service role so pode ser considerado com filtros auditaveis e ambiente nao producao.

## 11. Blockers que continuam

* `E4_BLOCKED_CLEANUP_SCRIPT_NOT_IMPLEMENTED`
* `E4_BLOCKED_ROLLBACK_SCRIPT_NOT_IMPLEMENTED`
* `E4_BLOCKED_DECISION_JOBS_CLEANUP_UNCLEAR`
* `E4_BLOCKED_SERVICE_ROLE_CLEANUP_CONTRACT_REQUIRED`
* `E4_BLOCKED_TEST_TENANT_NOT_FINAL`
* `E4_BLOCKED_WHATSAPP_TEST_MAPPING_NOT_DEFINED`
* `E4_BLOCKED_KILL_SWITCH_NOT_IMPLEMENTED`
* `E4_BLOCKED_SMOKE_PLAN_NOT_APPROVED`
* `E4_BLOCKED_RECEIPT_SMOKE_CREATES_REAL_ORDER`

## 12. O que E4D-0C nao autoriza

E4D-0C nao autoriza:

* executar cleanup;
* executar rollback;
* criar cleanup script;
* chamar `/api/receipt`;
* criar order;
* criar tracking event;
* criar decision job;
* criar smoke;
* usar service role;
* deletar qualquer dado;
* producao limitada;
* `conversation_events`;
* mudanca em tracking/radar.

## 13. Decisao E4D-0C

`E4D0C_CLEANUP_ROLLBACK_CONTRACT_APPROVED_WITH_BLOCKERS`

## 14. Proxima etapa unica

`E4-KILL - contrato de kill switch`

Justificativa conservadora:

* o contrato de cleanup ja define filtros minimos e deletes proibidos para planejar um smoke;
* o principal blocker seguinte para qualquer execucao continua sendo kill switch server-side, ainda nao implementado nem contratado operacionalmente.
