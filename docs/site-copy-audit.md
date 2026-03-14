# Site Copy Audit

Inventário da copy visível do Origem Ads para auditoria linha a linha.

Objetivo deste arquivo:
- concentrar o texto já centralizado
- listar a copy ainda hardcoded
- facilitar revisão de coerência, tom, acentuação e promessa do MVP

Observação:
- este audit considera a superfície principal em `pt-BR`
- o onboarding tem variantes `en` e `es`, mas a versão ativa hoje é `pt`
- onde a copy ainda não está centralizada, o arquivo aponta o caminho exato para migração

---

## 1. Copy centralizada

### 1.1 [lib/copy/sharedCopy.ts](/c:/Users/João%20Bosco/Origem%20Ads%20MVP/dashboard/lib/copy/sharedCopy.ts)

#### brand
- `name`: "Origem Ads"
- `subtitle`: "Assistente do lojista"

#### navigation
- `dashboard`: "Dashboard"
- `activation`: "Ativação"
- `integrations`: "Integrações"
- `radar`: "Radar"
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
- `continueActivation`: "Continuar ativação"
- `openOnboarding`: "Abrir onboarding"

#### decisions
- `scale`: "Aumentar"
- `adjust`: "Ajustar"
- `stop`: "Parar"
- `watch`: "Observar"

#### metrics
- `salesFound`: "Vendas encontradas"
- `estimatedProfit`: "Lucro estimado"

---

### 1.2 [lib/copy/landingCopy.ts](/c:/Users/João%20Bosco/Origem%20Ads%20MVP/dashboard/lib/copy/landingCopy.ts)

#### navbar
- "Como funciona"
- "Planos"
- "Resultados"
- "Entrar"
- "Ver minha análise"

#### hero
- eyebrow: "Feito para quem vende pelo WhatsApp"
- title:
  - "Veja o que realmente"
  - "está trazendo clientes"
  - "no WhatsApp."
- subtitle:
  - "O Origem Ads mostra, de forma simples, o que está funcionando, onde você pode estar perdendo dinheiro e o que fazer agora."
- primary CTA: "Ver minha análise"
- secondary CTA: "Como funciona"

#### social proof
- "Conecte as ferramentas que já fazem parte da sua operação"
- brands:
  - "Meta"
  - "Google Ads"
  - "TikTok"
  - "Shopify"
  - "Hotmart"

#### pain
- eyebrow: "O que hoje fica escondido"
- title:
  - "Pare de anunciar no escuro."
  - "Veja o que merece atenção."
- subtitle:
  - "Em vez de olhar um monte de número solto, você passa a ver de onde vêm as conversas, onde pode haver desperdício e qual é o próximo passo."

##### card 1
- kicker: "Conversas"
- title: "Você enxerga o que realmente traz cliente"
- bullets:
  - "Qual origem está puxando conversa de verdade"
  - "Qual campanha chama atenção, mas não avança"
  - "O que já merece acompanhamento"

##### card 2
- kicker: "Desperdício"
- title: "Você para de insistir no que só gasta"
- bullets:
  - "Sinal de anúncio ruim antes do prejuízo crescer"
  - "Leitura simples do que parar ou ajustar"
  - "Menos decisão no achismo"

##### card 3
- kicker: "Próximo passo"
- title: "Você entende o que fazer agora"
- bullets:
  - "O que proteger primeiro"
  - "O que pode crescer com mais segurança"
  - "O que revisar no dashboard depois"

#### how it works
- eyebrow: "Como funciona"
- title:
  - "Poucos passos até a primeira leitura."
  - "Sem complicar o caminho."

##### step 1
- title: "Conecte o básico"
- desc: "Entre, responda o essencial e diga de forma simples o que você quer entender primeiro."

##### step 2
- title: "Veja o primeiro sinal"
- desc: "O Origem Ads monta uma leitura inicial para mostrar o que parece estar funcionando e o que pede atenção."

##### step 3
- title: "Decida o próximo passo"
- desc: "Siga para o dashboard para acompanhar novas leituras, revisar mudanças e agir com mais clareza."

#### testimonials
- eyebrow: "Resultados"
- title:
  - "Quando a leitura fica clara,"
  - "a decisão anda."

##### depoimento 1
- "Em poucos minutos eu entendi qual campanha estava trazendo conversa de verdade no WhatsApp."
- "Marina Souza"
- "Loja de moda"

##### depoimento 2
- "Antes eu via clique. Agora eu vejo o que merece atenção e o que já pode parar de gastar."
- "Carlos Mendes"
- "Clínica estética"

##### depoimento 3
- "O melhor foi sair do achismo. Fica claro o que está ajudando a trazer cliente e o que não está."
- "Renata Lima"
- "Móveis sob medida"

#### final CTA
- title:
  - "Veja sua primeira leitura"
  - "antes de complicar o resto."
- subtitle:
  - "Abra sua conta, conecte o básico e entenda em poucos minutos o que está trazendo clientes no WhatsApp."
- primary CTA: "Ver minha análise"
- note:
  - "Sem cartão • Comece pela leitura inicial • Continue só se fizer sentido"

#### mockup
- title: "Visão rápida do que está trazendo clientes"
- subtitle: "Últimos 7 dias • Atualizado agora"
- highlight value: "15 conversas"
- highlight pill: "1 origem pede atenção"
- columns:
  - "Origem"
  - "Sinal"
  - "Conversas"
  - "O que fazer"

##### row 1
- "Campanha WhatsApp 3"
- "Forte"
- "12 conversas"
- "Aumentar"

##### row 2
- "Criativo Stories"
- "Atenção"
- "7 conversas"
- "Ajustar"

##### row 3
- "Campanha catálogo"
- "Fraco"
- "4 conversas"
- "Parar"

---

### 1.3 [lib/copy/authCopy.ts](/c:/Users/João%20Bosco/Origem%20Ads%20MVP/dashboard/lib/copy/authCopy.ts)

#### page
- "Entrar ou criar conta"
- "Entre e veja o que está trazendo clientes no WhatsApp."
- "Entre para acompanhar sua visão ou crie sua conta para abrir a primeira leitura."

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
- "Para criar sua conta, aceite os Termos de Uso e a Política de Privacidade."
- "Processando..."
- "Preencha email e senha para continuar."
- "Ao criar sua conta, você aceita os"
- "Termos de Uso"
- "e a"
- "Política de Privacidade"
- "Aceite os Termos de Uso e a Política de Privacidade para continuar."
- "Conta criada. Verifique seu email e depois entre para abrir sua primeira leitura."

#### auth errors
- "Não foi possível concluir a entrada com Google. Tente novamente."

#### auth notices
- "Sua conta ainda não estava criada. Revise o aceite e continue o cadastro."
- "Revise o aceite dos Termos de Uso e da Política de Privacidade para continuar o cadastro."

#### login mode
- "Entrar"
- "Bem-vindo de volta"
- "Entre para acompanhar o que está funcionando e o que pede atenção."
- "Entrar na sua conta"
- "Entre para abrir o dashboard e continuar de onde parou."
- "Não tem conta?"
- "Criar conta"

#### signup mode
- "Criar conta"
- "Comece sem complicar"
- "Crie sua conta, responda o essencial e abra sua primeira leitura."
- "Crie sua conta e siga para a primeira leitura sem complicar o caminho."
- "Fluxo simples: crie sua conta, responda o essencial e veja o primeiro sinal."
- "Já tem conta?"
- "Criar conta grátis"

#### plan hints
- "Plano selecionado: Diagnóstico. Continue para ver sua primeira leitura grátis."
- "Plano selecionado: Proteção. Continue para ver cedo onde você pode estar perdendo dinheiro."
- "Plano selecionado: Lucro. Continue para acompanhar com mais contexto e segurança."

---

### 1.4 [lib/copy/pricingCopy.ts](/c:/Users/João%20Bosco/Origem%20Ads%20MVP/dashboard/lib/copy/pricingCopy.ts)

#### hero
- eyebrow: "Planos"
- title: "Veja valor primeiro. Continue só se fizer sentido."
- subtitle:
  - "O Origem Ads existe para mostrar onde você está perdendo dinheiro e o que está trazendo clientes no WhatsApp."
- value statement:
  - "Se você gasta com anúncios, descobrir um anúncio ruim cedo já pode pagar o Origem Ads."

#### plano Diagnóstico
- name: "Diagnóstico"
- role: "Leitura inicial"
- description: "Veja seu primeiro sinal do que está trazendo clientes no WhatsApp."
- gain: "Entenda rápido o que merece atenção antes de investir mais."
- features:
  - "Até 10 anúncios"
  - "Leitura inicial da conta"
  - "Sinal simples de possível desperdício"
- CTA: "Começar grátis"

#### plano Proteção
- name: "Proteção"
- role: "Plano principal"
- description: "Pare de perder dinheiro com anúncios ruins."
- gain: "Receba alertas claros sobre o que parar, ajustar ou observar primeiro."
- badge: "Mais escolhido"
- features:
  - "Até 25 anúncios"
  - "Detector de dinheiro perdido"
  - "Decisões simples: parar, ajustar ou aumentar"
  - "Dashboard com a visão principal da conta"
- CTA: "Começar agora"

#### plano Lucro
- name: "Lucro"
- role: "Mais contexto"
- description: "Veja também onde vale investir mais."
- gain: "Acompanhe o que proteger e o que pode crescer com mais contexto."
- features:
  - "Até 100 anúncios"
  - "Tudo do plano Proteção"
  - "Oportunidades de aumento"
  - "Visão mais completa da conta"
- CTA: "Assinar plano"

#### shortcuts
- "Próximo passo"
- "Entre no fluxo principal sem complicar"
- "Crie sua conta para abrir a primeira leitura."
- "Criar conta"
- "Abrir dashboard"
- "Abrir ajuda"

---

### 1.5 [lib/copy/helpCopy.ts](/c:/Users/João%20Bosco/Origem%20Ads%20MVP/dashboard/lib/copy/helpCopy.ts)

#### hero
- "Ajuda"
- "Use a primeira leitura como ponto de partida"
- "Abra a tela certa, retome a jornada principal e volte ao dashboard para acompanhar o que mudou nos seus anúncios."

#### sections
- "Atalhos"
- "Vá direto para o que precisa"
- "O que cada tela faz"
- "Fluxo principal"
- "Acompanhamento"
- "Como transformar a primeira leitura em rotina"

#### recommended flow
- "Comece pelo onboarding para chegar mais cedo a uma primeira leitura útil."
- "Use integrações e ativação como apoio quando precisar destravar mais contexto."
- "Abra o dashboard para decidir o que fazer agora."
- "Volte ao dashboard depois de novas vendas, ajustes ou mudanças nos anúncios."

#### return loop
- "Use a primeira leitura como referência do que você viu hoje."
- "Depois de mexer nas campanhas, volte para comparar o que mudou."
- "Consulte o dashboard de novo para revisar sinais de aumentar, ajustar, parar ou observar."

---

### 1.6 [lib/copy/dashboardCopy.ts](/c:/Users/João%20Bosco/Origem%20Ads%20MVP/dashboard/lib/copy/dashboardCopy.ts)

#### loading
- "Dashboard"
- "Montando sua leitura"
- "Buscando os sinais mais recentes para mostrar o que fazer agora."

#### error
- "Dashboard"
- "Não conseguimos montar sua leitura"
- "Os dados do dashboard não chegaram."
- "Tentar novamente"
- "Continuar ativação"
- "Abrir ajuda"

#### header
- "Anúncios monitorados"
- "Acompanhe o que muda"
- "Esta leitura é o ponto de partida do seu acompanhamento"
- "Volte ao dashboard para revisar novas leituras quando seus sinais, vendas e anúncios mudarem."
- items:
  - "Revise o que merece aumentar, ajustar, parar ou observar."
  - "Compare a leitura atual com o que você mudou nas campanhas."
  - "Use o dashboard como uma rotina curta para acompanhar o que mudou."

#### handoff
- "Primeira leitura pronta"
- "Continuar no dashboard"
- "O que isso significa"
- "O que fazer agora"
- "O que acontece depois"
- "Use esta leitura como ponto de partida e volte ao dashboard para revisar novas leituras e sinais de ajuste."

#### empty
- "O que fazer agora"
- "Conectar integrações"
- "Continuar ativação"
- "Assim que seus sinais começarem a chegar, volte aqui para revisar as próximas leituras."

#### radar section
- "O que fazer agora"
- "Veja onde agir primeiro"
- "Escolha uma zona para focar os anúncios."

#### KPI section
- "Resumo do momento"
- "Vendas encontradas e lucro estimado"

#### table section
- "Anúncios"
- "O que merece sua atenção agora"
- "Filtro ativo:"

#### insights section
- "Leituras"
- "O que fazer agora e o que acompanhar"

---

### 1.7 [lib/copy/navigationCopy.ts](/c:/Users/João%20Bosco/Origem Ads MVP/dashboard/lib/copy/navigationCopy.ts)

#### brand
- "Origem Ads"
- "Assistente do lojista"

#### primary nav
- "Dashboard"
- "Integrações"
- "Ativação"
- "Radar"
- "Ajuda"

#### secondary nav
- "Planos"

#### help quick links
- "Abrir dashboard"
- "Volte para a leitura principal e veja o que fazer agora com mais clareza."
- "Abrir integrações"
- "Conecte Meta ou Google Ads quando precisar alimentar o dashboard."
- "Revisar integrações Meta"
- "Use esta tela de apoio quando precisar conferir contas conectadas ou reconectar a Meta."
- "Continuar ativação"
- "Passe por pixel, webhook e leitura inicial sem perder o contexto do fluxo."
- "Voltar ao onboarding"
- "Retome a jornada guiada para chegar ao dashboard com o próximo passo claro."
- "Ver planos"
- "Veja qual plano faz mais sentido para seu momento sem sair do fluxo principal."

#### help topics
- "Onde começar"
- "Conta nova começa no onboarding. Depois disso, use integrações e ativação para preparar o dashboard."
- "Como voltar ao fluxo"
- "A barra superior leva para dashboard, integrações, ativação, ajuda e planos sem trocar os nomes pelo caminho."
- "Quando usar cada tela"
- "Dashboard mostra o que fazer agora. Integrações conectam dados. Ativação prepara a primeira leitura. Radar aprofunda sinais."

---

### 1.8 [lib/copy/integrationsCopy.ts](/c:/Users/João%20Bosco/Origem%20Ads%20MVP/dashboard/lib/copy/integrationsCopy.ts)

#### ads
- loading: "Carregando integrações Meta Ads..."
- unauth.title: "Integrações Meta Ads"
- unauth.subtitle: "Faça login para conectar as contas do lojista e seguir com a ativação."
- unauth.loginLabel: "Ir para login"
- unauth.backLabel: "Voltar ao dashboard"
- header.eyebrow: "Integrações"
- header.title: "Conecte e revise suas contas Meta Ads"
- header.backLabel: "Voltar"
- header.refreshLabel: "Atualizar integrações"
- empty.title: "Nenhuma conta Meta conectada"
- empty.subtitle: "Conecte sua conta para listar contas de anúncio e liberar a sincronização das campanhas."
- empty.primaryCtaLabel: "Conectar Meta Ads"
- empty.secondaryCtaLabel: "Abrir ajuda"
- connected.title: "Contas conectadas"
- connected.syncLabel: "Sincronizar campanhas"
- connected.reconnectLabel: "Reconectar Meta Ads"

#### radar
- loading: "Carregando suas leituras..."
- unauth.title: "Login necessário"
- unauth.subtitle: "Entre na conta para abrir suas leituras de agora."
- unauth.loginLabel: "Ir para login"
- error.title: "Não foi possível abrir suas leituras"
- error.retryLabel: "Tentar novamente"
- header.eyebrow: "Radar"
- header.title: "O que merece sua atenção agora"
- header.subtitle: "Use esta página para revisar sinais que pedem ajuste sem entrar em detalhe demais."
- header.backLabel: "Voltar ao dashboard"
- header.refreshLabel: "Atualizar"
- metrics:
  - "Em risco"
  - "Clareza da leitura"
  - "Potencial de retorno"
- insights:
  - "Decisões de hoje"
  - "Nada urgente por agora."
  - "Volte depois de novas vendas ou mudanças nas campanhas para comparar o que mudou."
  - "Em risco"
  - "Clareza"
  - "Use o dashboard para comparar esta leitura com o restante da conta."

---

### 1.9 [lib/copy/legalCopy.ts](/c:/Users\João%20Bosco/Origem%20Ads%20MVP/dashboard/lib/copy/legalCopy.ts)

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

### 1.10 [lib/onboarding/onboardingCopy.ts](/c:/Users/João%20Bosco/Origem%20Ads%20MVP/dashboard/lib/onboarding/onboardingCopy.ts) — variante ativa `pt`

#### common
- eyebrow: "Ativação"
- legacyCtaLabel: "Abrir integrações diretas"
- scaffoldHint: "Se precisar de mais contexto técnico, você pode abrir as rotas de apoio depois da primeira leitura."
- continueButtonLabel: "Continuar"
- entryEyebrow: "Ativação"
- entryTitle: "Veja o que fazer primeiro nos seus anúncios"
- entrySubtitle: "Responda o essencial agora e receba sua primeira leitura sem cair em configuração pesada."
- entryPrimaryCtaLabel: "Começar"
- entrySecondaryCtaLabel: "Abrir integrações diretas"

#### step labels
- "Termos"
- "Objetivo"
- "Conta"
- "Ativação"
- "Preparação"
- "Leitura"

#### goal form
- "O que você quer resolver primeiro?"
- "Encontrar onde aumentar"
- "Entender se seus anúncios trazem venda"
- "Parar desperdício"
- "ROAS atual (estimado)"
- "ROAS desejado"
- "Ticket médio"
- "Investimento mensal em anúncios"
- "Continuar"
- "Salvando..."

#### integration form
- title: "Fonte principal e contexto mínimo"
- description: "Marque só o que ajuda o Origem Ads a liberar uma primeira leitura plausível sem te prender em setup pesado."
- checklistLabel: "Conte o mínimo necessário agora"
- options:
  - "Já tenho conta de anúncios pronta"
  - "Já uso pixel ou CAPI"
  - "Vendo por WhatsApp"
  - "Tenho algum tracking de pedidos ou vendas"
  - "Tenho acesso administrativo para conectar integrações"
- submit: "Continuar para a leitura"
- pending: "Salvando..."
- status:
  - "Não pronto"
  - "Parcial"
  - "Pronto"

#### setup form
- "Apoio para preparar melhor a leitura"
- "Modo recomendado"
- "Assistido"
- "Guiado"
- "Acelerado"
- "Seu objetivo"
- "Status das suas integrações"
- "Ajustes extras sugeridos"
- "Abrir primeira leitura"
- "Salvando..."
- status:
  - "Não pronto"
  - "Parcial"
  - "Pronto"

#### sync form
- "Preparação extra da leitura"
- "Ritmo da preparação"
- "Nível inicial de clareza"
- "O que ganha contexto extra aqui"
- "Abrir primeira leitura"
- "Iniciando..."
- mode labels:
  - "Assistido"
  - "Guiado"
  - "Acelerado"
- confidence labels:
  - "Baixo"
  - "Médio"
  - "Alto"

#### insight form
- "Sua primeira leitura guiada"
- "O que o sistema encontrou"
- "O que isso significa"
- "Suas primeiras decisões"
- "O que fazer agora"
- "Nível de clareza"
- "Por que confiar minimamente nisso"
- follow up label: "Depois desta leitura"
- follow up items:
  - "Use esta leitura como ponto de partida para o que você viu hoje."
  - "Abra o dashboard para revisar o que merece aumentar, ajustar, parar ou observar."
  - "Volte depois de novas vendas ou mudanças nas campanhas para comparar o que mudou."
- submit: "Abrir dashboard"
- pending: "Abrindo..."
- confidence:
  - "Baixo"
  - "Médio"
  - "Alto"

#### steps

##### legal
- title: "Revisar termos"
- subtitle: "Use esta etapa apenas se quiser confirmar os termos antes de seguir."
- description: "A jornada principal agora começa pela sua intenção. Esta tela fica como apoio quando você quiser revisar os termos."
- primary: "Continuar"
- secondary: "Voltar"

##### goal
- title: "O que você quer resolver primeiro?"
- subtitle: "Escolha uma direção simples para a sua primeira leitura."
- description: "Essa resposta ajuda o sistema a olhar primeiro para o que mais importa agora."
- primary: "Continuar para integrações"
- secondary: "Voltar"

##### integration
- title: "Fonte principal e contexto mínimo"
- subtitle: "Conte só o mínimo para liberar uma leitura útil."
- description: "Não vamos te prender em setup completo agora. Marque o que já existe e siga."
- primary: "Continuar para a leitura"
- secondary: "Voltar"

##### setup
- title: "Apoio de ativação"
- subtitle: "Esta etapa virou apoio para quem quer preparar mais contexto antes da leitura."
- description: "Se você quiser, revise estes ajustes extras. Se não, siga para a primeira leitura sem ficar preso aqui."
- primary: "Abrir primeira leitura"
- secondary: "Voltar"

##### sync
- title: "Preparação extra"
- subtitle: "Use esta rota apenas quando quiser ganhar mais contexto antes de abrir o dashboard."
- description: "O fluxo principal já não depende desta etapa. Ela fica como apoio para quem precisa revisar sinais antes da leitura."
- primary: "Abrir primeira leitura"
- secondary: "Voltar"

##### insight
- title: "Primeira leitura"
- subtitle: "Sua primeira leitura está pronta. Agora o dashboard vira a continuidade disso."
- description: "Aqui você vê um primeiro ponto de partida. Depois disso, use o dashboard para revisar o que merece aumentar, ajustar, parar ou observar."
- primary: "Abrir dashboard"
- secondary: "Voltar"

---

## 2. Copy ainda hardcoded e fora do contrato

### 2.1 [components/landing/LandingFooter.tsx](/c:/Users/João%20Bosco/Origem%20Ads%20MVP/dashboard/components/landing/LandingFooter.tsx)
- "(c) 2026 Origem Ads. Todos os direitos reservados."
- "Planos"
- "Entrar"
- "Suporte"

### 2.2 [app/analyzing/page.tsx](/c:/Users/João%20Bosco/Origem%20Ads%20MVP/dashboard/app/analyzing/page.tsx)
- "Ativação"
- "Analisando seus dados iniciais"
- "Conexão concluída. Agora o sistema está preparando a primeira leitura para você entrar no dashboard com contexto, não em uma tela vazia."
- "Dados conectados"
- "Primeira leitura em processamento"
- "Próxima parada: dashboard"
- "Ver primeira leitura"
- "Voltar para ativação"
- "Abrir ajuda"

### 2.3 [app/connect-ads/page.tsx](/c:/Users/João%20Bosco/Origem%20Ads%20MVP/dashboard/app/connect-ads/page.tsx)
- errors:
  - "Não foi possível identificar seu tenant. Refaça o login e tente novamente."
  - "Tabela ad_accounts não encontrada no banco. Execute as migrations pendentes."
  - "Falha ao salvar a conexão da conta de anúncios. Tente novamente."
- UI:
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

### 2.4 [app/setup/page.tsx](/c:/Users/João%20Bosco/Origem%20Ads%20MVP/dashboard/app/setup/page.tsx)
Ponto de atenção: esta é uma das maiores concentrações de copy legacy/técnica.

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

### 2.5 [app/dashboard/ads/page.tsx](/c:/Users/João%20Bosco/Origem%20Ads%20MVP/dashboard/app/dashboard/ads/page.tsx)
Ponto de atenção: usa `integrationsCopy`, mas ainda mantém textos hardcoded de erro, tabela e OAuth.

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

### 2.6 [app/dashboard/radar/page.tsx](/c:/Users/João%20Bosco/Origem%20Ads%20MVP/dashboard/app/dashboard/radar/page.tsx)
Ponto de atenção: mistura `integrationsCopy.radar` com bastante texto interno hardcoded.

Hardcoded relevantes:
- auth/runtime:
  - "Faça login para acessar o radar."
  - "Não foi possível resolver o tenant da sessão."
  - "Falha ao carregar /api/radar."
  - "Erro de conexão ao carregar o radar."
- labels de decisão:
  - "Parar"
  - "Aumentar"
  - "Ajustar"
  - "Observar"
- fallback de insight:
  - "Leitura gerada automaticamente."
- métricas:
  - "Potencial em 7 dias: R$ ..."
- header de bloco:
  - "{n} leitura(s) para revisar"
  - "Conta conectada pronta para revisão."

### 2.7 [components/product/UpsellProCard.tsx](/c:/Users/João%20Bosco/Origem%20Ads%20MVP/dashboard/components/product/UpsellProCard.tsx)
- "Plano Lucro"
- "Invista melhor com mais contexto da conta"
- "Você está no dia {x} do trial. O Lucro ajuda a enxergar onde aumentar com mais segurança e mais contexto."
- "Oportunidades de aumento"
- "Mais contexto da conta"
- "Escolher Lucro"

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

### Fase 3 — integrações e legado
8. `integrationsCopy.ts`
9. `legalCopy.ts`
10. hardcoded em `connect-ads`, `setup`, `analyzing`, `dashboard/ads`, `dashboard/radar`

---

## 4. Pendências claras de coesão

### Acentuação ainda inconsistente
- `sharedCopy.ts`
- `helpCopy.ts`
- `dashboardCopy.ts`
- `navigationCopy.ts`
- `legalCopy.ts`
- partes de `integrationsCopy.ts`

### Linguagem legacy/técnica ainda viva
- `setup/page.tsx`
- `connect-ads/page.tsx`
- `dashboard/ads/page.tsx`
- `dashboard/radar/page.tsx`
- `UpsellProCard.tsx`

### Contratos de copy que ainda faltam
- `previewCopy.ts`
- `paywallCopy.ts`

### Fluxos que ainda competem com a jornada principal
- `/setup`
- `/connect-ads`
- `/analyzing`

