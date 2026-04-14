# Site Copy Audit

Inventário atual da copy visível do Origem Ads para auditoria linha a linha.

Objetivo deste arquivo:
- concentrar a copy centralizada que já define a superfície principal
- mapear a estrutura pública atual do site
- listar a copy ainda hardcoded e fora dos contratos
- facilitar revisão de coerência, tom, promessa, acentuação e fricção de jornada

Observações:
- este snapshot reflete o branch `journey-stitching-v1` após o refactor de copy orientado a diagnóstico e decisão
- o foco principal continua em `pt-BR`
- o onboarding mantém variantes `en` e `es`, mas a variante ativa continua sendo `pt`
- ainda existem telas legadas com copy fora do contrato principal

---

## 0. Estrutura pública atual

### Landing atual em `app/page.tsx`
Ordem das seções:
1. Hero
2. Product / nova forma de ver
3. Como funciona
4. Prova de valor / exemplo de leitura
5. Depoimentos
6. Planos
7. CTA final
8. Footer

### Pricing atual em `app/pricing/page.tsx`
Estrutura:
1. Navbar pública
2. Seção de pricing
3. Footer
4. Modal de auth

### Navegação principal do produto em `lib/site/navigation.ts`
Itens principais visíveis:
- `/dashboard` → Dashboard
- `/onboarding` → Primeira leitura
- `/onboarding/integration` → Conexões
- `/help` → Ajuda
- `/pricing` → Planos

Leitura operacional:
- `/dashboard` é a superfície oficial única do produto
- `/dashboard/radar` foi rebaixado para compatibilidade de URL e redireciona para `/dashboard`
- `setup`, `analyzing` e `connect-ads` continuam existindo como rotas de apoio/legado

Nota de compatibilidade:
- `/api/radar` continua existindo como endpoint legado compatível, já alimentado pelo serving canônico
- `scripts/run_smoke_tracking_spine.cjs` cobre esse estado de compatibilidade e aceita redirect/login/alias em `/dashboard/radar`

---

## 1. Copy centralizada

### 1.1 `lib/copy/sharedCopy.ts`

#### brand
- `name`: "Origem Ads"
- `subtitle`: "Leitura simples para decidir"

#### navigation
- `dashboard`: "Dashboard"
- `activation`: "Primeira leitura"
- `integrations`: "Conexões"
- `radar`: "Leituras"
- `help`: "Ajuda"
- `plans`: "Planos"

#### actions
- `connect`: "Conectar"
- `continue`: "Continuar"
- `back`: "Voltar"
- `nextStep`: "Próximo passo"
- `whatNow`: "O que fazer agora"
- `openDashboard`: "Abrir dashboard"
- `openHelp`: "Abrir ajuda"
- `continueActivation`: "Continuar preparação"
- `openOnboarding`: "Abrir primeira leitura"

#### decisions
- `scale`: "Aumentar"
- `adjust`: "Ajustar"
- `stop`: "Parar"
- `watch`: "Observar"

#### metrics
- `salesFound`: "Vendas encontradas"
- `estimatedProfit`: "Lucro estimado"

---

### 1.2 `lib/copy/landingCopy.ts`

#### navbar
- links:
  - "Como funciona"
  - "Exemplo"
  - "Planos"
- login: "Entrar"
- signup: "Ver meu diagnóstico"

#### hero
- eyebrow: "Para quem anuncia e vende pelo WhatsApp"
- title:
  - "Veja qual anúncio"
  - "traz clientes"
  - "no WhatsApp."
- subtitle:
  - "O Origem Ads mostra o que está puxando conversa, o que pode estar só gastando verba e o que vale ajustar agora."
- primary CTA: "Ver meu diagnóstico"
- secondary CTA: "Como funciona"

#### product
- eyebrow: "Uma nova forma de ver"
- title:
  - "Menos número solto."
  - "Mais decisão simples."
- subtitle:
  - "Você não precisa olhar relatório inteiro para entender o que fazer. O Origem Ads ajuda você a ver o que está funcionando, o que perdeu força e o que merece revisão."

##### card 1
- title: "Veja o que está trazendo clientes"
- description:
  - "Entenda qual anúncio está puxando conversa de verdade e qual está só chamando atenção sem avançar."

##### card 2
- title: "Descubra onde pode haver desperdício"
- description:
  - "Veja onde a verba continua saindo, mas a resposta não aparece do jeito que deveria."

##### card 3
- title: "Saiba o que revisar primeiro"
- description:
  - "Receba uma leitura simples do que ajustar antes de mudar criativo, público ou oferta no escuro."

#### how it works
- eyebrow: "Como funciona"
- title:
  - "Poucos passos até a leitura."
  - "Sem complicar o caminho."

##### step 1
- title: "Entre e responda o essencial"
- desc: "Você diz o mínimo que o sistema precisa para montar sua primeira leitura."

##### step 2
- title: "Veja o que merece atenção"
- desc: "O Origem Ads mostra o que está trazendo conversa, o que perdeu força e o que pede revisão."

##### step 3
- title: "Decida o próximo passo"
- desc: "Ajuste campanha, criativo, oferta ou verba com uma leitura mais clara do que está acontecendo."

#### proof
- eyebrow: "Exemplo de leitura"
- title:
  - "Dado sozinho não ajuda."
  - "Leitura com próximo passo ajuda."
- subtitle:
  - "O valor do Origem Ads está em transformar sinal solto em leitura simples e ação possível."
- before title: "Antes"
- before items:
  - "Clique, alcance e custo sem direção clara"
  - "Dúvida sobre o que manter e o que mudar"
  - "Decisão no feeling"
- after title: "Depois"
- after items:
  - "Uma leitura simples do que está puxando cliente"
  - "Sinal do que perdeu força"
  - "Próximo passo mais claro"
- example title: "Como a leitura aparece"

##### example card 1
- label: "Situação observada"
- body: "Este anúncio está recebendo cliques, mas poucas conversas."

##### example card 2
- label: "O que isso pode significar"
- body: "Pode ser que a mensagem chame atenção, mas ainda não convença a chamar no WhatsApp."

##### example card 3
- label: "O que fazer agora"
- body: "Vale revisar o criativo ou a oferta antes de investir mais."

#### testimonials
- eyebrow: "Resultados"
- title:
  - "Quando fica claro,"
  - "fica mais fácil decidir."

##### testimonial 1
- quote:
  - "Eu parei de olhar um monte de número solto. Ficou claro qual campanha estava trazendo conversa de verdade."
- name: "Marina Souza"
- role: "Loja de moda"

##### testimonial 2
- quote:
  - "O melhor foi ver o que precisava de revisão sem depender de leitura técnica. Dá para agir mais rápido."
- name: "Carlos Mendes"
- role: "Clínica estética"

##### testimonial 3
- quote:
  - "Antes eu mudava campanha no chute. Agora eu sei o que manter, o que ajustar e o que observar."
- name: "Renata Lima"
- role: "Móveis sob medida"

#### final CTA
- title:
  - "Veja o que revisar primeiro."
  - "Depois decida com calma."
- subtitle:
  - "Abra sua conta e receba uma leitura simples do que está trazendo clientes e do que merece atenção agora."
- primary CTA: "Ver meu diagnóstico"
- note:
  - "Sem cartão • Primeiro diagnóstico em poucos minutos • Continue só se fizer sentido"

#### mockup
- title: "Diagnóstico rápido dos seus anúncios"
- subtitle: "Últimos 7 dias • Atualizado agora"
- highlight value: "12 conversas"
- highlight pill: "1 anúncio pede revisão"
- columns:
  - "Anúncio"
  - "Leitura"
  - "Conversas"
  - "Próximo passo"

##### row 1
- name: "Campanha WhatsApp 3"
- signal: "Traz cliente"
- conversations: "12 conversas"
- action: "Aumentar"

##### row 2
- name: "Criativo Stories"
- signal: "Pede atenção"
- conversations: "7 conversas"
- action: "Ajustar"

##### row 3
- name: "Campanha catálogo"
- signal: "Pode revisar"
- conversations: "4 conversas"
- action: "Parar"

---

### 1.3 `lib/copy/authCopy.ts`

#### page
- eyebrow: "Entrar ou criar conta"
- title: "Veja o que merece atenção nos seus anúncios."
- subtitle: "Entre para acompanhar sua leitura ou crie sua conta para abrir o primeiro diagnóstico."

#### common
- "Email"
- "seu@email.com"
- "Senha"
- "Mínimo 8 caracteres"
- "ou use email e senha"
- login Google:
  - "Entrar com Google"
  - "Entrando com Google..."
- signup Google:
  - "Criar conta com Google"
  - "Criando conta com Google..."
- hint legal signup:
  - "Para criar sua conta, aceite os Termos de Uso e a Política de Privacidade."
- "Processando..."
- "Preencha email e senha para continuar."
- "Ao criar sua conta, você aceita os"
- "Termos de Uso"
- "e a"
- "Política de Privacidade"
- "Aceite os Termos de Uso e a Política de Privacidade para continuar."
- confirmação:
  - "Conta criada. Verifique seu email e depois entre para abrir sua primeira leitura."

#### auth errors
- "Não foi possível concluir a entrada com Google. Tente novamente."

#### auth notices
- "Sua conta ainda não estava criada. Revise o aceite e continue o cadastro."
- "Revise o aceite dos Termos de Uso e da Política de Privacidade para continuar o cadastro."

#### login mode
- tab: "Entrar"
- heading: "Bem-vindo de volta"
- body: "Entre para ver o que está funcionando, o que pede revisão e o que mudou."
- modal heading: "Entrar na sua conta"
- modal body: "Entre para voltar ao dashboard e revisar seus anúncios com clareza."
- footer prompt: "Não tem conta?"
- footer action: "Criar conta"
- submit: "Entrar"

#### signup mode
- tab: "Criar conta"
- heading: "Abra seu primeiro diagnóstico"
- body: "Crie sua conta, responda o essencial e veja o que merece atenção nos seus anúncios."
- modal heading: "Criar conta"
- modal body: "Crie sua conta e siga para a primeira leitura sem cair em um caminho longo."
- helper: "Fluxo simples: crie sua conta, responda o essencial e veja o que revisar primeiro."
- footer prompt: "Já tem conta?"
- footer action: "Entrar"
- submit: "Ver meu diagnóstico"

#### plan hints
- "Plano selecionado: Diagnóstico. Continue para ver sua primeira leitura grátis."
- "Plano selecionado: Proteção. Continue para ver cedo onde sua verba pode estar sendo mal usada."
- "Plano selecionado: Lucro. Continue para acompanhar sua conta com mais contexto."

---

### 1.4 `lib/copy/pricingCopy.ts`

#### hero
- eyebrow: "Planos"
- title: "Comece vendo o que merece atenção."
- subtitle:
  - "Primeiro você vê o diagnóstico. Depois decide se quer acompanhar com mais contexto e mais clareza."
- value statement:
  - "Se você anuncia toda semana, descobrir um anúncio ruim cedo já ajuda a proteger sua verba."

#### plano Diagnóstico
- role: "Leitura inicial"
- description: "Veja seu primeiro diagnóstico antes de complicar o resto."
- gain: "Entenda quais anúncios trazem conversa e quais pedem revisão."
- features:
  - "Até 10 anúncios"
  - "Primeira leitura da conta"
  - "Sinal simples de possível desperdício"
- CTA: "Ver meu diagnóstico"

#### plano Proteção
- role: "Plano principal"
- description: "Para quem quer parar desperdício cedo."
- gain: "Receba leitura clara do que ajustar, parar ou acompanhar primeiro."
- badge: "Mais escolhido"
- features:
  - "Até 25 anúncios"
  - "Detector de dinheiro perdido"
  - "Decisões simples: parar, ajustar ou aumentar"
  - "Acompanhamento principal da conta"
- CTA: "Quero mais clareza"

#### plano Lucro
- role: "Mais contexto"
- description: "Para quem quer acompanhar com mais contexto."
- gain: "Veja também onde pode crescer com mais segurança ao longo do tempo."
- features:
  - "Até 100 anúncios"
  - "Tudo do plano Proteção"
  - "Oportunidades de aumento"
  - "Visão mais completa da conta"
- CTA: "Quero acompanhar melhor"

#### shortcuts
- eyebrow: "Próximo passo"
- title: "Entre no fluxo principal sem complicar"
- subtitle: "Crie sua conta para abrir sua primeira leitura."
- CTAs:
  - "Ver meu diagnóstico"
  - "Abrir dashboard"
  - "Abrir ajuda"

#### bucket regional
Observação operacional:
- a UI não revela mais a existência de buckets regionais
- a camada server-side continua resolvendo preço por bucket via `billingConfig`
- o visitante vê apenas um preço por plano

---

### 1.5 `lib/copy/helpCopy.ts`

#### hero
- eyebrow: "Ajuda"
- title: "Abra a tela certa e siga sem complicar"
- subtitle:
  - "Use a ajuda para voltar ao caminho principal, encontrar a página certa e entender o próximo passo com mais calma."

#### sections
- "Atalhos"
- "Vá direto para o que precisa"
- "O que cada tela faz"
- "Caminho principal"
- "Depois da primeira leitura"
- "Como transformar a leitura em rotina"

#### recommended flow
- "Abra a primeira leitura para ver o que merece atenção sem cair em um setup longo."
- "Use conexões e telas de apoio só quando precisar destravar mais contexto."
- "Volte ao dashboard para revisar o que manter, ajustar, parar ou observar."
- "Depois de novas vendas ou mudanças nas campanhas, abra o dashboard de novo para comparar o que mudou."
- CTA principal: "Abrir dashboard"
- CTA secundário: "Abrir primeira leitura"

#### return loop
- "Use a primeira leitura como ponto de partida, não como tela final."
- "Quando mexer nas campanhas, volte para ver se a leitura mudou."
- "Revise no dashboard o que merece crescer, o que pede ajuste e o que perdeu força."

---

### 1.6 `lib/copy/dashboardCopy.ts`

#### loading
- eyebrow: "Dashboard"
- title: "Montando sua leitura"
- subtitle: "Buscando os sinais mais recentes para mostrar o que merece atenção agora."

#### error
- eyebrow: "Dashboard"
- title: "Não conseguimos abrir sua leitura"
- fallback: "Os dados do dashboard não chegaram como deveriam."
- retry: "Tentar novamente"
- activation: "Continuar preparação"
- help: "Abrir ajuda"

#### header
- monitored ads: "Anúncios monitorados"
- return eyebrow: "Volte para revisar"
- return title: "Esta leitura muda quando suas campanhas mudam"
- return subtitle:
  - "Use o dashboard para acompanhar o que está funcionando, o que perdeu força e o que merece revisão."
- return items:
  - "Veja o que merece aumentar, ajustar, parar ou observar."
  - "Compare a leitura atual com o que você mudou nas campanhas."
  - "Volte rápido, veja o que mudou e decida o próximo passo."

#### handoff
- eyebrow: "Primeira leitura pronta"
- dismiss: "Continuar no dashboard"
- meaning: "O que isso pode significar"
- action: "O que revisar agora"
- continuation: "O que fazer depois"
- continuation body:
  - "Use esta leitura como ponto de partida e volte ao dashboard para revisar novas leituras e sinais de atenção."

#### empty
- eyebrow: "O que fazer agora"
- primary CTA: "Conectar anúncios"
- secondary CTA: "Continuar preparação"
- note:
  - "Assim que seus sinais começarem a chegar, volte aqui para ver o que merece atenção."

#### sections
- radar:
  - eyebrow: "O que fazer agora"
  - title: "Veja onde agir primeiro"
  - hint: "Escolha uma zona para focar o que pede atenção agora."
- kpis:
  - eyebrow: "Resumo do momento"
  - title: "Vendas encontradas e lucro estimado"
- table:
  - eyebrow: "Anúncios"
  - title: "O que merece revisão agora"
  - active filter prefix: "Filtro ativo:"
- insights:
  - eyebrow: "Leituras"
  - title: "O que está acontecendo e o que fazer agora"

---

### 1.7 `lib/copy/navigationCopy.ts`

#### brand
- label: "Origem Ads"
- subtitle: "Leitura simples para decidir"

#### primary nav
- "Dashboard"
- "Conexões"
- "Primeira leitura"
- "Ajuda"

#### secondary nav
- "Planos"

#### help quick links
- "Abrir dashboard"
  - "Volte para ver o que está funcionando, o que perdeu força e o que pede revisão."
- "Abrir conexões"
  - "Conecte Meta ou Google Ads quando precisar alimentar a leitura principal."
- "Revisar contas Meta"
  - "Use esta tela de apoio quando precisar conferir contas conectadas ou reconectar a Meta."
- "Continuar primeira leitura"
  - "Retome o caminho principal para abrir o diagnóstico sem cair em um setup longo."
- "Voltar ao início"
  - "Reabra a jornada principal quando quiser revisar o que o sistema precisa agora."
- "Ver planos"
  - "Escolha com calma até onde quer acompanhar depois da leitura inicial."

#### help topics
- "Por onde começar"
  - "Conta nova começa na primeira leitura. Depois disso, use conexões e telas de apoio só quando precisar destravar mais contexto."
- "Como voltar ao fluxo"
  - "A navegação principal leva para dashboard, primeira leitura, conexões, ajuda e planos sem te jogar em um labirinto."
- "Quando usar cada tela"
  - "Dashboard mostra o que merece atenção. Conexões alimentam a leitura. Ajuda encurta o caminho quando surgir dúvida."

---

### 1.8 `lib/copy/integrationsCopy.ts`

#### ads
- loading: "Carregando conexões Meta Ads..."
- unauth.title: "Conexões Meta Ads"
- unauth.subtitle: "Faça login para conectar as contas e seguir com a primeira leitura."
- unauth.loginLabel: "Ir para login"
- unauth.backLabel: "Voltar ao dashboard"
- header.eyebrow: "Conexões"
- header.title: "Conecte e revise suas contas Meta Ads"
- header.backLabel: "Voltar"
- header.refreshLabel: "Atualizar conexões"
- empty.title: "Nenhuma conta Meta conectada"
- empty.subtitle: "Conecte sua conta para listar contas de anúncio e alimentar a leitura principal."
- empty.primaryCtaLabel: "Conectar Meta Ads"
- empty.secondaryCtaLabel: "Abrir ajuda"
- connected.title: "Contas conectadas"
- connected.syncLabel: "Atualizar campanhas"
- connected.reconnectLabel: "Reconectar Meta Ads"

#### radar
- loading: "Carregando suas leituras..."
- unauth.title: "Login necessário"
- unauth.subtitle: "Entre na conta para abrir suas leituras de agora."
- unauth.loginLabel: "Ir para login"
- error.title: "Não foi possível abrir suas leituras"
- error.retryLabel: "Tentar novamente"
- header.eyebrow: "Leituras"
- header.title: "O que merece sua atenção agora"
- header.subtitle: "Use esta página para revisar sinais que pedem ajuste sem entrar em detalhe demais."
- header.backLabel: "Voltar ao dashboard"
- header.refreshLabel: "Atualizar"
- metrics:
  - "Em risco"
  - "Clareza da leitura"
  - "Potencial de retorno"
- insights:
  - title: "Leituras de hoje"
  - emptyTitle: "Nada urgente por agora."
  - emptySubtitle: "Volte depois de novas vendas ou mudanças nas campanhas para comparar o que mudou."
  - impactPrefix: "Em risco"
  - confidencePrefix: "Clareza"
  - footerHint: "Use o dashboard para comparar esta leitura com o restante da conta."

---

### 1.9 `lib/copy/legalCopy.ts`

#### shared
- "Voltar para o cadastro"
- "Ir para ajuda"

#### termos de uso
- title: "Termos de Uso"
- subtitle: "Regras básicas para criar conta, usar as leituras e manter o acesso em dia."
- sections:
  - "Uso da conta"
    - "Você deve informar dados reais no cadastro e manter o acesso protegido. Cada conta é destinada ao próprio negócio ou ao time autorizado por ele."
  - "Leituras e decisões"
    - "O Origem Ads mostra leituras e próximos passos para ajudar na gestão dos anúncios. A decisão final de aumentar, ajustar, parar ou observar continua sendo do usuário."
  - "Planos e continuidade"
    - "Recursos pagos, limites de uso e renovações seguem o plano contratado no momento da assinatura. Mudanças de plano ou cancelamento passam a valer conforme as regras informadas no produto."

#### política de privacidade
- title: "Política de Privacidade"
- subtitle: "Como tratamos dados de cadastro, integrações e sinais usados para gerar leituras."
- sections:
  - "Dados de cadastro"
    - "Usamos os dados informados no cadastro para autenticar sua conta, manter a segurança básica e enviar comunicações essenciais sobre acesso e uso do produto."
  - "Dados conectados"
    - "Quando você conecta fontes como Meta ou Google Ads, usamos esses dados para montar leituras, insights e próximos passos dentro do dashboard."
  - "Seus controles"
    - "Você pode revisar o uso do produto, encerrar o acesso e solicitar apoio pelos canais informados na ajuda. Mantemos apenas o necessário para operar, proteger e melhorar o serviço."

---

### 1.10 `lib/onboarding/onboardingCopy.ts` — variante ativa `pt`

#### common
- eyebrow: "Primeira leitura"
- legacyCtaLabel: "Abrir telas de apoio"
- scaffoldHint: "Se precisar, você pode revisar as telas de apoio depois do diagnóstico inicial."
- continueButtonLabel: "Continuar"
- entryEyebrow: "Primeira leitura"
- entryTitle: "Vamos abrir seu primeiro diagnóstico"
- entryPrimaryCtaLabel: "Ver meu diagnóstico"
- entrySecondaryCtaLabel: "Abrir telas de apoio"

#### step labels
- `legal`: "Termos"
- `goal`: "Foco"
- `integration`: "Conta"
- `setup`: "Apoio"
- `sync`: "Preparação"
- `insight`: "Diagnóstico"

#### goal form
- title label: "O que você quer entender primeiro?"
- options:
  - "Onde posso crescer"
  - "Quais anúncios trazem clientes"
  - "Onde posso estar perdendo dinheiro"
- "ROAS atual (estimado)"
- "ROAS desejado"
- "Ticket médio"
- "Investimento mensal em anúncios"
- submit: "Continuar"
- pending: "Salvando..."

#### integration form
- title: "Fonte principal e contexto mínimo"
- description:
  - "Marque só o que ajuda o Origem Ads a montar um diagnóstico simples sem te prender em configuração pesada."
- checklist: "Conte o mínimo necessário"
- options:
  - "Já tenho conta de anúncios pronta"
  - "Já uso pixel ou CAPI"
  - "Vendo por WhatsApp"
  - "Tenho algum tracking de pedidos ou vendas"
  - "Tenho acesso administrativo para conectar integrações"
- submit: "Continuar para o diagnóstico"
- pending: "Salvando..."
- status:
  - "Não pronto"
  - "Parcial"
  - "Pronto"

#### setup form
- diagnosisLabel: "Apoio para melhorar a leitura"
- recommendedModeLabel: "Modo recomendado"
- modes:
  - "Assistido"
  - "Guiado"
  - "Acelerado"
- goalLabel: "Seu objetivo"
- integrationStatusLabel: "Status das suas integrações"
- recommendedActionsLabel: "Ajustes extras sugeridos"
- submit: "Abrir diagnóstico"
- pending: "Salvando..."
- status:
  - "Não pronto"
  - "Parcial"
  - "Pronto"

#### sync form
- diagnosisLabel: "Preparação extra do diagnóstico"
- syncModeLabel: "Ritmo da preparação"
- confidenceLabel: "Nível inicial de clareza"
- blocksLabel: "O que ganha contexto extra aqui"
- submit: "Abrir diagnóstico"
- pending: "Iniciando..."
- mode labels:
  - "Assistido"
  - "Guiado"
  - "Acelerado"
- confidence labels:
  - "Baixo"
  - "Médio"
  - "Alto"

#### insight form
- diagnosisLabel: "Seu primeiro diagnóstico"
- headlineLabel: "O que encontramos"
- summaryLabel: "O que isso pode significar"
- decisionsLabel: "O que fazer agora"
- nextActionLabel: "O que revisar agora"
- confidenceLabel: "Nível de clareza"
- trustLabel: "Por que esta leitura faz sentido"
- followUpLabel: "O que fazer depois"
- followUpItems:
  - "Use esta análise como ponto de partida para o que você viu hoje."
  - "Abra o painel para revisar o que merece aumentar, ajustar, parar ou observar."
  - "Volte depois de novas vendas ou mudanças nas campanhas para comparar o que mudou."
- submit: "Abrir dashboard"
- pending: "Abrindo..."
- confidence:
  - "Baixo"
  - "Médio"
  - "Alto"

#### steps
- legal:
  - title: "Revisar termos"
  - subtitle: "Use esta etapa apenas se quiser confirmar os termos antes de seguir."
  - description: "A jornada principal agora começa pela sua intenção. Esta tela fica como apoio quando você quiser revisar os termos."
- goal:
  - title: "O que você quer entender primeiro?"
  - subtitle: "Escolha uma direção simples para o seu diagnóstico."
  - description: "Essa resposta ajuda o sistema a olhar primeiro para o que mais importa agora."
- integration:
  - title: "Fonte principal e contexto mínimo"
  - subtitle: "Conte só o mínimo para liberar um diagnóstico útil."
  - description: "Não vamos te prender em setup completo agora. Marque o que já existe e siga."
- setup:
  - title: "Apoio de preparação"
  - subtitle: "Esta etapa virou apoio para quem quer preparar mais contexto antes do diagnóstico."
  - description: "Se você quiser, revise estes ajustes extras. Se não, siga para o diagnóstico sem ficar preso aqui."
- sync:
  - title: "Preparação extra"
  - subtitle: "Use esta rota apenas quando quiser ganhar mais contexto antes de abrir o dashboard."
  - description: "O fluxo principal já não depende desta etapa. Ela fica como apoio para quem precisa revisar sinais antes do diagnóstico."
- insight:
  - title: "Primeiro diagnóstico"
  - subtitle: "Seu primeiro diagnóstico está pronto. Agora o dashboard vira a continuidade disso."
  - description: "Aqui você vê um primeiro ponto de partida. Depois disso, use o dashboard para revisar o que merece aumentar, ajustar, parar ou observar."

---

## 2. Copy ainda hardcoded e fora do contrato

### 2.1 `components/landing/LandingFooter.tsx`
- "(c) 2026 Origem Ads. Todos os direitos reservados."
- "Planos"
- "Entrar"
- "Suporte"

Observação:
- ainda não consome contrato central de footer

### 2.2 `app/analyzing/page.tsx`
- "Ativação"
- "Analisando seus dados iniciais"
- "Conexão concluída. Agora o sistema está preparando a primeira leitura para você entrar no dashboard com contexto, não em uma tela vazia."
- "Dados conectados"
- "Primeira leitura em processamento"
- "Próxima parada: dashboard"
- "Ver primeira leitura"
- "Voltar para ativação"
- "Abrir ajuda"

Observação:
- continua com enquadramento mais legado do que a nova jornada principal

### 2.3 `app/connect-ads/page.tsx`
#### errors
- "Não foi possível identificar seu tenant. Refaça o login e tente novamente."
- "Tabela ad_accounts não encontrada no banco. Execute as migrations pendentes."
- "Falha ao salvar a conexão da conta de anúncios. Tente novamente."

#### UI
- "Integrações"
- "Conecte suas contas Ads sem quebrar o fluxo"
- "Esta etapa liga as fontes que alimentam o dashboard. Depois de conectar, siga para a ativação para validar pixel, webhook e o primeiro insight."
- "Conectar Meta Ads"
- "Ideal para destravar contas, campanhas e leitura operacional no dashboard."
- "Conectar Google Ads"
- "Use se sua operação também depende de campanhas e conversões do Google."
- "Próxima ação"
- "Não pare nesta tela"
- "Assim que a conexão terminar, siga para a ativação. Se precisar revisar contas conectadas, abra a área de Meta Ads."
- "Continuar ativação"
- "Revisar Meta Ads"
- "Abrir ajuda"

Observação:
- é uma das rotas que mais ainda competem com a jornada principal

### 2.4 `app/setup/page.tsx`
Ponto de atenção:
- continua sendo a maior concentração de copy legacy/técnica no fluxo do produto

Principais textos visíveis:
- "Carregando onboarding..."
- "Login necessário"
- "Faça login para continuar o onboarding de ativação."
- "Ir para login"
- "Onboarding de ativação"
- "Conecte Ads e desbloqueie sua primeira decisão"
- "Objetivo deste fluxo: mostrar rapidamente quais anúncios escalar e quais pausar com explicação e confiança."
- passos:
  - "Conta criada"
  - "Pixel conectado"
  - "Webhook ativo"
  - "Primeiro insight"
- "Plano selecionado: ..."
- "1. Pixel da loja"
- "Cole este código no head do tema da sua loja."
- "2. Webhook de vendas"
- "3. First Insight Moment"
- "Analisando campanhas para gerar a primeira decisão..."
- "Alerta de risco"
- "anúncio(s) estão queimando dinheiro."
- "Nenhum anúncio crítico detectado agora. Continue alimentando dados para melhorar a confiança."
- "4. Próxima ação recomendada"
- "Com pixel e webhook ativos, abra o dashboard para decidir rápido quais anúncios escalar, ajustar ou pausar."
- "Abrir dashboard de decisão"
- "Ver planos"

Observação:
- precisa de revisão forte de copy e de simplificação estrutural

### 2.5 `app/dashboard/ads/page.tsx`
Ponto de atenção:
- já usa `integrationsCopy.ads`, mas ainda mistura erros, tabela e estados hardcoded

Hardcoded relevantes:
- status:
  - "Ativa"
  - "Desativada"
  - "Em revisão"
  - "Fechada"
  - "Indefinida"
- OAuth errors:
  - "Variáveis de ambiente Meta OAuth ausentes no servidor."
  - "Sessão expirada. Faça login novamente."
  - "Tenant não encontrado para este usuário."
  - "Falha de segurança no retorno OAuth (state inválido)."
  - "Não foi possível trocar o code pelo token Meta."
  - "Não foi possível salvar a conexão Meta no banco."
  - "Conexão cancelada no Meta OAuth."
  - "Erro OAuth: {code}"
- runtime errors:
  - "Falha ao consultar contas Meta conectadas."
  - "Conta conectada localmente. Reconexão necessária para atualizar dados no Meta."
  - "Erro de conexão ao consultar contas Meta."
- tabela:
  - "Nome"
  - "ID"
  - "Moeda"
  - "Status"

### 2.6 `app/dashboard/radar/page.tsx`
Situação atual:
- a UI legada de radar foi desativada
- a rota agora existe apenas como compatibilidade de URL
- o arquivo redireciona para `/dashboard`

Leitura operacional:
- `/dashboard/radar` não é mais superfície ativa de produto
- a compatibilidade técnica do legado permanece em `/api/radar`
- o smoke continua cobrindo esse estado de compatibilidade sem exigir a UI antiga

### 2.7 `components/product/UpsellProCard.tsx`
- "Plano Lucro"
- "Invista melhor com mais contexto da conta"
- "Você está no dia {x} do trial. O Lucro ajuda a enxergar onde aumentar com mais segurança e mais contexto."
- "Oportunidades de aumento"
- "Mais contexto da conta"
- "Escolher Lucro"

Observação:
- continua com framing comercial antigo e fora do contrato principal de pricing

---

## 3. Ordem recomendada de auditoria

### Fase 1 — promessa pública
1. `landingCopy.ts`
2. `authCopy.ts`
3. `pricingCopy.ts`

### Fase 2 — jornada principal
4. `onboardingCopy.ts` (somente `pt`)
5. `dashboardCopy.ts`
6. `helpCopy.ts`
7. `navigationCopy.ts`
8. `sharedCopy.ts`

### Fase 3 — integrações, apoio e legado
9. `integrationsCopy.ts`
10. `legalCopy.ts`
11. hardcoded em `LandingFooter`, `analyzing`, `connect-ads`, `setup`, `dashboard/ads`, `UpsellProCard`

---

## 4. Pendências claras de coesão

### 4.1 Copy ainda fora do contrato
- `components/landing/LandingFooter.tsx`
- `app/analyzing/page.tsx`
- `app/connect-ads/page.tsx`
- `app/setup/page.tsx`
- `app/dashboard/ads/page.tsx`
- `components/product/UpsellProCard.tsx`

### 4.2 Acentuação ainda inconsistente no código-fonte
- alguns contratos ainda mostram texto sem acento no source ou em partes legadas
- `legalCopy.ts` continua 100% em ASCII simples
- `setup`, `connect-ads` e `ads` ainda misturam texto sem acento em vários trechos

### 4.3 Estrutura do produto ainda com competição de fluxo
- `/setup`
- `/connect-ads`
- `/analyzing`

Leitura operacional:
- a jornada principal já está mais clara, mas essas rotas ainda disputam atenção com `landing -> signup/login -> onboarding -> diagnóstico -> dashboard`

### 4.4 Contratos de copy que ainda faltam
- `previewCopy.ts`
- `paywallCopy.ts`
- `footerCopy.ts` ou equivalente

### 4.5 Próximos blocos com maior impacto
1. normalizar o português e a acentuação das rotas legadas
2. retirar copy hardcoded de `setup`, `connect-ads` e `ads`
3. oficializar um contrato de preview/paywall para fechar a jornada principal do MVP
4. manter `/api/radar` apenas como compatibilidade técnica até auditoria específica de consumidores