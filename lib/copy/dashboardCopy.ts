import { sharedCopy } from "@/lib/copy/sharedCopy";

export const dashboardCopy = {
  loading: {
    eyebrow: sharedCopy.navigation.dashboard,
    title: "Montando sua leitura",
    subtitle: "Sinais mais recentes.",
  },
  error: {
    eyebrow: sharedCopy.navigation.dashboard,
    title: "Não conseguimos abrir sua leitura",
    fallbackMessage: "Os dados do painel não chegaram como deveriam.",
    sessionRequired: "Faça login para abrir o painel.",
    invalidResponse: "Resposta inválida do painel.",
    loadFailed: "Erro ao carregar dados do painel.",
    serverContextMessage:
      "Não foi possível carregar o contexto inicial do painel no servidor.",
    retryLabel: "Tentar novamente",
    activationLabel: sharedCopy.actions.createLink,
    helpLabel: sharedCopy.actions.openHelp,
  },
  header: {
    eyebrow: "Leitura completa",
    normal: {
      title: "Veja o que merece atenção agora",
      subtitle:
        "O radar já separa melhor o que pede revisão, o que vale acompanhar e o que mostra sinal mais forte.",
    },
    empty: {
      title: "Sua leitura ainda está ganhando contexto",
      subtitle:
        "Comece com links em circulação para abrir sinais úteis do que revisar, ajustar ou aumentar.",
    },
    paused: {
      title: "Nenhuma origem ativa agora",
      subtitle:
        "Sua leitura histórica continua disponível, mas a coleta está pausada neste momento.",
    },
    subtitle:
      "Veja onde investir mais, onde parar e o que ajustar para ter mais clareza com seus anúncios.",
    monitoredAdsLabel: "Anúncios acompanhados",
    summaryEyebrow: "Leitura rápida",
    summaryTitle: "Comece por estas três respostas",
    summaryCards: [
      {
        title: "O que parece funcionar",
        body: "Veja onde seus anúncios mostram o sinal mais forte agora.",
      },
      {
        title: "Onde pode haver desperdício",
        body: "Descubra o que merece revisão antes de investir mais.",
      },
      {
        title: "O que fazer agora",
        body: "Receba uma direção clara sem depender de linguagem técnica.",
      },
    ],
  },
  banner: {
    eyebrow: "",
    fallbackPrimary: "Sua conta já mostra um caminho",
    impactLabel: "Dinheiro em risco",
    impactDescription:
      "Este valor mostra quanto pode estar sendo perdido neste grupo.",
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
      increaseSales: "Meta atual: crescer com mais clareza",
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
      primaryScale: "Marcar para crescer",
      secondaryReview: "Marcar para revisar",
      primaryReview: "Marcar para revisar",
      secondaryScale: "Marcar para crescer",
    },
  },
  empty: {
    eyebrow: sharedCopy.actions.whatNow,
    title: "Antes da leitura completa, ative seus links",
    description:
      "Use links ativos para começar a receber sinais do que revisar, ajustar, aumentar ou observar.",
    primaryCtaLabel: sharedCopy.actions.createLink,
    secondaryCtaLabel: sharedCopy.actions.openLinks,
    followUpNote:
      "Assim que os sinais chegarem, volte ao dashboard para priorizar o que fazer agora.",
  },
  collectionPaused: {
    eyebrow: "Coleta pausada",
    title: "Seus links estão inativos agora",
    description:
      "A leitura abaixo mostra o último contexto consolidado, mas não está recebendo sinais novos.",
    primaryCtaLabel: sharedCopy.actions.openLinks,
  },
  nextStep: {
    eyebrow: "Próximo passo",
    normalBody:
      "Use esta leitura como ponto de partida e volte aos links para revisar o que mudou depois de cada ajuste.",
    pausedBody:
      "Reative um link para voltar à leitura viva e comparar o que merece ajuste, aumento ou observação.",
    primaryCtaLabel: sharedCopy.actions.openLinks,
    secondaryCtaLabel: sharedCopy.actions.createLink,
  },
  sections: {
    radar: {
      eyebrow: sharedCopy.actions.whatNow,
      title: "Comece pelo que pede atenção",
      hint: "",
      clearFilterLabel: "Limpar filtro",
    },
    kpis: {
      eyebrow: "",
      title: "Resumo",
      labels: {
        spend: "Investido",
        revenue: "Vendas encontradas",
        profit: "Lucro estimado",
        avgReturn: "Retorno médio",
        totalAds: "Anúncios",
      },
    },
    table: {
      eyebrow: "",
      title: "O que cada anúncio pede agora",
      activeFilterPrefix: "Filtro ativo:",
      emptyLabel: "Nenhum anúncio encontrado para este filtro.",
      zoneTitles: {
        money_leak: "Origens que pedem atenção",
        losing_money: "Origens para ajustar",
        keep_watching: "Origens em observação",
        scale_opportunity: "Origens com melhor sinal",
        all: "Todas as origens",
      },
      filteredFromRadarLabel: "Esta lista foi filtrada a partir do Radar.",
      clearFilterLabel: "Limpar filtro",
      emptyFiltered: {
        title: "Nenhuma origem nesta categoria agora.",
        description:
          "Isso significa que o Radar não encontrou esse tipo de sinal com os dados atuais.",
      },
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
      eyebrow: "",
      title: "O que está acontecendo",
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
