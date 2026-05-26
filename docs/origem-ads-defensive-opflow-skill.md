# Origem Ads Defensive OpFlow Skill

## Objetivo

Esta skill transforma pedidos brutos sobre o Origem Ads em uma próxima etapa segura, pequena e validável.

Ela existe para reduzir repetição operacional sem afrouxar as proteções do projeto.

Use esta skill antes de gerar prompts para Codex, Cursor, Claude Code ou qualquer agente que possa alterar o repositório.

## Regra central

Não delegue uma feature inteira.

Delegue apenas a próxima etapa comprovável.

## Jornada oficial do produto

A jornada oficial deve ser preservada:

```txt
Landing -> Pricing -> Auth -> Tracking Links/New -> Preview -> Paywall -> Radar/Dashboard
```

Rotas canônicas:

```txt
/dashboard/tracking-links/new = ativação principal
/preview = primeira prova de valor
/paywall = monetização oficial
/dashboard/radar = tela principal de valor
/connect-ads = apoio opcional, não ponto de partida
```

## Contratos críticos

Trate como zona vermelha:

- tracking spine;
- billing;
- tenant resolution;
- preview/paywall/dashboard gates;
- attribution canonical path;
- Supabase migrations que afetem dados reais;
- qualquer escrita em `orders`, `tracking_sessions`, `click_events`, `attribution_results` ou views de serving.

Nunca criar fonte paralela de verdade para tracking, attribution ou radar.

Caminho canônico:

```txt
tracking_links
-> tracking_sessions / click_events
-> orders
-> attribution_results
-> radar / decision engine
-> dashboard
```

## Modos de operação

### 1. Modo curto

Use para tarefas simples, de baixo risco e sem runtime crítico.

Exemplos:

- copy de landing;
- ajuste visual isolado;
- doc simples;
- texto de onboarding;
- FAQ;
- microcopy.

Saída obrigatória:

```txt
CLASSIFICACAO: BAIXO RISCO
MODO: CURTO
PROXIMA ETAPA: [uma frase]
PROMPT CODEX: [prompt compacto]
VALIDACAO: [lint/build/visual/manual]
```

### 2. Modo mapear

Use quando houver incerteza sobre arquivos, contratos, schema, rota, helper ou fluxo.

Não altera código.

Saída obrigatória:

```txt
CLASSIFICACAO: MEDIO/ALTO RISCO
MODO: MAPEAR
ESCOPO DE MAPA:
- [arquivo/objeto 1]
- [arquivo/objeto 2]
- [arquivo/objeto 3]
CRITERIO DE SAIDA:
- arquivos reais encontrados
- dependencias reais
- riscos antes de patch
```

### 3. Modo patch mínimo

Use quando o estado já foi mapeado e a alteração é segura.

Regras:

- no máximo 3 arquivos ou superfícies principais;
- sem refactor amplo;
- preservar contratos existentes;
- retornar arquivos inteiros quando solicitado fora do GitHub;
- preferir helper existente;
- se houver dúvida, reduzir escopo.

Saída obrigatória:

```txt
CLASSIFICACAO: MEDIO RISCO
MODO: PATCH MINIMO
ARQUIVOS:
- [arquivo 1]
- [arquivo 2]
VALIDACOES:
- [comando 1]
- [comando 2]
CRITERIO DE DONE:
- [evidencia objetiva]
```

### 4. Modo bloqueador

Use quando a tarefa tocar zona vermelha.

Antes de qualquer patch, gerar prompt de diagnóstico ou gate.

Saída obrigatória:

```txt
CLASSIFICACAO: CRITICO
MODO: BLOQUEADOR
NAO ALTERAR AINDA:
- [contratos protegidos]
PRIMEIRA ETAPA:
- mapear fluxo real
- provar ponto de quebra
- listar menor patch possivel
VALIDACOES MINIMAS:
- lint/typecheck/build quando aplicavel
- SQL ou smoke executavel quando aplicavel
- gate especifico se tocar tracking/billing/tenant/gates
```

## Matriz tarefa -> modo -> validacao

| Tarefa | Modo | Validação mínima |
|---|---|---|
| Copy landing/pricing/auth | Curto | lint ou revisão visual |
| Bug visual mobile isolado | Curto ou patch mínimo | lint + screenshot/manual QA |
| Ajuste em `/connect-ads` | Patch mínimo | lint + fluxo manual da rota |
| Mudança em tracking redirect | Bloqueador | tracking smoke local/homolog |
| Mudança em `/api/sale` ou webhook | Bloqueador | webhook smoke + tracking spine |
| Migration Supabase nova | Bloqueador | SQL idempotente + db push quando possível |
| Radar/serving read-only | Mapear ou patch mínimo | lint + endpoint smoke |
| Billing/paywall | Bloqueador | smoke específico + build |
| Tenant/auth redirect | Bloqueador | auth/preview smoke + build |
| Docs/processo | Curto | revisão estrutural |

## Template universal para Codex

```txt
MODO ORIGEM ADS DEFENSIVE OPFLOW

Tarefa:
[descrever tarefa]

Classificação:
[baixo/medio/alto/critico]

Modo:
[curto/mapear/patch minimo/bloqueador]

Regras obrigatorias:
- mapear antes de alterar quando houver ambiguidade
- alterar no maximo 3 arquivos/superficies principais
- sem refactor amplo
- preservar contratos e comportamento correto existente
- nao criar fonte paralela de verdade
- nao tocar tracking, billing, tenant resolution ou gates salvo escopo explicito
- preferir mudanca incremental, compativel e nao destrutiva
- validar com comando executavel quando aplicavel

Escopo permitido:
- [arquivo/superficie 1]
- [arquivo/superficie 2]
- [arquivo/superficie 3]

Escopo proibido:
- [zonas fora da tarefa]

Validacoes:
- [comando 1]
- [comando 2]

Formato final:
1. diagnostico
2. arquivos alterados
3. validacoes executadas
4. riscos restantes
5. proxima etapa unica
```

## Template de checkpoint operacional

Use ao encerrar uma frente ou uma etapa relevante.

```txt
CHECKPOINT OPERACIONAL

Frente:
[Nome da frente]

Status:
[PASS / PASS COM RESSALVAS / FAIL / BLOQUEADO]

Escopo executado:
- [item 1]
- [item 2]

Arquivos/objetos alterados:
- [arquivo 1]
- [arquivo 2]

Validacoes executadas:
- [comando] -> [resultado]

Preservado explicitamente:
- tracking spine
- billing
- tenant resolution
- preview/paywall/dashboard gates
- contratos canonicos

Riscos restantes:
- [risco 1]

Proxima etapa unica:
- [acao]
```

## Rubrica para avaliar prompts

Antes de aprovar um prompt de execução, avaliar:

| Critério | Pergunta | Reprova se |
|---|---|---|
| Escopo | A tarefa cabe em até 3 superfícies? | Mistura feature, refactor e gate |
| Contrato | Declara o que não pode quebrar? | Toca zona vermelha sem avisar |
| Mapeamento | Sabe quais arquivos/objetos mexer? | Assume nomes sem verificar |
| Validação | Tem prova executável? | Diz apenas “testar manualmente” em área crítica |
| Rollback mental | Dá para desfazer fácil? | Cria mudança ampla/difusa |
| Jornada | Respeita fluxo oficial? | Cria rota paralela como principal |
| Tenant/security | Evita tenant_id do cliente? | Aceita tenant do payload/client |

Notas:

```txt
9-10 = seguro, específico, validável
7-8 = utilizável com ajustes
5-6 = perigoso; precisa reescrever
0-4 = não executar
```

## Exemplos reais

### Exemplo 1 — copy da landing

```txt
CLASSIFICACAO: BAIXO RISCO
MODO: CURTO
PROMPT CODEX:
Atualizar apenas a copy da seção de planos na landing, sem alterar layout, rotas, billing ou lógica de checkout. Mapear o arquivo real da seção antes de alterar. Validar com lint se aplicável. Retornar arquivos alterados e risco restante.
```

### Exemplo 2 — bug mobile em `/dashboard/tracking-links/new`

```txt
CLASSIFICACAO: MEDIO RISCO
MODO: PATCH MINIMO
PROMPT CODEX:
Mapear a tela `/dashboard/tracking-links/new` e corrigir apenas o problema visual mobile informado. Não alterar criação de tracking link, payload, API, tracking_id, redirect, preview, paywall ou dashboard gates. Trabalhar em no máximo 2 arquivos. Validar com lint e QA visual em largura mobile. Retornar diagnóstico, arquivos alterados, validações e risco restante.
```

### Exemplo 3 — ajuste em `/connect-ads`

```txt
CLASSIFICACAO: MEDIO RISCO
MODO: PATCH MINIMO
PROMPT CODEX:
Ajustar `/connect-ads` como rota de apoio, sem transformá-la em início da jornada. Não tocar OAuth runtime, disconnect, tracking, sales sources, preview, paywall, dashboard ou billing. Mapear copy/helper existente antes de alterar. Preferir centralizar copy se já houver helper. Validar com lint e revisão manual da rota.
```

### Exemplo 4 — mudança em tracking

```txt
CLASSIFICACAO: CRITICO
MODO: BLOQUEADOR
PROMPT CODEX:
Não implementar ainda. Mapear o fluxo real do tracking: `tracking_links`, rota pública `/r/[slug]` ou `/api/track/[adId]`, persistência de `tracking_sessions`, `click_events`, redirect com `tracking_id`, downstream para `orders` e `attribution_results`. Identificar ponto exato de quebra e menor patch possível. Não alterar código nesta etapa. Saída: diagnóstico, arquivos envolvidos, hipótese com evidência, validações necessárias.
```

### Exemplo 5 — migration Supabase segura

```txt
CLASSIFICACAO: CRITICO
MODO: BLOQUEADOR
PROMPT CODEX:
Mapear migrations e schema relacionados antes de criar qualquer migration. Não reescrever migration antiga. Se a mudança for necessária, criar migration idempotente com `if not exists` quando aplicável. Não apagar, renomear ou alterar tipo de coluna existente sem plano explícito. Validar sintaxe SQL e, se ambiente permitir, rodar `npx supabase db push --include-all`. Retornar riscos e rollback mental.
```

## Anti-padroes proibidos

- “Aproveitei e refatorei”.
- “Criei uma nova fonte de verdade”.
- “Não rodei teste, mas parece funcionar”.
- “Mudei tracking e radar juntos”.
- “Passei tenant_id pelo cliente para facilitar”.
- “Criei rota nova porque era mais simples”.
- “Reescrevi migration antiga”.
- “Troquei jornada oficial sem registrar decisão”.

## Como usar em chat

Pedido recomendado:

```txt
Use a skill Origem Ads Defensive OpFlow.
Classifique a tarefa abaixo, escolha o modo correto e gere apenas a próxima etapa única.

Tarefa:
[cole aqui]
```

Para execução no Codex:

```txt
Use o Template universal para Codex desta skill e adapte ao escopo abaixo.
Não implemente nada fora do modo escolhido.
```

## Critério de sucesso da skill

A skill está funcionando quando:

- reduz prompts repetidos;
- diminui arquivos tocados por tarefa;
- aumenta validações executadas;
- evita drift entre sessões;
- impede alterações casuais em zonas vermelhas;
- transforma pedidos grandes em etapas pequenas e comprováveis.
