export const journeyCopy = {
  setup: {
    eyebrow: "Setup oficial",
    title: "Agora vamos alimentar o radar.",
    subtitle:
      "O proximo passo nao e abrir o dashboard vazio. E criar os links que vao rastrear campanhas, alimentar a tabela e dar base real para o radar.",
    points: [
      "Crie o primeiro Tracking Link para comecar a rastrear a origem das conversas.",
      "Veja na tabela o que ja esta sendo monitorado e quais campanhas estao ligadas a cada link.",
      "Com o tracking rodando, o radar passa a mostrar o que escalar, ajustar ou pausar.",
    ],
    primaryCtaLabel: "Criar meu primeiro link",
    secondaryCtaLabel: "Ver Tracking Links",
  },
  connectAds: {
    title: "Conecte suas fontes de anuncio",
    subtitle:
      "Meta e Google ajudam a enriquecer sua leitura com sinais de midia paga. Voce pode conectar uma fonte agora ou continuar criando suas origens rastreaveis.",
    providers: {
      meta: {
        title: "Conectar Meta",
        description:
          "Use quando suas campanhas principais rodam no Instagram, Facebook ou WhatsApp.",
      },
      google: {
        title: "Conectar Google",
        description:
          "Use quando parte da sua verba tambem passa por campanhas do Google.",
      },
      shopify: {
        title: "Guia Shopify",
        description:
          "Abra a configuracao guiada para ligar pedidos da loja ao webhook de vendas sem depender de OAuth.",
      },
    },
    readyEyebrow: "Fonte conectada",
    readyTitle: "Conexao pronta para enriquecer suas leituras",
    readyBody:
      "A fonte conectada ajuda o Origem Ads a complementar sua analise com sinais das plataformas de anuncio.",
    pendingEyebrow: "Conexoes de apoio",
    pendingTitle: "Conecte quando fizer sentido",
    pendingBody:
      "As conexoes ajudam a complementar sua leitura com sinais das plataformas de anuncio. A leitura principal continua vindo das origens rastreaveis que voce cria no Origem Ads.",
    pendingSteps: [
      "Conecte Meta ou Google para enriquecer a analise quando suas campanhas estiverem nessas plataformas.",
      "Use o Guia Shopify se quiser ligar pedidos da loja ao webhook de vendas.",
      "Voce tambem pode continuar pelos Tracking Links para criar suas origens rastreaveis.",
    ],
    connectedProvidersLabel: "Fontes ja confirmadas",
    currentStatusEyebrow: "Estado atual",
    successMessage:
      "Conexao confirmada. Seus sinais de midia paga agora podem complementar as leituras do Origem Ads.",
    primaryCtaLabel: "Continuar para a leitura",
    secondaryCtaLabel: "Abrir ajuda",
    nextActionLabels: {
      open_preview: "Abrir primeira leitura",
      review_bindings: "Revisar meus links",
      create_first_link: "Criar meu primeiro link",
      retry_sync: "Tentar novamente",
      wait_for_processing: "Atualizar status",
    },
    summaryLabels: {
      connectedProvidersCount: "Fontes conectadas",
      campaignsFound: "Campanhas",
      adsFound: "Anuncios",
      matchedOrigins: "Origens reconhecidas",
      unmatchedCampaigns: "Campanhas sem vinculo",
    },
    warnings: {
      post_connect_sync_failed:
        "A conexao foi recebida, mas ainda nao conseguimos concluir a leitura desta conta.",
      no_tracking_links_to_bind:
        "Ainda nao existe link em circulacao para ligar com as campanhas encontradas.",
      inventory_without_bindings:
        "Encontramos inventario na conta, mas ainda falta ligar isso as suas origens principais.",
    },
    shopifySetup: {
      href: "/connect-ads/shopify",
      ctaLabel: "Abrir guia Shopify",
    },
    errors: {
      tenant_not_found:
        "Nao foi possivel identificar sua conta. Faca login de novo e tente mais uma vez.",
      ad_accounts_missing:
        "A conexao ainda nao esta pronta deste lado. Tente novamente em instantes.",
      save_failed:
        "Nao conseguimos guardar a conexao agora. Tente novamente em instantes.",
      invalid_state:
        "A conexao voltou sem confirmacao suficiente. Tente iniciar de novo.",
      oauth_denied: "A conexao foi cancelada antes de terminar.",
      token_exchange_failed:
        "Nao foi possivel concluir a conexao agora. Tente novamente em instantes.",
      token_validation_failed:
        "A conexao foi recebida, mas ainda nao ficou pronta para seguir.",
      meta_env_missing: "A conexao Meta ainda nao esta pronta neste ambiente.",
      fallback: "Nao foi possivel concluir a conexao agora. Tente novamente.",
    },
  },
  shopifyGuide: {
    eyebrow: "Conexao guiada",
    title: "Configure o webhook da Shopify",
    subtitle:
      "Aqui o foco nao e explicar a teoria. E mostrar visualmente onde pegar cada dado para a Shopify comecar a enviar os pedidos para o Origem Ads.",
    status: {
      saved: "Dominio confirmado.",
      invalid_domain:
        "Nao conseguimos entender esse dominio. Use algo como sua-loja.myshopify.com.",
      save_failed:
        "Nao foi possivel salvar o dominio agora. Tente novamente em instantes.",
      env_missing:
        "Este ambiente nao esta pronto para mostrar os dados reais do webhook.",
    },
    cards: {
      browserLabel: "Guia visual",
      detailsLabel: "Copie para a Shopify",
      domainLabel: "Dominio",
      endpointLabel: "Endpoint",
      secretLabel: "Secret de validacao",
      storeDomainInputLabel: "Confirme o domínio",
      storeDomainInputHelp: "Use o domínio da loja que vai enviar os pedidos.",
      saveDomainLabel: "Salvar dominio",
      saveDomainPendingLabel: "Salvando dominio...",
      missingDomainTitle: "Antes de configurar na Shopify",
      missingDomainBody:
        "Salve o dominio da loja primeiro para o Origem Ads reconhecer de onde os pedidos estao vindo.",
      configuredDomainTitle: "Dominio pronto para conferencia",
      configuredDomainBody:
        "Use o mesmo dominio abaixo na Shopify para evitar falha de validacao no webhook.",
      noteTitle: "Como essa conexao funciona",
      noteBody:
        "Shopify entra aqui como configuracao guiada, nao como botao automatico de OAuth. O objetivo e deixar o caminho claro sem inventar uma automacao que ainda nao esta pronta.",
    },
    steps: [
      {
        number: "1",
        title: "Abra Notifications > Webhooks",
        body:
          "Entre nas configuracoes da Shopify e siga ate a area onde os webhooks de pedido sao criados e revisados.",
        shotTitle: "Settings > Notifications > Webhooks",
        shotLines: [
          "Settings",
          "Notifications",
          "Webhooks",
          "Criar webhook",
        ],
        focusLabel: "Procure a area de webhooks de pedido",
      },
      {
        number: "2",
        title: "Copie o endpoint",
        body:
          "Ao criar o webhook, deixe pronto o endereco exato do Origem Ads e confirme que o envio sera em JSON.",
        shotTitle: "Formulario do webhook",
        shotLines: [
          "Evento de pedido",
          "Formato JSON",
          "URL do endpoint",
          "Salvar webhook",
        ],
        focusLabel: "Cole o endpoint exatamente como aparece na lateral",
      },
      {
        number: "3",
        title: "Cole domínio e secret",
        body:
          "Separe o dominio real da loja e o mesmo secret usado para assinar o webhook. Esses dois dados precisam bater aqui e na Shopify.",
        shotTitle: "Validacao do webhook",
        shotLines: [
          "Dominio da loja",
          "Secret de validacao",
          "Assinatura HMAC",
          "Conferir antes de salvar",
        ],
        focusLabel: "Dominio e secret precisam apontar para a mesma loja",
      },
      {
        number: "4",
        title: "Finalize e volte aos links",
        body:
          "Depois de salvar na Shopify, volte para os Tracking Links e acompanhe se os pedidos estao entrando de forma consistente.",
        shotTitle: "Revisao final",
        shotLines: [
          "Webhook salvo",
          "Pedido teste recebido",
          "Voltar para Tracking Links",
          "Continuar leitura",
        ],
        focusLabel: "Feche a configuracao e siga para os links",
      },
    ],
    actions: {
      backLabel: "Voltar para conexoes",
      forwardLabel: "Seguir pelos links",
    },
  },
  analyzing: {
    eyebrow: "Passo 3 de 3",
    title: "Vamos abrir sua primeira leitura com honestidade.",
    subtitle:
      "Aqui voce so segue quando quiser. Sem loading encenado e sem te prender em espera falsa.",
    steps: [
      "Campanhas recebidas",
      "Primeiros sinais avaliados",
      "Leitura pronta para abrir",
    ],
    readyTitle: "Sua primeira leitura ja pode ser aberta",
    readyBody:
      "Ja existe sinal suficiente para mostrar o que merece atencao agora.",
    waitingTitle: "Ainda estamos recebendo os primeiros sinais",
    waitingBody:
      "Sua leitura inicial pode levar um pouco mais para ficar clara. Mesmo assim, voce ja pode abrir a primeira leitura e ver o que merece atencao.",
    primaryCtaLabel: "Abrir primeira leitura",
    secondaryCtaLabel: "Voltar para conexoes",
  },
} as const;