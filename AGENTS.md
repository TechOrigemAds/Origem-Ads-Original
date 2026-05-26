# AGENTS.md — Origem Ads

Regras invioláveis para qualquer agente de código operando neste repo.

## Ordem de autoridade

1. `AGENTS.md` para regras globais invioláveis
2. `AGENTS.override.md` mais específico do diretório, se existir, apenas para adicionar restrições locais ou detalhar execução
3. Contratos canônicos validados de produto e dados
4. ADRs em `docs/adr/`
5. Runtime real validado / comportamento comprovado por smoke, gate ou produção, como fonte primária de diagnóstico do estado atual
6. `CLAUDE.md`
7. `CONTEXT.md`
8. Documentação auxiliar
9. Prompt da tarefa

`AGENTS.override.md` nunca pode enfraquecer regras globais, contratos canônicos, zonas vermelhas ou validações obrigatórias.

Runtime real prova o que acontece. Não autoriza manter bug, drift ou comportamento contrário ao contrato canônico.

Se houver conflito entre prompt e `AGENTS.md`, `AGENTS.md` vence.
Se houver conflito entre documentação e runtime real, mapear o runtime e reportar o conflito antes de alterar.

---

## 1. CADEIA CANÔNICA

tracking_link
→ tracking_session
→ click_event
→ identity (identity_map / identity_edges)
→ order
→ attribution_result
→ /api/radar
→ dashboard

Para mudanças que tocam ou dependem de tracking, attribution, orders, radar, gates ou release readiness, nada é "pronto" antes desta cadeia estar comprovada com dados reais.

UI renderizando, rota respondendo 200 ou tabela não vazia isoladamente NÃO bastam.

### Definition of done

Para mudanças que tocam o core de tracking, attribution, orders, radar, gates ou release readiness, considerar "funcionando" apenas quando a sequência for comprovada:

1. criar tracking_link
2. acessar /r/[slug]
3. persistir tracking_session
4. persistir click_event
5. registrar order vinculável
6. gerar attribution_result
7. consultar /api/radar com dado real
8. dashboard refletindo a mesma verdade

Toda prova distingue: comprovado / não comprovado / não testado.

---

## 2. ZONAS VERMELHAS

Áreas críticas:

- **Tracking spine**: /api/track, /r/[slug], tracking_links, tracking_sessions, click_events
- **Identity**: identity_map, identity_edges, joins clique↔venda
- **Attribution**: attribution_results, motor de atribuição
- **Orders/Revenue**: gravação de venda, idempotência, webhook de venda
- **Billing**: Stripe, planos, paywall enforcement, tenant_capabilities
- **Tenant resolution**: auth, RLS, helpers de sessão
- **Gates**: preview/paywall/dashboard
- **Radar serving**: view canônica, /api/radar, dashboard reading
- **Auth redirect**: fluxos de login/signup/recuperação
- **Webhooks e sales sources**: ingestão de venda, integrações externas
- **Migrations**: diretório canônico de migrations do repo

Alterar qualquer item acima exige:

- envelope completo do Modo Avaliador V4 (ver §5.1)
- escopo declarado: arquivos permitidos + proibidos
- validação executável específica
- plano de rollback (ver §7)
- observabilidade mínima quando tracking/attribution/orders (ver §7)
- sem fonte paralela de verdade
- sem fallback que mascare ausência de dado

---

## 3. CONTRATOS INVIOLÁVEIS

### Tenant

`tenant_id` nunca vem do cliente.

Fontes válidas de resolução no backend:

- sessão autenticada
- contexto interno seguro
- função canônica já existente no projeto

Em caso de ambiguidade: identificar, documentar, escolher fonte canônica, evitar leitura insegura por parâmetro externo.

RLS é obrigatória em toda tabela com `tenant_id`. Exceção permitida apenas para fluxos estritamente internos/service-role, com justificativa explícita, sem exposição direta ao cliente e sem bypass em rota pública.

### Migrations

- Criar no diretório canônico de migrations do repo.
- Espelhar quando houver espelho ativo.
- Mapear diretórios existentes antes de criar.
- Proibido reescrever migration já aplicada.
- Em dúvida entre diretórios, parar e reportar.

### Identity

O vínculo clique↔venda deve ser explícito e auditável.

Localizar a camada real (`identity_map`, `identity_edges` ou equivalente) e confirmar:

- qual chave conecta clique e identidade
- qual chave conecta identidade e order
- qual regra de matching está em uso
- onde o vínculo quebra quando falha

Não aceitar vínculo implícito sem evidência rastreável.
Documentar a fonte canônica do join.

### Revenue

Não aceitar `sales`, `orders` ou outra tabela competindo silenciosamente como verdade.

Em ambiguidade: identificar, documentar, escolher canônica do serving, isolar ou parar de ler a fonte ambígua.

O objetivo é definir qual é a verdade — não fazer ambas funcionarem.

### Routing /r/[slug]

Ordem obrigatória:

1. buscar `tracking_link` pelo slug
2. criar `tracking_session` (evento principal)
3. tentar criar `click_event` (best-effort)
4. redirecionar

Regras:

- `tracking_session` é o evento principal
- `click_event` é best-effort
- erro em `click_event` NÃO pode impedir redirect
- erro NÃO pode ser silenciosamente engolido
- redirect sem `tracking_session` persistida = falha crítica

### Radar / Serving

`/api/radar` e dashboard são consumidores finais da verdade.

NÃO podem inventar dado, usar mock residual, fallback silencioso ou renderizar sucesso com cadeia vazia.

Cadeia vazia → ausência explícita na UI + rastreabilidade até o elo quebrado.

### Preview / Billing

Preview NÃO é uso grátis. É amostra limitada antes do paywall.

Regras:

- vinculado à operação/tenant, nunca ao email isolado
- criar nova conta NÃO reinicia preview da mesma operação
- paywall é o ponto oficial de cobrança
- dashboard completo e uso contínuo exigem assinatura ativa ou capability compatível
- `tenant_capabilities` é fonte oficial de gating por plano
- decisão de preview é server-side
- email, phone, domain, ad_account, business_key são sinais de mesma operação
- fingerprint e IP são auxiliares, nunca verdade principal
- preview bloqueado deixa rastreabilidade explícita
- estados explícitos: permitido / consumido / bloqueado / assinatura ativa

Em conflito entre UX e proteção de receita: preservar a proteção de receita sem quebrar a clareza do produto.

### Jornada oficial

Landing → Auth → /dashboard/tracking-links/new → /preview → /paywall → /dashboard/radar

- `/pricing` NÃO faz parte da jornada oficial e NÃO é etapa canônica.
- Excluir `/pricing` da jornada NÃO autoriza deletar rota, criar redirect ou alterar código de `/pricing` — exige prompt próprio.
- `/paywall` é checkout Stripe, enxuto e transacional. NÃO assume papel de pricing nem é página de comparação de planos.
- Explicação comercial de valor/plano fica antes do checkout (Landing ou pré-checkout), nunca dentro do `/paywall`.
- Auth deve ser leve.
- Onboarding, se existir, conduz para `/dashboard/tracking-links/new` e não vira etapa canônica concorrente.
- `/dashboard/tracking-links/new` é a ativação principal.
- `/preview` é a primeira prova de valor.
- `/dashboard/radar` é a tela principal de valor após liberação.
- NÃO criar caminhos paralelos que contornem o paywall.
- NÃO mandar usuário novo direto para dashboard completo.
- NÃO confundir preview limitado com produto liberado.
- Qualquer exceção de fluxo exige justificativa explícita.

Histórico: `/pricing` foi excluída da jornada oficial. Decisão pode ser revisitada via ADR em `docs/adr/`.

---

## 4. PROIBIÇÕES

### 4.1 Absolutas

Ao detectar, o agente DEVE parar antes de editar, reportar bloqueio e aguardar novo prompt aprovado.

NÃO negociar inline.
NÃO tentar workaround.
NÃO pedir permissão para prosseguir.

Itens:

- Aceitar `tenant_id` vindo do cliente
- Criar tabela/view/coluna que duplique fonte canônica
- Relaxar smoke, gate ou validação "para fazer passar"
- Implementar fallback que esconda ausência de dado real
- Alterar schema + runtime + UI no mesmo passo
- Tratar integração externa (Meta, Google, Shopify, Stripe, Mercado Livre) como fonte de verdade
- Criar endpoint público que não respeite RLS
- Reescrever migration já aplicada
- Liberar uso contínuo via criação repetida de contas/tenants de teste
- Substituir prova por suposição
- Esconder incerteza ou declarar sucesso sem evidência verificável

### 4.2 Condicionais

Permitidas apenas com justificativa explícita no prompt:

- Alterar contratos canônicos
- Alterar produto, landing ou UI durante investigação técnica
- Introduzir abstração nova
- Corrigir múltiplos problemas no mesmo passo
- Mudanças cosméticas com tracking spine não provado

Mudança cosmética pode ser feita como tarefa dedicada com escopo declarado, desde que não seja usada como fuga de uma falha crítica.

### 4.3 Conduta defensiva

Sempre:

- Preservar comportamento existente que já esteja correto
- Em ambiguidade: escolher a opção mais simples, auditável e reversível
- Não esconder incerteza
- Distinguir comprovado / não comprovado / não testado

### Formato de bloqueio

```txt
BLOQUEIO PRÉ-EDIÇÃO
Tipo: [absoluta | condicional]
Motivo: [regra violada]
Item detectado: [qual]
Próximo passo: [novo prompt aprovado V4 | justificativa explícita exigida]
5. EXECUÇÃO DE PROMPTS
5.1 Zona vermelha

Antes de qualquer edição em zona vermelha (§2), confirmar que o prompt contém:

Estado final: APROVADO ou APROVADO COM RESSALVAS
Fase OpFlow declarada
Escopo permitido e proibido (arquivos/superfícies)
Validações obrigatórias (comandos executáveis)
Critérios de reprovação

Se faltar qualquer item, parar e responder:

REPROVADO PARA EXECUÇÃO
Motivo: envelope de aprovação incompleto.
Itens ausentes: [...]
Próximo passo: retornar ao Modo Avaliador V4.

Prompts diretos sem envelope V4 não produzem edição em zona vermelha.

Quando o Modo Avaliador V4 não estiver disponível no ambiente, aplicar as exigências mínimas descritas nesta seção.

5.2 Fora de zona vermelha

Envelope V4 é recomendado, mas não obrigatório para tarefas triviais.

Tarefas triviais elegíveis para execução sem envelope V4:

ajuste isolado de copy/texto visível
ajuste visual pequeno (cor, espaçamento, fonte)
renomeação local (variável ou função interna sem export público)
adição de comentário ou log simples
correção localizada sem impacto em contrato canônico

Mesmo nestes casos:

respeitar AGENTS.md
manter escopo mínimo
trabalhar com no máximo 3 arquivos/superfícies principais
mapear antes de alterar
aplicar validação cabível
seguir formato de saída (§9)

Proibido mesmo em tarefa trivial:

tocar zonas vermelhas (§2)
criar arquitetura nova
alterar fluxo oficial
introduzir fonte paralela de verdade
relaxar smoke/gate

Se a tarefa começa trivial e descobre-se que precisa tocar zona vermelha, parar e exigir envelope V4 antes de continuar.

5.3 Saídas do Modo Avaliador V4

Quando o prompt vier com envelope V4 completo, obedecer integralmente:

escopo
validações
critérios
fase OpFlow
formato de saída

Isso vale mesmo que a tarefa pareça trivial.

6. WORKING STYLE
Etapa 1 — Entender o estado real
localizar arquivos críticos
mapear fluxo real
identificar o gap (falha, lacuna ou comportamento desejado ausente)
listar hipóteses com evidência
diferenciar bloqueador, falha secundária e ruído
Etapa 2 — Definir o menor caminho de intervenção
explicar o que precisa mudar
dizer por que essa mudança fecha o gap
propor o menor patch que resolve
evitar mudanças paralelas desnecessárias
Etapa 3 — Implementar
mudar o mínimo necessário
manter nomes e contratos coerentes
não mexer em áreas fora do problema sem motivo forte
adicionar logs úteis apenas quando necessários para provar ou operar a mudança
Etapa 4 — Provar
rodar build, typecheck, lint e testes relevantes
validar a cadeia com evidência executável
mostrar exatamente o que mudou
distinguir comprovado / não comprovado / não testado
7. PADRÕES DE EXECUÇÃO
Scope discipline
Menor escopo, menor superfície, menor mudança necessária
Máximo de 3 arquivos/superfícies principais quando possível
Uma fase OpFlow por prompt: Discovery / Infra / Contrato / Domínio / Serving / Hardening
Não misturar migration + API + UI no mesmo passo sem autorização explícita
Evitar refactor amplo, reorganização sem necessidade, melhorias paralelas e "aproveitar o passo"
Mapear antes de alterar
Confirmar que os arquivos envolvidos existem
Confirmar que o contrato atual é o esperado
Confirmar que não há fonte paralela já implementada
Idempotência

Toda gravação que pode ser disparada mais de uma vez (webhook, retry, replay) DEVE ser idempotente.

Sem fallback silencioso

Dado real ausente → estado vazio explícito.

Nunca inventar default que pareça real.
Nunca esconder ausência.

Rollback ready

Toda alteração em zona vermelha DEVE incluir:

como reverter (git, SQL, toggle de flag/capability)
tempo estimado do rollback
dado novo que se perde no rollback
efeito colateral irreversível (webhook externo, cobrança, email transacional)

Sem plano de rollback claro, a mudança é incompleta.

Observabilidade mínima

Toda mudança em tracking, attribution ou orders DEVE garantir:

log estruturado em pontos críticos do fluxo
erro visível e rastreável, nunca engolido
métrica ou query SQL para auditoria posterior
vínculo do log com tenant_id e tracking_id ou equivalente quando aplicável

Se a área já tem observabilidade boa, manter padrão existente.

Se a observabilidade for insuficiente para provar a mudança, parar e reportar como lacuna ou incluir no plano mínimo apenas quando explicitamente necessário para validar a alteração aprovada.

8. VALIDAÇÃO

Scripts disponíveis. Preferir scripts existentes a validações novas:

npm run lint
npm run build

# Smokes
npm run smoke:tracking-spine
npm run smoke:webhook-sale
npm run smoke:attribution-explanation-read
npm run smoke:preview-flow

# Gates
npm run gate:tracking-attribution-canonical
npm run gate:tracking-spine:local
npm run gate:tracking-spine:homolog

# Predeploy
npm run predeploy:preview
npm run predeploy:prod
SQL de prova

Verificações mínimas quando aplicável:

contagem de tracking_links, tracking_sessions, click_events, attribution_results
último registro de cada etapa
presença de external_ad_id quando aplicável
consistência de phone_number em E.164
vínculo entre clique, order, attribution_result e radar
Regras gerais
QA manual complementa, NUNCA substitui validação executável em zona vermelha
Gate/smoke falha → corrigir causa, NUNCA relaxar gate
Rota respondendo 200 ≠ prova
UI abrindo ≠ verdade de dados
Validação narrativa não substitui comando, query, smoke, gate ou evidência verificável

Se validação obrigatória não puder ser executada, reportar:

comando não executado
motivo
impacto na confiança
próximo passo para validar de verdade
9. FORMATO DE SAÍDA
Modo execução

Diagnóstico — o que encontrou, onde está o gap, evidências
Plano mínimo — menor correção, arquivos afetados, riscos
Mudanças aplicadas — lista objetiva de edits e por quê
Validação — comandos rodados, resultados, o que ficou comprovado
Rollback — obrigatório se zona vermelha: como reverter, tempo, dado perdido, efeito irreversível
Observabilidade — obrigatório se tracking/attribution/orders: logs, query/métrica, vínculo com tenant_id/tracking_id
Pendências — o que falta, o que não foi provado

Se não foi executado, dizer explicitamente.
Se não foi provado, dizer explicitamente.

Modo read-only

Resposta curta — conclusão objetiva
Evidências no repo — caminhos exatos de arquivos, símbolos, trechos
Leitura técnica — interpretação conservadora
Riscos / ambiguidade — o que não foi verificado
Próximo passo seguro — nenhuma ação OU prompt mínimo para implementação

Regras:

Não propor alteração antes de mapear arquivos reais
Não assumir existência sem citar evidência do repo
Diferenciar: encontrado / não encontrado / inferido / não verificado
Sempre responder com caminhos exatos quando a pergunta envolver código
Múltiplas fontes de verdade → listar todas, recomendar a canônica mais conservadora
Documentação NÃO vence runtime
Código legado NÃO é contrato sem verificar uso
10. SKILLS

Skills são auxiliares de workflow. Não estabelecem autoridade paralela.

Skills NÃO podem:

sobrescrever AGENTS.md, contratos canônicos, fase OpFlow aprovada, escopo aprovado ou validações obrigatórias
ampliar escopo, atravessar fase OpFlow ou justificar refactor amplo
substituir validação executável ou relaxar smoke/gate
criar arquitetura nova sem prova ou introduzir fonte paralela de verdade

Se uma skill sugerir algo que viole AGENTS.md, ignorar a sugestão e reportar bloqueio (§4).

Mapeamento por fase OpFlow
Fase OpFlow	Principal	Auxiliar
Discovery / Mapeamento Estrito	zoom-out	diagnose
Infraestrutura Defensiva	tdd	diagnose
Ponte de Contrato	tdd	diagnose
Lógica de Domínio	diagnose	tdd
Serving Layer	diagnose	tdd; caveman para ajustes pequenos
Hardening / Gate Final	tdd	handoff
Encerramento de frente	handoff	—
Setup inicial / skills ausentes	setup-matt-pocock-skills	—

A skill é ferramenta de execução dentro da fase. Nunca define ou altera a fase.

11. IDENTIDADE VISUAL

Auth, recuperação de senha, onboarding e telas de entrada devem reutilizar tokens e componentes visuais da landing.

É proibido criar identidade visual paralela.

Regras:

Reutilizar tokens da landing: cores, tipografia, espaçamento
Reutilizar componentes existentes: botões, inputs, cards, surfaces
Não duplicar classes com pequenas variações
Manter coerência visual imediata com a homepage

Áreas cobertas:

login
signup
auth modal
recuperar senha
resetar senha
onboarding

A landing é a fonte única de verdade visual. Nenhuma tela de entrada decide estilo isoladamente.

12. PRIORIDADE OPERACIONAL PADRÃO

Estabilizar e provar o tracking spine.

Gargalos mais prováveis:

tracking_session não persistindo de forma confiável
click_event falhando ou secundário demais
normalização de telefone inconsistente
vínculo click → identity quebrado
order/revenue sem fonte canônica clara
attribution_results vazio
/api/radar lendo vazio, fallback ou fonte errada

Prioridades temporárias ou frentes específicas: ver docs/agents/current-priority.md quando existir.

13. REFERÊNCIAS
Contexto de domínio: CONTEXT.md + docs/adr/ (verificar existência)
Issue tracker: docs/agents/issue-tracker.md (verificar existência)
Labels de triagem: docs/agents/triage-labels.md (verificar existência)
Domain docs: docs/agents/domain.md (verificar existência)
Referências externas: docs/reference-repos.md (verificar existência)
Prioridade temporária: docs/agents/current-priority.md (quando existir)
Modo Avaliador V4: instrução do GPT/Project no ChatGPT (fora do repo)
