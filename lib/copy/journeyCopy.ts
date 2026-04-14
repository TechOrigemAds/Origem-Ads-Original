export const journeyCopy = {
  setup: {
    eyebrow: "Caminho atualizado",
    title: "O começo agora é criar um link.",
    subtitle:
      "O próximo passo útil não é abrir um painel vazio nem cair em um setup longo. É criar o link que vai colocar seu anúncio, campanha ou canal em circulação e dar base real para a leitura.",
    points: [
      "Crie o primeiro link para começar pelo que é concreto.",
      "Use a library para ver o que já está em circulação e o que ainda pede organização.",
      "Com os links rodando, a leitura passa a mostrar o que ajustar, observar, parar ou escalar.",
    ],
    primaryCtaLabel: "Criar meu primeiro link",
    secondaryCtaLabel: "Ver meus links",
  },
  connectAds: {
    eyebrow: "Conexões como apoio",
    title: "Conecte suas campanhas quando quiser mais contexto.",
    subtitle:
      "As conexões ajudam a enriquecer a leitura, mas não são mais o começo obrigatório da jornada. Primeiro o produto começa pelo link. Depois, se fizer sentido, você conecta fontes para aprofundar.",
    providers: {
      meta: {
        title: "Conectar Meta",
        description:
          "Use quando suas campanhas principais rodam no Instagram, Facebook ou WhatsApp.",
      },
      google: {
        title: "Conectar Google",
        description:
          "Use quando parte da sua verba também passa por campanhas do Google.",
      },
      shopify: {
        title: "Configurar Shopify",
        description:
          "Use quando suas vendas entram pela Shopify e você quer confirmar pedidos no sistema via webhook.",
      },
    },
    readyEyebrow: "Conexão confirmada",
    readyTitle: "Agora sua leitura pode ganhar mais contexto",
    readyBody:
      "Pelo menos uma fonte já está conectada de verdade. Isso ajuda a enriquecer as próximas leituras sem tirar você do fluxo principal.",
    pendingEyebrow: "Quando fizer sentido",
    pendingTitle: "Conecte uma fonte para enriquecer a leitura",
    pendingBody:
      "Você já pode seguir com a jornada principal pelos links. Quando quiser mais contexto por campanha e conta, conecte Meta, Google ou configure Shopify e depois volte para a leitura.",
    pendingSteps: [
      "Use um dos blocos acima para conectar uma fonte real.",
      "Depois confirme se a conta ou integração apareceu pronta.",
      "Com a conexão pronta, volte para a leitura com mais contexto disponível.",
    ],
    connectedProvidersLabel: "Fontes conectadas",
    currentStatusEyebrow: "Estado atual",
    primaryCtaLabel: "Abrir leitura",
    secondaryCtaLabel: "Abrir ajuda",
    successMessage:
      "Conexão confirmada. Agora sua leitura pode seguir com mais contexto.",
    nextActionLabels: {
      open_preview: "Abrir leitura com mais contexto",
      create_first_link: "Criar meu primeiro link",
      review_bindings: "Revisar meus links",
      retry_sync: "Tentar novamente",
      wait_for_processing: "Atualizar status",
    },
    summaryLabels: {
      adAccountsFound: "Contas encontradas",
      campaignsFound: "Campanhas",
      adsFound: "Anúncios",
      matchedOrigins: "Origens reconhecidas",
      unmatchedCampaigns: "Campanhas sem vínculo",
    },
    warnings: {
      post_connect_sync_failed:
        "A conexão foi recebida, mas ainda não conseguimos concluir a leitura desta conta.",
      no_tracking_links_to_bind:
        "Ainda não existe link em circulação para ligar com as campanhas encontradas.",
      inventory_without_bindings:
        "Encontramos inventário na conta, mas ainda falta ligar isso às suas origens principais.",
    },
    shopifySetup: {
      href: "/help",
      ctaLabel: "Ver passo a passo",
    },
    errors: {
      tenant_not_found:
        "Não foi possível identificar sua conta. Faça login de novo e tente mais uma vez.",
      ad_accounts_missing:
        "A conexão ainda não está pronta deste lado. Tente novamente em instantes.",
      save_failed:
        "Não conseguimos guardar a conexão agora. Tente novamente em instantes.",
      invalid_state:
        "A conexão voltou sem confirmação suficiente. Tente iniciar de novo.",
      oauth_denied: "A conexão foi cancelada antes de terminar.",
      token_exchange_failed:
        "Não foi possível concluir a conexão agora. Tente novamente em instantes.",
      token_validation_failed:
        "A conexão foi recebida, mas ainda não ficou pronta para seguir.",
      meta_env_missing: "A conexão Meta ainda não está pronta neste ambiente.",
      fallback: "Não foi possível concluir a conexão agora. Tente novamente.",
    },
  },
  analyzing: {
    eyebrow: "Leitura inicial",
    title: "Vamos abrir sua primeira leitura com honestidade.",
    subtitle:
      "Aqui você segue quando quiser. Sem loading encenado, sem espera falsa e sem empurrar você para uma etapa técnica que não é mais o começo do produto.",
    steps: [
      "Links em circulação",
      "Primeiros sinais avaliados",
      "Leitura pronta para abrir",
    ],
    readyTitle: "Sua primeira leitura já pode ser aberta",
    readyBody:
      "Já existe sinal suficiente para mostrar o que merece atenção agora.",
    waitingTitle: "Ainda estamos recebendo os primeiros sinais",
    waitingBody:
      "Sua leitura inicial pode levar um pouco mais para ficar clara. Mesmo assim, você já pode abrir a leitura e ver o que merece atenção.",
    primaryCtaLabel: "Abrir leitura",
    secondaryCtaLabel: "Ver meus links",
  },
} as const;