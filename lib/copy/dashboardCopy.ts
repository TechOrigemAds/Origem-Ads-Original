import { sharedCopy } from "@/lib/copy/sharedCopy";

export const dashboardCopy = {
  loading: {
    eyebrow: sharedCopy.navigation.dashboard,
    title: "Abrindo sua leitura",
    subtitle:
      "Buscando os sinais mais recentes para mostrar o que merece atenção agora.",
  },
  error: {
    eyebrow: sharedCopy.navigation.dashboard,
    title: "Não conseguimos abrir sua leitura",
    fallbackMessage: "A leitura não ficou pronta como deveria.",
    sessionRequired: "Faça login para abrir o dashboard.",
    invalidResponse: "Resposta inválida do dashboard.",
    loadFailed: "Erro ao carregar dados do dashboard.",
    serverContextMessage:
      "Não foi possível carregar o contexto inicial do dashboard no servidor.",
    retryLabel: "Tentar novamente",
    activationLabel: sharedCopy.actions.continueActivation,
    helpLabel: sharedCopy.actions.openHelp,
  },
  header: {
    eyebrow: "Visão completa",
    title: "O que merece atenção agora",
    subtitle:
      "Comece pelo que pede atenção, veja onde existe sinal bom e decida o próximo ajuste com mais clareza.",
    monitoredAdsLabel: "Anúncios acompanhados",
    summaryEyebrow: "Leitura rápida",
    summaryTitle: "Comece por estas três respostas",
    summaryCards: [
      {
        title: "O que parece funcionar",
        body: "Veja onde seus anúncios mostram o sinal mais forte.",
      },
      {
        title: "Onde pode haver desperdício",
        body: "Descubra o que merece revisão antes de investir mais.",
      },
      {
        title: "O que fazer agora",
        body: "Receba uma direção clara para o próximo ajuste.",
      },
    ],
  },
  planLevels: {
    eyebrow: "Níveis de leitura",
    title: "Grátis, Proteção e Lucro",
    subtitle:
      "A leitura começa simples e ganha mais profundidade conforme você destrava mais visão.",
    items: [
      {
        name: "Grátis",
        body: "Primeira leitura e um primeiro sinal do que merece atenção.",
      },
      {
        name: "Proteção",
        body: "Acompanhamento principal e decisões simples para proteger a verba.",
      },
      {
        name: "Lucro",
        body: "Mais contexto para crescer sem perder a leitura principal.",
      },
    ],
  },
  banner: {
    eyebrow: "O que merece atenção agora",
    fallbackPrimary: "Sua conta já mostra um caminho",
    confidenceEyebrow: "Base desta leitura",
    impactLabel: "Dinheiro em risco",
    impactDescription:
      "Este valor mostra quanto pode estar em risco neste grupo.",
    confidenceLevels: {
      initial: "Sinal inicial",
      connected: "Leitura conectada",
      attributed: "Leitura atribuída",
      reinforced: "Leitura reforçada",
    },
    confidenceReasons: {
      initial: "Esta leitura ainda se apoia principalmente em performance e decisão.",
      connected: "Há links rastreáveis e cliques reais alimentando esta leitura.",
      attributed: "Há vendas canônicas ajudando a sustentar o que o dashboard mostra.",
      reinforced: "Há vendas canônicas e sinais de atribuição reforçando esta leitura.",
      empty: "Ainda faltam sinais para fortalecer esta leitura.",
    },
  },
  handoff: {
    eyebrow: "Sua primeira leitura",
    dismissLabel: "Fechar",
    meaningLabel: "O que vimos",
    actionLabel: "O que fazer agora",
    continuationLabel: "Próximo passo",
    continuationBody:
      "Use esta leitura como ponto de partida e volte aqui para acompanhar o que mudou.",
    confidenceLabels: {
      high: "Confiança alta",
      medium: "Confiança moderada",
      low: "Confiança inicial",
      fallback: "Confiança inicial",
    },
  },
  activation: {
    eyebrow: "Ação sugerida agora",
    goalLabels: {
      increaseSales: "Meta atual: aumentar com mais clareza",
      reduceWaste: "Meta atual: cortar desperdício",
      fallback: "Meta atual: ganhar clareza",
    },
    confidenceLabels: {
      high: "Confiança alta",
      medium: "Confiança moderada",
      low: "Confiança inicial",
    },
    fields: {
      ad: "Anúncio",
      campaign: "Campanha",
      revenue: "Vendas encontradas",
      profit: "Lucro estimado",
    },
    actions: {
      primaryScale: "Marcar para aumentar",
      secondaryReview: "Marcar para revisar",
      primaryReview: "Marcar para revisar",
      secondaryScale: "Marcar para aumentar",
    },
  },
  empty: {
    eyebrow: sharedCopy.actions.whatNow,
    title: "Ainda faltam sinais para abrir a leitura completa",
    description:
      "Assim que suas campanhas trouxerem sinais suficientes, mostramos o que merece atenção primeiro.",
    primaryCtaLabel: "Conectar anúncios",
    secondaryCtaLabel: sharedCopy.actions.continueActivation,
    followUpNote:
      "Enquanto isso, conecte o básico e volte aqui para acompanhar a leitura.",
  },
  sections: {
    radar: {
      eyebrow: sharedCopy.actions.whatNow,
      title: "Comece pelo que pede atenção",
      hint: "Escolha um grupo para focar a próxima decisão.",
      clearFilterLabel: "Limpar filtro",
    },
    kpis: {
      eyebrow: "Resumo do momento",
      title: "Números de apoio",
      labels: {
        spend: "Investido",
        revenue: "Vendas encontradas",
        profit: "Lucro estimado",
        avgReturn: "Retorno médio",
        totalAds: "Anúncios",
      },
    },
    table: {
      eyebrow: "Lista principal",
      title: "Anúncios que pedem decisão",
      activeFilterPrefix: "Filtro ativo:",
      emptyLabel: "Nenhum anúncio encontrado para este filtro.",
      headers: {
        ad: "Anúncio",
        campaign: "Campanha",
        spend: "Investido",
        revenue: "Vendas",
        profit: "Lucro",
        result: "Retorno",
        action: "Fazer agora",
        reason: "Motivo",
      },
    },
    insights: {
      eyebrow: "Leituras",
      title: "Leituras do momento",
      emptyLabel: "Nenhuma leitura disponível agora.",
    },
  },
  radarZoneLabels: {
    money_leak: "Pode haver desperdício",
    losing_money: "Pede ajuste",
    keep_watching: "Vale acompanhar",
    scale_opportunity: "Mostra bom sinal",
  },
  decisionLabels: {
    PAUSE: sharedCopy.decisions.stop,
    ADJUST: sharedCopy.decisions.adjust,
    SCALE: sharedCopy.decisions.scale,
    OBSERVE: sharedCopy.decisions.watch,
  },
} as const;
