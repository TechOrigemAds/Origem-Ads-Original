import { sharedCopy } from "@/lib/copy/sharedCopy";

export const integrationsCopy = {
  ads: {
    loading: "Carregando suas conexões...",
    unauth: {
      title: "Conexões de campanhas",
      subtitle: "Entre para revisar as conexões que alimentam sua leitura.",
      loginLabel: "Entrar",
      backLabel: "Voltar ao dashboard",
    },
    header: {
      eyebrow: sharedCopy.navigation.integrations,
      title: "Conexões que alimentam sua leitura",
      subtitle: "Revise o que já está conectado e veja o que ainda falta para manter sua leitura confiável.",
      backLabel: sharedCopy.actions.back,
      refreshLabel: "Atualizar conexões",
    },
    empty: {
      title: "Ainda não há contas conectadas",
      subtitle: "Sem uma conexão real, o dashboard perde contexto logo no começo.",
      primaryCtaLabel: "Conectar Meta Ads",
      secondaryCtaLabel: sharedCopy.actions.openHelp,
    },
    connected: {
      title: "O que já está conectado",
      subtitle: "Estas contas ajudam o dashboard a continuar lendo o que merece atenção.",
      syncLabel: "Atualizar contas",
      reconnectLabel: "Reconectar Meta Ads",
    },
    statusLabels: {
      active: "Ativa",
      disabled: "Desativada",
      pendingRiskReview: "Em revisão",
      closed: "Fechada",
      unknown: "Indefinida",
    },
    oauthErrors: {
      meta_env_missing: "A conexão Meta ainda não está pronta neste ambiente.",
      unauthorized: "Sessão expirada. Entre de novo.",
      tenant_not_found: "Não encontramos sua conta para concluir a conexão.",
      invalid_state: "A conexão voltou sem confirmação suficiente. Tente iniciar de novo.",
      token_exchange_failed: "Não foi possível concluir a conexão agora.",
      save_failed: "Não foi possível salvar a conexão agora.",
      oauth_denied: "A conexão foi cancelada antes de terminar.",
    },
    messages: {
      syncWarning:
        "Conta conectada localmente. Faça uma nova conexão se precisar atualizar os dados do Meta.",
      loadFailed: "Falha ao consultar contas conectadas.",
      connectionError: "Erro de conexão ao consultar contas Meta.",
    },
    tableHeaders: {
      name: "Nome",
      id: "ID",
      currency: "Moeda",
      status: "Status",
    },
    supportCard: {
      eyebrow: "Se algo travar",
      title: "Abra suporte sem sair da leitura",
      body: "Se a conexão falhar ou a conta não aparecer aqui, use o suporte para destravar o próximo passo.",
      ctaLabel: sharedCopy.actions.openHelp,
    },
    trackingLinks: {
      eyebrow: "Links rastreáveis",
      title: "Crie o link que vai no anúncio",
      subtitle:
        "Use um link curto com ref_code para levar a conversa ao WhatsApp e alimentar sua leitura depois.",
      form: {
        nameLabel: "Nome interno",
        namePlaceholder: "Campanha de março",
        channelLabel: "Canal",
        channelPlaceholder: "meta",
        campaignLabel: "Campanha",
        campaignPlaceholder: "WhatsApp vendas",
        phoneLabel: "WhatsApp com DDI",
        phonePlaceholder: "5511999999999",
        messageLabel: "Mensagem inicial",
        messagePlaceholder: "Ref: {ref}",
        submitLabel: "Criar link",
        submittingLabel: "Criando link...",
      },
      list: {
        title: "Links já criados",
        emptyTitle: "Nenhum link criado ainda",
        emptySubtitle:
          "Crie o primeiro link rastreável para usar nos anúncios e começar a identificar o ref_code nas conversas.",
        finalLinkLabel: "Link final",
        copyLabel: "Copiar link",
        copiedLabel: "Copiado",
        refCodeLabel: "Ref",
        channelLabel: "Canal",
        campaignLabel: "Campanha",
      },
      messages: {
        loadFailed: "Não foi possível carregar os links rastreáveis.",
        createFailed: "Não foi possível criar o link rastreável.",
        copyFailed: "Não foi possível copiar o link agora.",
      },
    },
  },
  whatsappLinks: {
    loading: "Carregando seus WhatsApp Links...",
    unauth: {
      title: "WhatsApp Links",
      subtitle: "Entre para criar links rastreáveis e usar o ref_code nos seus anúncios.",
      loginLabel: "Entrar",
      backLabel: "Voltar ao dashboard",
    },
    header: {
      eyebrow: sharedCopy.navigation.whatsappLinks,
      title: "WhatsApp Links",
      subtitle:
        "Crie, copie e acompanhe os links rastreáveis que levam a conversa ao WhatsApp com contexto para a leitura.",
      backLabel: sharedCopy.actions.back,
      refreshLabel: "Atualizar links",
    },
    eyebrow: "Operação principal",
    title: "Crie o link que vai no anúncio",
    subtitle:
      "Use um link curto com ref_code para levar a conversa ao WhatsApp e alimentar sua leitura depois.",
    form: {
      nameLabel: "Nome interno",
      namePlaceholder: "Campanha de março",
      channelLabel: "Canal",
      channelPlaceholder: "meta",
      campaignLabel: "Campanha",
      campaignPlaceholder: "WhatsApp vendas",
      phoneLabel: "WhatsApp com DDI",
      phonePlaceholder: "5511999999999",
      messageLabel: "Mensagem inicial",
      messagePlaceholder: "Ref: {ref}",
      submitLabel: "Criar link",
      submittingLabel: "Criando link...",
    },
    list: {
      title: "Links já criados",
      emptyTitle: "Nenhum link criado ainda",
      emptySubtitle:
        "Crie o primeiro WhatsApp Link para usar nos anúncios e começar a identificar o ref_code nas conversas.",
      finalLinkLabel: "Link final",
      copyLabel: "Copiar link",
      copiedLabel: "Copiado",
      refCodeLabel: "Ref",
      channelLabel: "Canal",
      campaignLabel: "Campanha",
    },
    messages: {
      loadFailed: "Não foi possível carregar os WhatsApp Links.",
      createFailed: "Não foi possível criar o WhatsApp Link.",
      copyFailed: "Não foi possível copiar o link agora.",
    },
    connectionsCard: {
      eyebrow: "Conexões reais",
      title: "Meta e contas conectadas ficam em Integrações",
      body: "Use Integrações para revisar contas Meta, reconectar acessos e confirmar o estado da conexão.",
      ctaLabel: "Abrir integrações",
    },
    supportCard: {
      eyebrow: "Se algo travar",
      title: "Abra suporte sem perder a operação",
      body: "Se o link não ficar claro ou você precisar revisar cobrança e leitura, abra o suporte a partir daqui.",
      ctaLabel: sharedCopy.actions.openHelp,
    },
  },
  radar: {
    loading: "Carregando suas leituras...",
    unauth: {
      title: "Entre para abrir suas leituras",
      subtitle: "Faça login para ver o que merece atenção agora.",
      loginLabel: "Entrar",
    },
    error: {
      title: "Não foi possível abrir suas leituras",
      retryLabel: "Tentar novamente",
    },
    header: {
      eyebrow: sharedCopy.navigation.radar,
      title: "Leituras com mais contexto",
      subtitle: "Revise sinais importantes sem perder a lógica principal do dashboard.",
      backLabel: "Voltar ao dashboard",
      refreshLabel: "Atualizar",
    },
    metrics: {
      wastedLabel: "Em risco",
      confidenceLabel: "Clareza da leitura",
      projectedRevenueLabel: "Potencial de retorno",
    },
    insights: {
      title: "Leituras de hoje",
      emptyTitle: "Nada urgente por agora.",
      emptySubtitle:
        "Volte depois de novas vendas ou mudanças nas campanhas para comparar o que mudou.",
      impactPrefix: "Em risco",
      confidencePrefix: "Clareza",
      potentialPrefix: "Potencial em 7 dias",
      footerHint: "Use o dashboard para comparar esta leitura com o restante da conta.",
      autoFallbackMessage: "Leitura gerada automaticamente.",
      tenantReadyLabel: "Conta conectada pronta para revisão.",
    },
    errors: {
      sessionRequired: "Faça login para acessar suas leituras.",
      tenantMissing: "Não foi possível identificar a conta desta sessão.",
      loadFailed: "Erro de conexão ao carregar as leituras.",
    },
    decisionLabels: {
      stop: "Parar",
      scale: "Aumentar",
      adjust: "Ajustar",
      observe: "Observar",
    },
    readingCount(count: number) {
      return `${count} ${count === 1 ? "leitura para revisar" : "leituras para revisar"}`;
    },
  },
} as const;
