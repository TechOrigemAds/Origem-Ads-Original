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
    eyebrow: "Passo 2 de 3",
    title: "Conecte suas campanhas",
    subtitle:
      "E assim que o Origem Ads encontra o que vale manter, o que vale rever e onde pode haver desperdicio.",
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
    readyEyebrow: "Conexao confirmada",
    readyTitle: "Agora sua primeira leitura ja pode seguir",
    readyBody:
      "Pelo menos uma fonte ja esta conectada de verdade. Agora sim faz sentido abrir a proxima etapa.",
    pendingEyebrow: "Antes de seguir",
    pendingTitle: "Confirme pelo menos uma conexao",
    pendingBody:
      "Sem uma conta conectada de verdade, a proxima etapa parece chute. Conecte Meta ou Google primeiro e so depois siga.",
    pendingSteps: [
      "Use um dos botoes acima para conectar uma fonte real.",
      "Se voce voltar para a tela de anuncios, confirme se a conta apareceu conectada.",
      "Assim que a conexao existir de verdade, esta etapa libera a proxima leitura.",
    ],
    connectedProvidersLabel: "Fontes ja confirmadas",
    currentStatusEyebrow: "Estado atual",
    successMessage:
      "Conexao confirmada. Agora sua jornada pode seguir sem sair do fluxo principal.",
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
      adAccountsFound: "Contas encontradas",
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
    title: "Ligue sua loja Shopify ao webhook de vendas",
    subtitle:
      "Aqui o foco nao e explicar a teoria. E mostrar visualmente onde pegar cada dado para a Shopify comecar a enviar os pedidos para o Origem Ads.",
    status: {
      saved:
        "Dominio salvo. Agora voce pode repetir exatamente este valor na Shopify.",
      invalid_domain:
        "Nao conseguimos entender esse dominio. Use algo como sua-loja.myshopify.com.",
      save_failed:
        "Nao foi possivel salvar o dominio agora. Tente novamente em instantes.",
      env_missing:
        "Este ambiente nao esta pronto para mostrar os dados reais do webhook.",
    },
    cards: {
      browserLabel: "Guia visual",
      detailsLabel: "O que voce vai usar",
      domainLabel: "Dominio da loja",
      endpointLabel: "Endpoint do webhook de vendas",
      secretLabel: "Secret de validacao",
      storeDomainInputLabel: "Confirme o dominio da Shopify",
      storeDomainInputHelp:
        "Este dominio precisa bater com a loja que vai enviar os pedidos para o webhook.",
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
        title: "Abra a area de notificacoes da loja",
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
        title: "Separe o endpoint que vai receber os pedidos",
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
        title: "Use o dominio da loja e o secret correto",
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
        title: "Salve e volte para os links",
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