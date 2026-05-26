# Reference repos

## Purpose

Este documento lista repositórios externos úteis como referência técnica e operacional para o Origem Ads.

Regras de autoridade:
- referências externas são auxiliares e não são contratos do produto
- não substituem `AGENTS.md`, `CLAUDE.md`, `CONTEXT.md`, ADRs ou código existente
- não autorizam refactor amplo
- não autorizam criação de nova fonte canônica de dados

## Canonical Origem Ads spine

Fluxo canônico do produto:

`tracking_links -> tracking_sessions/click_events -> orders -> attribution_results -> radar`

Qualquer aprendizado externo deve preservar esse spine sem criar caminhos paralelos de verdade para tracking, attribution, revenue, radar, billing ou tenant resolution.

## Repository evaluation rules

- usar referência externa apenas para aprender padrões
- antes de aplicar qualquer ideia, mapear o estado atual do repo
- aplicar mudanças em passos pequenos, com escopo explícito
- validar com comando executável e evidência verificável
- não copiar stack inteira
- não criar arquitetura paralela
- não mexer em zonas críticas sem escopo explícito aprovado

## Dub

- Papel no Origem Ads: referência principal para tracking links, short links, UTMs, analytics de link, custom domains e link attribution.
- Uso permitido:
  - estudar UX de criação de links rastreáveis
  - estudar listagem/página/detalhe de links
  - estudar analytics por link
  - estudar captura e organização de UTMs
  - estudar custom domains como referência futura
  - estudar modelos de click/conversion attribution como inspiração
- Uso proibido:
  - substituir o tracking spine do Origem Ads
  - criar nova fonte canônica de attribution
  - migrar stack para Prisma, Tinybird, PlanetScale ou similares sem decisão explícita
  - copiar arquitetura inteira
  - refatorar por impulso `/api/track`, `/r/[slug]`, `tracking_sessions`, `click_events`, `orders` ou `attribution_results`
- Risco: alto risco de overengineering ao copiar stack ou analytics pesado cedo demais.
- Prioridade: alta, mas apenas como referência para tracking links, UX e analytics de link.

## n8n

- Papel no Origem Ads: referência e ferramenta de automação periférica para webhooks, retries, conectores, alertas e fluxos operacionais.
- Uso permitido:
  - estudar desenho de automações
  - estudar webhooks e retries
  - estudar logs de execução
  - estudar conectores e credenciais
  - usar como inspiração para automações periféricas
  - modelar alertas operacionais (onboarding parado, trial acabando, falha de integração, resumo diário/semanal)
- Uso proibido:
  - usar n8n como fonte canônica de tracking
  - usar n8n como fonte canônica de attribution
  - usar n8n como fonte canônica de revenue
  - usar n8n como motor oficial de radar/decisão
  - resolver tenant isolation dentro do n8n
  - colocar dados sensíveis ou regras críticas sem espelhar no Supabase/app
  - mover lógica central do Origem Ads para workflows externos
- Risco: risco de virar core paralelo e de credenciais/automações frágeis sem governança.
- Prioridade: alta para operação periférica e baixa para arquitetura core.

## Cal.diy / Cal.com

- Papel no Origem Ads: referência de organização de SaaS grande, documentação, monorepo, agentes e padrões de engenharia.
- Uso permitido:
  - estudar organização de repositório
  - estudar `AGENTS.md`, `CLAUDE.md` e documentação de agentes
  - estudar padrões de contribuição
  - estudar comandos de validação
  - estudar estrutura de apps/packages
  - estudar disciplina de produto SaaS maduro
- Uso proibido:
  - copiar arquitetura de billing
  - adotar tRPC, monorepo complexo ou estrutura enterprise por impulso
  - usar como modelo para tracking, attribution, radar ou gates
  - copiar padrões de scheduling sem aderência ao Origem Ads
  - aumentar complexidade antes de fechar jornada, ativação e prova de valor
- Risco: complexidade prematura e cópia de arquitetura madura demais para o estágio atual.
- Prioridade: média, como referência de organização e disciplina, não como blueprint técnico central.

## Public APIs

- Papel no Origem Ads: catálogo auxiliar de descoberta de APIs públicas.
- Uso permitido:
  - descobrir APIs externas para protótipos
  - buscar referências de APIs por categoria
  - encontrar APIs para testes de integração
  - comparar padrões de autenticação, CORS, HTTPS e documentação
  - levantar ideias futuras de enriquecimento ou apoio operacional
- Uso proibido:
  - tratar APIs listadas como confiáveis sem validação
  - adicionar dependência runtime sem análise explícita
  - usar API pública como fonte canônica de tracking, attribution, revenue, radar, billing ou tenant resolution
  - colocar API pública em fluxo crítico sem fallback
  - enviar dados sensíveis (clientes, tokens, vendas, eventos) para APIs desconhecidas
  - instalar SDKs ou alterar código apenas porque a API parece útil
- Risco: alto risco de ruído, distração, dependência externa frágil e integração sem valor direto para o MVP.
- Prioridade: baixa a média, apenas com pergunta objetiva (ex.: validação de domínio, teste de webhook, enriquecimento não sensível).

## Adoption rule

Nenhuma ideia destes repositórios pode ser implementada diretamente.

Toda adoção deve virar tarefa pequena com:
- objetivo
- arquivos/superfícies afetadas
- riscos
- validação
- critério de rollback
