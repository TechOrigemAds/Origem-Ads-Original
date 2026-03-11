[CABECALHO FIXO] MODO VSCODE | EXECUCAO CONTROLADA | ALTERACOES INCREMENTAIS | SEM MUDANCAS DESTRUTIVAS

1. mapeamento
- **Base verificada nesta execução**: branch atual `work`, com último commit `0777d34` (documentação P7).
- Login e signup existem em `app/login/page.tsx`, `app/signup/page.tsx` e usam `app/login/LoginClient.tsx` com Supabase (email/senha e Google).
- Pós-auth padrão hoje aponta para `/connect-ads` via `lib/auth-redirect.ts`.
- Fluxo de ativação/onboarding hoje: `/connect-ads` -> callback de conexão -> `/analyzing` -> `/dashboard`, com tela de setup auxiliar em `/setup`.
- Não existe rota dedicada `app/onboarding/*` no estado atual desta branch.
- Integrações (UX) hoje estão em `/connect-ads` e `/dashboard/ads`; integrações de backend/webhook estão em `lib/integrations/*` e `app/api/webhooks/sale/route.ts`.
- Tutoriais/ajuda dedicados não aparecem como área própria; há orientação inline em telas de setup/conexão.
- Dashboard vazio aparece como mensagem simples de ausência de dados em `/dashboard` e em `/setup` (first insight/cards vazios).

2. diagnostico
- O fluxo alvo da Fase 2 (`welcome -> legal -> goal -> first-integration -> guided-setup -> sync -> first-insight -> dashboard`) ainda não existe como grafo de rotas.
- Existe base reaproveitável de autenticação + gate de tenant e eventos de funil (`onboarding_started`, `first_insight_seen`).
- Não encontrei histórico de `app/onboarding/page.tsx` no repositório (`git log --all -- app/onboarding/page.tsx`).
- Persistência existente é apenas de contexto de trial/plano em `localStorage`; ainda não há persistência estruturada de progresso por etapa de onboarding.
- O frontend ainda não possui estado de onboarding por passos (legal/goal/integration/etc), apenas flags/query params pontuais (`onboarding=connect-ads`).
- **Prudência aplicada**: este diagnóstico não assume problemas de dashboard/radar como status oficial da Fase 1 sem validação explícita de uma branch “Fase 1 limpa”.

3. alteracoes
- Documento P7 consolidado como versão oficial de mapeamento, com framing mais conservador de branch/base.
- Removidos alertas diagnósticos que dependiam de hipótese de base antiga/errada.

4. codigo
- Artefato documental atualizado: `docs/p7-mapeamento-onboarding-fase2.md`.

5. validacoes executadas
- `git branch --show-current`
- `git log --oneline -n 5`
- `git log --all -- app/onboarding/page.tsx`

6. riscos remanescentes
- Falta confirmação formal de que esta branch já é exatamente a “branch certa da Fase 2” com a “Fase 1 limpa já separada” (necessário validar contra convenção/branch de referência do time).
- Como não há trilha `app/onboarding/*`, a Fase 2 exigirá criação de estrutura nova com cuidado para não quebrar o fluxo atual `/connect-ads`.
- A API principal `/api/radar` no estado atual depende explicitamente de `tenant_id` via query/header, o que pode conflitar com UX de onboarding se não houver resolução automática de tenant no frontend.
