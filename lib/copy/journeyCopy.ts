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
    title: "Traga suas vendas reais para o Origem Ads.",
    subtitle:
      "Escolha onde suas vendas acontecem. O Origem Ads mostra o caminho mais simples para receber pedidos confirmados.",
    salesSetup: {
      eyebrow: "Vendas reais",
      title: "De onde vêm suas vendas?",
      description:
        "Você não precisa entender API. Escolha seu tipo de venda e siga pelo caminho mais simples.",
      paths: [
        {
          id: "store",
          title: "Loja ou checkout",
          description:
            "Para lojas virtuais, checkouts e gateways de pagamento.",
          examples:
            "Shopify, Nuvemshop, WooCommerce, Yampi, Cartpanda, Mercado Pago e outros.",
          actionTitle: "Crie um canal para sua loja ou checkout",
          actionDescription:
            "Use este canal para receber pedidos confirmados do seu checkout, gateway ou loja online.",
        },
        {
          id: "business_system",
          title: "CRM, ERP ou gestão",
          description:
            "Para vendas registradas em sistemas comerciais, pedidos ou PDV.",
          examples:
            "HubSpot, Pipedrive, Bling, Tiny, Omie, Conta Azul e sistemas de pedido.",
          actionTitle: "Crie um canal para seu sistema de vendas",
          actionDescription:
            "Use este canal para que seu CRM, ERP ou sistema de pedidos envie vendas confirmadas ao Origem Ads.",
        },
        {
          id: "automation",
          title: "Automação",
          description:
            "Para quem usa automações prontas ou próprias entre sistemas.",
          examples:
            "n8n, Make, Zapier, Pluga ou automação própria.",
          actionTitle: "Crie um canal para sua automação",
          actionDescription:
            "Use este canal para conectar uma automação que envie vendas confirmadas ao Origem Ads.",
        },
      ],
      technicalLinkLabel: "Tenho alguém técnico para configurar",
      technicalTitle: "Canal para configuração assistida",
      technicalDescription:
        "Gere as informações para enviar ao suporte do seu sistema, agência ou pessoa técnica.",
      actionTitle: "Crie seu canal de vendas",
      actionDescription:
        "Esse canal permite que seu sistema envie pedidos confirmados ao Origem Ads.",
      steps: [
        "Escolha onde suas vendas acontecem.",
        "Crie um canal seguro no Origem Ads.",
        "Copie as instruções para quem sistema ou suporte.",
        "Faça uma venda teste para confirmar que chegou ao Radar.",
      ],
      createLabel: "Criar canal de vendas",
      createdTitle: "Canal criado com sucesso",
      copyInstructionsLabel: "Copiar instruções para enviar",
      showTechnicalDetailsLabel: "Mostrar informações técnicas",
      hideTechnicalDetailsLabel: "Ocultar informações técnicas",
      endpointLabel: "Endpoint",
      headerLabel: "Header",
      tokenLabel: "Token",
      tokenWarning:
        "Copie agora. O token completo não será mostrado novamente.",
      payloadLabel: "Payload mínimo",
      existingTitle: "Canais criados",
      savedTokenUnavailable:
        "Token salvo com segurança. O token completo não pode ser exibido novamente.",
      emptyState: "Você ainda não criou um canal de vendas.",
      loadingLabel: "Conferindo seus canais...",
      creatingLabel: "Criando canal...",
      errorMessage: "Não foi possível atualizar seus canais agora.",
      createErrorMessage: "Não foi possível criar o canal agora.",
      retryLabel: "Tentar novamente",
      copyLabel: "Copiar",
      copiedLabel: "Copiado",
    },
    mediaSectionTitle: "Conexões complementares",
    mediaSectionDescription:
      "Use essas conexões para complementar a leitura depois que as vendas estiverem chegando.",
    providers: {
      meta: {
        title: "Meta",
        description:
          "Traga contexto das campanhas no Instagram, Facebook e WhatsApp.",
      },
      google: {
        title: "Google",
        description:
          "Traga contexto das campanhas de busca, YouTube e rede de pesquisa.",
      },
      shopify: {
        title: "Shopify",
        description:
          "Use o guia da Shopify quando sua loja vende por lá.",
      },
    },
    readyEyebrow: "Fonte conectada",
    readyTitle: "Conexao pronta para enriquecer suas leituras",
    readyBody:
      "A fonte conectada ajuda o Origem Ads a complementar sua analise com sinais das plataformas de anuncio.",
    pendingEyebrow: "Por que conectar vendas?",
    pendingTitle: "O Radar precisa das vendas",
    pendingBody:
      "Quando uma venda chega com tracking_id, o Origem Ads consegue mostrar quais anúncios trouxeram receita.",
    pendingSteps: [
      "Crie um canal para receber vendas confirmadas.",
      "Use Meta ou Google para complementar a leitura de mídia.",
      "Use Shopify quando sua loja vende por lá.",
    ],
    connectedProvidersLabel: "Fontes ja confirmadas",
    currentStatusEyebrow: "Estado atual",
    successMessage:
      "Conexao confirmada. Seus sinais de midia paga agora podem complementar as leituras do Origem Ads.",
    primaryCtaLabel: "Continuar para a leitura",
    secondaryCtaLabel: "Ver ajuda",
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
      ctaLabel: "Shopify",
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

